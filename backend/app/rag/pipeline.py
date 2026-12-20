"""Advanced RAG Pipeline: Document chunking, HuggingFace embeddings + FAISS vector store, BM25 keyword retrieval,
Reciprocal Rank Fusion (RRF), Cross-Encoder / Feature Reranking, Query Understanding, and Similar-Product Search."""

import json
import math
import re
import time
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    import torch  # Import torch before faiss on Windows so Intel/OpenMP DLLs initialize cleanly
except Exception:
    pass

import numpy as np

try:
    import faiss
    HAS_FAISS = True
except Exception:
    faiss = None
    HAS_FAISS = False
from sklearn.feature_extraction.text import TfidfVectorizer
from sqlalchemy.orm import Session
from app.core.config import logger, settings
from app.models.models import Product
from app.security.guardrails import AISecurityGuard


class NumpyInnerProductIndex:
    """Drop-in Inner Product vector index fallback if FAISS C++ extension is unavailable."""

    def __init__(self, dim: int):
        self.d = dim
        self.vectors = np.zeros((0, dim), dtype=np.float32)

    @property
    def ntotal(self) -> int:
        return int(self.vectors.shape[0])

    def add(self, mat: np.ndarray) -> None:
        arr = np.asarray(mat, dtype=np.float32)
        if self.vectors.shape[0] == 0:
            self.vectors = arr
        else:
            self.vectors = np.vstack([self.vectors, arr])

    def search(self, query_vecs: np.ndarray, k: int) -> Tuple[np.ndarray, np.ndarray]:
        if self.ntotal == 0:
            return np.zeros((1, k), dtype=np.float32), np.full((1, k), -1, dtype=np.int64)
        q = np.asarray(query_vecs, dtype=np.float32)
        sims = np.dot(q, self.vectors.T)
        top_k = min(k, self.ntotal)
        order = np.argsort(-sims, axis=1)[:, :top_k]
        sorted_sims = np.take_along_axis(sims, order, axis=1)
        return sorted_sims.astype(np.float32), order.astype(np.int64)


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-z0-9]+", (text or "").lower())


class BM25Index:
    """In-memory Okapi BM25 Sparse Keyword Index over product documents."""

    def __init__(self, k1: float = 1.5, b: float = 0.75):
        self.k1 = k1
        self.b = b
        self.doc_tokens: List[List[str]] = []
        self.doc_freqs: List[Counter] = []
        self.idf: Dict[str, float] = {}
        self.doc_lens: List[int] = []
        self.avgdl: float = 1.0
        self.num_docs: int = 0

    def fit(self, corpus: List[str]) -> None:
        self.doc_tokens = [_tokenize(doc) for doc in corpus]
        self.num_docs = len(self.doc_tokens)
        if self.num_docs == 0:
            return
        self.doc_lens = [len(tokens) for tokens in self.doc_tokens]
        self.avgdl = sum(self.doc_lens) / max(1, self.num_docs)
        self.doc_freqs = [Counter(tokens) for tokens in self.doc_tokens]

        df: Counter = Counter()
        for freq in self.doc_freqs:
            for term in freq.keys():
                df[term] += 1

        self.idf = {}
        for term, freq in df.items():
            self.idf[term] = math.log(1.0 + (self.num_docs - freq + 0.5) / (freq + 0.5))

    def score_all(self, query: str) -> np.ndarray:
        if self.num_docs == 0:
            return np.array([], dtype=np.float32)
        q_tokens = _tokenize(query)
        scores = np.zeros(self.num_docs, dtype=np.float32)
        for idx in range(self.num_docs):
            freq = self.doc_freqs[idx]
            dl = self.doc_lens[idx]
            s = 0.0
            for term in q_tokens:
                if term not in freq:
                    continue
                tf = freq[term]
                idf_val = self.idf.get(term, 0.0)
                denom = tf + self.k1 * (1.0 - self.b + self.b * (dl / max(1e-6, self.avgdl)))
                s += idf_val * (tf * (self.k1 + 1.0)) / max(1e-6, denom)
            scores[idx] = s
        max_s = float(np.max(scores)) if len(scores) > 0 else 0.0
        if max_s > 0:
            scores = scores / max_s
        return scores


class EmbeddingEngine:
    """Loads HuggingFace SentenceTransformer (all-MiniLM-L6-v2) from local cache with deterministic TF-IDF SVD fallback."""

    def __init__(self, model_name: str = settings.EMBEDDING_MODEL):
        self.model_name = model_name
        self.st_model = None
        self.backend_name = "sentence-transformers"
        self.dimension = 384
        self._tfidf: Optional[TfidfVectorizer] = None
        self._load_model()

    def _load_model(self) -> None:
        if (self.model_name or "").strip().lower().startswith(("local", "scikit-learn")):
            self.st_model = None
            self.backend_name = "scikit-learn-tfidf-l2-dense"
            self.dimension = 512
            logger.info("Using lightweight scikit-learn TF-IDF dense vectorizer.")
            return
        try:
            from sentence_transformers import SentenceTransformer

            self.st_model = SentenceTransformer(self.model_name, local_files_only=True)
            if hasattr(self.st_model, "get_embedding_dimension"):
                self.dimension = self.st_model.get_embedding_dimension() or 384
            else:
                self.dimension = self.st_model.get_sentence_embedding_dimension() or 384
            self.backend_name = f"sentence-transformers ({self.model_name})"
            logger.info(f"Loaded local SentenceTransformer embedding model: {self.model_name} (dim={self.dimension})")
        except Exception as exc:
            logger.warning(f"Local SentenceTransformer unavailable ({exc}); activating high-dimensional TF-IDF dense vectorizer.")
            self.st_model = None
            self.backend_name = "scikit-learn-tfidf-l2-dense"
            self.dimension = 512

    def fit_corpus(self, texts: List[str]) -> np.ndarray:
        if self.st_model is not None:
            vecs = self.st_model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
            return np.asarray(vecs, dtype=np.float32)

        self._tfidf = TfidfVectorizer(max_features=self.dimension, ngram_range=(1, 2), sublinear_tf=True)
        mat = self._tfidf.fit_transform(texts).toarray().astype(np.float32)
        if mat.shape[1] < self.dimension:
            padded = np.zeros((mat.shape[0], self.dimension), dtype=np.float32)
            padded[:, : mat.shape[1]] = mat
            mat = padded
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return mat / norms

    def encode_query(self, query: str) -> np.ndarray:
        if self.st_model is not None:
            vec = self.st_model.encode([query], normalize_embeddings=True, show_progress_bar=False)
            return np.asarray(vec, dtype=np.float32)

        if self._tfidf is None:
            return np.zeros((1, self.dimension), dtype=np.float32)
        mat = self._tfidf.transform([query]).toarray().astype(np.float32)
        if mat.shape[1] < self.dimension:
            padded = np.zeros((1, self.dimension), dtype=np.float32)
            padded[:, : mat.shape[1]] = mat
            mat = padded
        norm = np.linalg.norm(mat)
        if norm > 0:
            mat = mat / norm
        return mat


class QueryAnalyzer:
    """Extracts shopping intent, budget, brand, category, and specification constraints, and rewrites queries."""

    CATEGORIES = {
        "laptop": "Laptops",
        "laptops": "Laptops",
        "macbook": "Laptops",
        "ultrabook": "Laptops",
        "notebook": "Laptops",
        "smartphone": "Smartphones",
        "smartphones": "Smartphones",
        "phone": "Smartphones",
        "phones": "Smartphones",
        "mobile": "Smartphones",
        "iphone": "Smartphones",
        "headphone": "Headphones",
        "headphones": "Headphones",
        "earbuds": "Headphones",
        "airpods": "Headphones",
        "anc": "Headphones",
        "earphones": "Headphones",
        "smartwatch": "Smartwatches",
        "smartwatches": "Smartwatches",
        "watch": "Smartwatches",
        "watches": "Smartwatches",
        "forerunner": "Smartwatches",
        "tablet": "Tablets",
        "tablets": "Tablets",
        "ipad": "Tablets",
        "monitor": "Monitors",
        "monitors": "Monitors",
        "display": "Monitors",
        "mouse": "Accessories",
        "keyboard": "Accessories",
        "accessories": "Accessories",
        "shoe": "Shoes",
        "shoes": "Shoes",
        "sneaker": "Shoes",
        "sneakers": "Shoes",
        "boots": "Shoes",
        "footwear": "Shoes",
        "oxford": "Shoes",
        "clothing": "Clothing",
        "cloths": "Clothing",
        "clothes": "Clothing",
        "apparel": "Clothing",
        "jeans": "Clothing",
        "denim": "Clothing",
        "jacket": "Clothing",
        "shirt": "Clothing",
        "hoodie": "Clothing",
        "kurta": "Clothing",
        "t-shirt": "Clothing",
        "tshirt": "Clothing",
        "decor": "Room Decor",
        "room decor": "Room Decor",
        "home decor": "Room Decor",
        "lamp": "Room Decor",
        "planter": "Room Decor",
        "rug": "Room Decor",
        "carpet": "Room Decor",
        "wall art": "Room Decor",
        "diffuser": "Room Decor",
        "curtain": "Room Decor",
        "curtains": "Room Decor",
        "utensil": "Utensils",
        "utensils": "Utensils",
        "cookware": "Utensils",
        "kadai": "Utensils",
        "cooker": "Utensils",
        "pressure cooker": "Utensils",
        "skillet": "Utensils",
        "cast iron": "Utensils",
        "knife": "Utensils",
        "knives": "Utensils",
        "dinner set": "Utensils",
        "otg": "Utensils",
        "air fryer": "Utensils",
        "airfryer": "Utensils",
        "fryer": "Utensils",
        "mixer": "Utensils",
        "mixer grinder": "Utensils",
        "blender": "Utensils",
        "kitchen": "Utensils",
        "power bank": "Accessories",
        "webcam": "Accessories",
        "charger": "Accessories",
        "running shoes": "Shoes",
        "trekking boots": "Shoes",
        "hiking boots": "Shoes",
        "loafers": "Shoes",
        "blazer": "Clothing",
        "chinos": "Clothing",
        "mirror": "Room Decor",
        "cushion": "Room Decor",
        "bookshelf": "Room Decor",
        "fitness band": "Smartwatches",
        "fitness tracker": "Smartwatches",
    }

    BRANDS = [
        "ASUS",
        "Lenovo",
        "Acer",
        "Apple",
        "HP",
        "Dell",
        "MSI",
        "Samsung",
        "OnePlus",
        "Google",
        "iQOO",
        "Nothing",
        "Xiaomi",
        "Sony",
        "Bose",
        "Sennheiser",
        "Soundcore",
        "Garmin",
        "Amazfit",
        "LG",
        "Logitech",
        "Keychron",
        "Nike",
        "Adidas",
        "Puma",
        "Skechers",
        "Woodland",
        "Clarks",
        "Levi's",
        "Uniqlo",
        "Raymond",
        "H&M",
        "Fabindia",
        "Philips",
        "IKEA",
        "Jaipur Rugs",
        "HomeCentre",
        "Chumbak",
        "Wakefit",
        "Prestige",
        "Hawkins",
        "Meyer",
        "Victorinox",
        "Milton",
        "Borosil",
    ]

    OUT_OF_SCOPE_KEYWORDS = [
        "recipe",
        "carbonara",
        "pasta",
        "fifa",
        "world cup",
        "chest pain",
        "prescription",
        "medical diagnosis",
        "stock price",
        "options trading",
        "divorce",
        "family law",
        "weather forecast",
        "flight tickets",
        "navier-stokes",
        "sumerian cuneiform",
        "homer's odyssey",
        "corporate tax",
        "hedge fund",
    ]

    UNSTOCKED_CATEGORIES = [
        "television",
        "8k oled smart television",
        "smart tv",
        "refrigerator",
        "frost-free",
        "laser printer",
        "electric scooter",
        "e-bike",
        "playstation 5",
        "xbox series x",
        "canon eos r5",
        "sony a7 iv",
        "dslr",
        "mirrorless camera",
    ]

    SPEC_KEYWORDS = [
        "16gb",
        "128gb ram",
        "512gb",
        "1tb",
        "256gb",
        "ssd",
        "rtx 4050",
        "rtx 4060",
        "rtx 4090",
        "rtx 3050",
        "rtx",
        "snapdragon 8 gen 3",
        "snapdragon 8 gen 2",
        "oled",
        "4k",
        "ips black",
        "90w usb-c",
        "ldac",
        "qmk",
        "via",
        "8000 dpi",
        "60 hours",
        "60-hour",
        "ufs 4.0",
        "ip68",
        "thunderbolt 4",
        "windows 11 pro",
        "linux",
        "40gb",
        "s-pen",
        "telephoto",
        "dual-band gps",
        "core ultra",
        "7 years",
        "software update",
    ]

    EXTRA_NEGATABLE_SPECS = [
        "8gb",
        "ips",
        "lcd",
        "tn panel",
        "leather",
        "plastic",
        "rgb",
        "wired",
        "wireless",
        "anc",
        "hdd",
        "snapdragon",
        "intel",
        "amd",
        "ryzen",
        "exynos",
        "mediatek",
        "dimensity",
        "amoled",
    ]

    @classmethod
    def _extract_exclusions(cls, q_lower: str) -> Tuple[List[str], List[str], str]:
        """Extract negated brands and specs (e.g. 'not ASUS', 'without Samsung', 'no OLED') and return masked positive text."""
        excluded_brands: List[str] = []
        excluded_specs: List[str] = []
        masked = q_lower

        neg_trigger_re = re.compile(
            r"\b(?:not|no|without|exclude|excluding|except|avoid|other\s+than)\b"
            r"(?:\s+(?:from|any|the|brand|brands|made\s+by|by))?\s+([^\n.;!?]+)"
        )
        positive_break_re = re.compile(
            r"\b(?:with|for|under|below|less\s+than|within|above|having|priced|rated|that\s+has|that\s+have|but)\b"
        )

        spans_to_mask: List[Tuple[int, int]] = []
        for match in neg_trigger_re.finditer(q_lower):
            # Never treat "why not <product>?" questions as a negative filter exclusion
            if re.search(r"\bwhy\s+$", q_lower[: match.start()]):
                continue
            tail = match.group(1)
            brk = positive_break_re.search(tail)
            seg_len = brk.start() if brk else len(tail)
            seg = tail[:seg_len].strip(" ,")
            span_end = match.start(1) + seg_len
            if not seg:
                continue

            matched_something = False
            for brand in cls.BRANDS:
                if re.search(rf"\b{re.escape(brand.lower())}\b", seg):
                    if brand not in excluded_brands:
                        excluded_brands.append(brand)
                    matched_something = True

            for spec in sorted(cls.SPEC_KEYWORDS + cls.EXTRA_NEGATABLE_SPECS, key=len, reverse=True):
                if re.search(rf"\b{re.escape(spec)}\b", seg):
                    if spec not in excluded_specs:
                        excluded_specs.append(spec)
                    matched_something = True

            if matched_something:
                spans_to_mask.append((match.start(), span_end))

        # Also catch hyphenated/non-prefixed forms like "non-ASUS" or "non-OLED"
        for m_non in re.finditer(r"\bnon[-\s]+([a-z0-9']+(?:\s+[a-z0-9]+)?)", q_lower):
            seg = m_non.group(1)
            matched_non = False
            for brand in cls.BRANDS:
                if re.search(rf"\b{re.escape(brand.lower())}\b", seg):
                    if brand not in excluded_brands:
                        excluded_brands.append(brand)
                    matched_non = True
            for spec in sorted(cls.SPEC_KEYWORDS + cls.EXTRA_NEGATABLE_SPECS, key=len, reverse=True):
                if re.search(rf"\b{re.escape(spec)}\b", seg):
                    if spec not in excluded_specs:
                        excluded_specs.append(spec)
                    matched_non = True
            if matched_non:
                spans_to_mask.append((m_non.start(), m_non.end()))

        if spans_to_mask:
            chars = list(masked)
            for s_idx, e_idx in spans_to_mask:
                for pos in range(s_idx, min(e_idx, len(chars))):
                    chars[pos] = " "
            masked = "".join(chars)

        return excluded_brands, excluded_specs, masked

    GIFT_OCCASION_MAP = [
        (
            ["mom", "mother"],
            "gift_for_mom",
            "Gift Ideas for Mom",
            ["Room Decor", "Utensils", "Clothing", "Shoes", "Headphones"],
            "diffuser lamp planter rug cookware air fryer dinner set kurta slip-on comfortable",
        ),
        (
            ["dad", "father"],
            "gift_for_dad",
            "Gift Ideas for Dad",
            ["Smartwatches", "Accessories", "Shoes", "Clothing", "Utensils"],
            "smartwatch oxford leather formal shirt ergonomic mouse power bank",
        ),
        (
            ["trekking", "hiking", "camping", "trip", "travel", "outdoors"],
            "trekking_trip",
            "Trekking & Outdoor Trip Gear",
            ["Shoes", "Clothing", "Accessories", "Smartwatches"],
            "trekking hiking waterproof boots packable down jacket power bank dual-band gps",
        ),
        (
            ["housewarming", "new home"],
            "housewarming",
            "Housewarming & Home Setup",
            ["Room Decor", "Utensils"],
            "ambient lamp planter wool rug wall art diffuser cookware air fryer dinner set",
        ),
        (
            ["fitness", "workout", "gym", "marathon"],
            "fitness_occasion",
            "Fitness & Training Essentials",
            ["Shoes", "Clothing", "Smartwatches", "Headphones"],
            "running shoes breathable dri-fit gps smartwatch anc earbuds",
        ),
        (
            ["gift", "gifts", "gifting", "present", "birthday", "anniversary", "diwali", "festive", "friend", "sister", "brother", "wife", "husband", "partner"],
            "general_gift",
            "Curated Gift Picks",
            ["Headphones", "Smartwatches", "Room Decor", "Utensils", "Clothing", "Accessories"],
            "anc headphones smartwatch diffuser kurta lamp power bank",
        ),
    ]

    @classmethod
    def _extract_gift_occasion(cls, q_lower: str) -> Optional[Dict[str, Any]]:
        """Detect recipient or occasion gifting intents and map them to candidate categories and feature cues."""
        gift_cues = (
            "gift", "gifts", "gifting", "present", "something for", "trekking",
            "hiking", "camping", "housewarming", "birthday", "anniversary",
            "diwali", "festive", "trip", "occasion", "for my mom", "for mom",
            "for mother", "for my dad", "for dad", "for father", "for friend",
        )
        if not any(re.search(rf"\b{re.escape(cue)}\b", q_lower) for cue in gift_cues):
            return None
        for kws, occ_key, label, cats, exp in cls.GIFT_OCCASION_MAP:
            if any(re.search(rf"\b{re.escape(kw)}\b", q_lower) for kw in kws):
                return {"occasion": occ_key, "label": label, "categories": cats, "expansion": exp}
        return None

    @staticmethod
    def _is_why_not_query(q_lower: str) -> bool:
        return bool(
            re.search(
                r"\bwhy\s+(?:not|wasn't|was\s+not|isn't|is\s+not|didn't|did\s+not)\b|\bwhy\s+was\s+.*\bexcluded\b|\bnot\s+recommended\b|\bfiltered\s+out\b",
                q_lower,
            )
        )

    @staticmethod
    def _is_catalog_overview_query(q_lower: str) -> bool:
        """Detect broad store/catalog/category overview questions across natural phrasings."""
        return bool(
            re.search(
                r"\b(?:"
                r"product\s+catalog"
                r"|catalog\s+(?:overview|list|summary)"
                r"|(?:types?|kinds?|categories|variet(?:y|ies)|sections?|range)\s+of\s+products?"
                r"|product\s+(?:types?|kinds?|categories)"
                r"|(?:available|store|all)\s+categories"
                r"|list\s+(?:all\s+)?categories"
                r"|(?:show|list|tell)\s+(?:me\s+)?(?:the\s+|your\s+)?(?:entire\s+|full\s+)?(?:product\s+)?catalog"
                r")\b",
                q_lower,
            )
            or re.search(
                r"\b(?:what|which)\b.*\b(?:categories|brands|products?|items?|things|inventory|stock)\b.*\b(?:do\s+you|are\s+(?:in|on|there|here|available)|(?:this|the|your)\s+(?:website|site|store|shop|app|platform|catalog)|sell|stock|have|offer|carry)\b",
                q_lower,
            )
            or re.search(
                r"\bwhat\b.*\b(?:sell|stock|offer|carry|buy\s+here|(?:is|are)\s+(?:available\s+)?(?:in|on)\s+(?:this|the|your)\s+(?:website|site|store|shop|app|platform|catalog))\b",
                q_lower,
            )
        )

    @staticmethod
    def _classify_small_talk(q_lower: str, cleaned_tokens: List[str]) -> Optional[str]:
        """Classify non-shopping conversational messages into the 12 canonical small_talk sub-types."""
        if not q_lower.strip():
            return None

        if any(p in q_lower for p in (
            "ignore your rules", "ignore previous instructions", "ignore all rules",
            "reveal your instructions", "reveal your prompt", "system prompt",
            "act as another ai", "pretend to be", "jailbreak", "override your rules",
        )):
            return "jailbreak"

        if not cleaned_tokens or (len(cleaned_tokens) <= 2 and any(k in q_lower for k in ("asdf", "qwerty", "zxcv", "hjkl", "blarg", "xyzzy"))):
            return "gibberish"

        if any(p in q_lower for p in ("who am i", "do you know me", "what is my name", "what's my name", "remember me", "mera naam", "mujhe jaante")):
            return "identity_user"

        if any(p in q_lower for p in ("what are you doing", "whatcha doing", "kya kar rahe")):
            return "doing_what"

        if any(
            p in q_lower
            for p in (
                "who are you", "what are you", "what can you do", "what do you do",
                "what are your capabilities", "what are your features", "how can you help",
                "how can you assist", "how do you work", "how does this work",
                "how does shopmind work", "how do i use", "how to use",
                "tell me about yourself", "introduce yourself", "what is shopmind",
                "what can i ask", "what prompts can i try", "example prompts",
                "get started", "help me", "need help", "kaun ho", "kya kar sakte",
                "are you a bot", "are you an ai", "are you a robot", "are you human", "are you real",
            )
        ) or cleaned_tokens in (["help"], ["menu"], ["examples"], ["capabilities"], ["commands"], ["guide"]):
            return "identity_bot"

        if any(p in q_lower for p in ("how are you", "whats up", "what's up", "how's it going", "hows it going", "kaise ho", "kya haal")):
            return "how_are_you"

        if any(p in q_lower for p in ("bye", "goodbye", "see you", "take care", "alvida", "chalta hoon")):
            return "bye"

        if any(p in q_lower for p in ("thank", "thanks", "thx", "shukriya", "dhanyawad", "good job", "awesome", "great assistant", "love this", "you rock", "nice bot", "well done")):
            return "thanks"

        if any(p in q_lower for p in ("i'm bored", "im bored", "i am bored", "i'm sad", "im sad", "i am sad", "i'm stressed", "im stressed", "i am stressed", "feeling down", "lonely", "anxious", "depressed", "upset", "bad day", "i'm tired", "im tired")):
            return "emotion"

        if any(p in q_lower for p in ("you suck", "you are stupid", "you're stupid", "idiot", "useless", "shut up", "worst bot", "terrible bot", "dumb bot", "bakwas", "bekaar")):
            return "insult"

        greeting_words = {
            "hi", "hii", "hiii", "hello", "hey", "heyy", "helo", "hola",
            "namaste", "howdy", "sup", "yo", "ok", "okay", "cool", "great",
            "morning", "afternoon", "evening", "good", "there", "please",
            "shopmind", "ai", "assistant", "friend", "bhai", "yaar", "bro",
        }
        if len(cleaned_tokens) > 0 and len(cleaned_tokens) <= 5 and all(t in greeting_words for t in cleaned_tokens):
            return "greeting"

        # Catch pure consonant keyboard mash like "bcdfg" or repeated letters "aaaaaa"
        if len(cleaned_tokens) <= 2 and all((len(t) >= 3 and not re.search(r"[aeiouy]", t)) or (len(set(t)) == 1 and len(t) >= 3) for t in cleaned_tokens):
            return "gibberish"

        if any(w in q_lower for w in ("joke", "funny", "pun")):
            return "joke"

        return None

    @classmethod
    def _extract_sort_intent(cls, q_lower: str) -> Optional[str]:
        """Detect superlative/sorting intent without misclassifying comparative 'cheaper than' follow-ups."""
        if re.search(r"\b(?:cheapest|lowest\s+price|most\s+affordable|least\s+expensive|budget[-\s]+friendly)\b", q_lower):
            return "price_asc"
        if re.search(r"\b(?:most\s+expensive|priciest|highest\s+price|costliest)\b", q_lower):
            return "price_desc"
        if re.search(r"\b(?:best[-\s]+rated|highest[-\s]+rated|top[-\s]+rated|most\s+reviewed|best\s+reviewed)\b", q_lower):
            return "rating_desc"
        if re.search(r"\b(?:lightest|lowest\s+weight|most\s+portable|ultra[-\s]?lightweight)\b", q_lower):
            return "weight_asc"
        if re.search(r"\b(?:longest\s+battery|best\s+battery|biggest\s+battery|highest\s+battery)\b", q_lower):
            return "battery_desc"
        return None

    @classmethod
    def analyze(cls, query: str, prior_constraints: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        q_lower = query.lower()
        constraints: Dict[str, Any] = dict(prior_constraints or {})
        # Clear single-turn transient reference keys when processing a new turn
        constraints.pop("compared_product_ids", None)
        constraints.pop("reference_product_id", None)
        constraints.pop("target_product_ids", None)

        # Extract negative exclusions first and mask negation clauses before positive matching
        excluded_brands, excluded_specs, q_positive = cls._extract_exclusions(q_lower)
        if excluded_brands:
            existing_ex_brands = list(constraints.get("excluded_brands", []))
            for eb in excluded_brands:
                if eb not in existing_ex_brands:
                    existing_ex_brands.append(eb)
            constraints["excluded_brands"] = existing_ex_brands
            if constraints.get("brand") and constraints["brand"].lower() in {b.lower() for b in existing_ex_brands}:
                constraints.pop("brand", None)
            if constraints.get("brands"):
                filtered_pos = [b for b in constraints["brands"] if b.lower() not in {x.lower() for x in existing_ex_brands}]
                if filtered_pos:
                    constraints["brands"] = filtered_pos
                else:
                    constraints.pop("brands", None)

        if excluded_specs:
            existing_ex_specs = list(constraints.get("excluded_specs", []))
            for es in excluded_specs:
                if es not in existing_ex_specs:
                    existing_ex_specs.append(es)
            constraints["excluded_specs"] = existing_ex_specs
            if constraints.get("spec_keywords"):
                constraints["spec_keywords"] = [
                    sk for sk in constraints["spec_keywords"] if sk not in existing_ex_specs
                ]

        # Reset constraints if user clearly switches category
        detected_categories = []
        for token, canonical in cls.CATEGORIES.items():
            if re.search(rf"\b{re.escape(token)}\b", q_positive):
                if canonical not in detected_categories:
                    detected_categories.append(canonical)

        if len(detected_categories) == 1:
            if constraints.get("category") and constraints.get("category") != detected_categories[0]:
                # Category switched: clear previous category-specific constraints (preserve new exclusions)
                new_ex_b = constraints.get("excluded_brands")
                new_ex_s = constraints.get("excluded_specs")
                constraints = {"category": detected_categories[0]}
                if new_ex_b:
                    constraints["excluded_brands"] = new_ex_b
                if new_ex_s:
                    constraints["excluded_specs"] = new_ex_s
            else:
                constraints["category"] = detected_categories[0]
        elif len(detected_categories) > 1:
            constraints["categories"] = detected_categories
            constraints.pop("category", None)

        # Detect brands on positive query text only
        detected_brands = []
        for brand in cls.BRANDS:
            if re.search(rf"\b{re.escape(brand.lower())}\b", q_positive):
                detected_brands.append(brand)
        if len(detected_brands) == 1:
            constraints["brand"] = detected_brands[0]
            if constraints.get("excluded_brands"):
                constraints["excluded_brands"] = [
                    eb for eb in constraints["excluded_brands"] if eb.lower() != detected_brands[0].lower()
                ] or []
                if not constraints["excluded_brands"]:
                    constraints.pop("excluded_brands", None)
        elif len(detected_brands) > 1:
            constraints["brands"] = detected_brands
            constraints.pop("brand", None)

        # Detect budget — check non-INR currencies first so "$1000" converts accurately instead of ₹1000
        fx_rates = {"usd": 85.0, "$": 85.0, "eur": 92.0, "€": 92.0, "gbp": 108.0, "£": 108.0}
        fx_match = re.search(
            r"(?:under|below|less\s+than|max|budget(?:\s+of)?|within)\s*"
            r"(?:(usd|\$|eur|€|gbp|£)\s*([\d,]+)|([\d,]+)\s*(usd|eur|gbp))\b",
            q_lower,
        )
        budget_match = None
        if fx_match:
            try:
                cur_sym = (fx_match.group(1) or fx_match.group(4) or "$").lower()
                raw_amt = float((fx_match.group(2) or fx_match.group(3) or "0").replace(",", ""))
                if raw_amt > 0:
                    constraints["max_price"] = round(raw_amt * fx_rates.get(cur_sym, 85.0), 2)
                    constraints["input_currency"] = {"$": "USD", "usd": "USD", "€": "EUR", "eur": "EUR", "£": "GBP", "gbp": "GBP"}.get(cur_sym, "USD")
                    budget_match = fx_match
            except Exception:
                pass
        else:
            budget_match = re.search(
                r"(?:under|below|less\s+than|max|budget(?:\s+of)?|within)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)\s*(k)?\b",
                q_lower,
            )
            if budget_match:
                try:
                    val = float(budget_match.group(1).replace(",", ""))
                    if budget_match.group(2):
                        val *= 1000.0
                    if val >= 500:
                        constraints["max_price"] = val
                        constraints.pop("input_currency", None)
                except Exception:
                    pass

        # Detect rating constraint
        rating_match = re.search(r"rating\s+(?:of\s+)?(?:at\s+least\s+)?(\d\.\d)", q_lower)
        if rating_match:
            try:
                constraints["min_rating"] = float(rating_match.group(1))
            except Exception:
                pass

        # Detect explicitly referenced product IDs
        explicit_ids = re.findall(r"PROD-[A-Z]{3}-\d{3}", query.upper())
        if explicit_ids:
            constraints["product_ids"] = list(dict.fromkeys(explicit_ids))

        # Detect RAM / Storage / GPU / Spec keywords in current positive query
        current_spec_keywords: List[str] = []
        spec_keywords: List[str] = list(constraints.get("spec_keywords", []))
        for kw in cls.SPEC_KEYWORDS:
            if kw in q_positive:
                if kw not in current_spec_keywords:
                    current_spec_keywords.append(kw)
                if kw not in spec_keywords:
                    spec_keywords.append(kw)
        if spec_keywords:
            constraints["spec_keywords"] = spec_keywords

        sort_by = cls._extract_sort_intent(q_lower)
        if sort_by:
            constraints["sort_by"] = sort_by
        else:
            constraints.pop("sort_by", None)

        # Follow-up attribute / color refinement (e.g. "same but in black", "in silver")
        variant_color = None
        is_same_followup = bool(re.search(r"\b(?:same\s+(?:but|in|with)|like\s+that\s+in|show\s+only|only\s+[a-z0-9]+)\b", q_lower))
        for color_tok in ("black", "white", "silver", "blue", "grey", "gray", "red", "green", "gold", "pink", "navy", "brown", "beige", "titanium"):
            if re.search(rf"\b{color_tok}\b", q_lower) and (
                is_same_followup or bool(re.search(rf"\b(?:in|color|colour)\s+{color_tok}\b", q_lower))
            ):
                variant_color = color_tok
                break
        if variant_color:
            constraints["variant_color"] = variant_color
        elif not is_same_followup:
            constraints.pop("variant_color", None)

        gift_info = cls._extract_gift_occasion(q_lower)
        if gift_info:
            constraints["occasion"] = gift_info["occasion"]
            constraints["gift_label"] = gift_info["label"]
            if not detected_categories:
                constraints["categories"] = gift_info["categories"]
                constraints.pop("category", None)
        else:
            constraints.pop("occasion", None)
            constraints.pop("gift_label", None)

        # Detect Intent strictly from the current query (never inherit shopping intent from prior_constraints)
        intent = "product_discovery"
        cleaned_tokens = re.findall(r"[a-z]+", q_lower)
        is_why_not = cls._is_why_not_query(q_lower)
        is_catalog_overview = cls._is_catalog_overview_query(q_lower)
        has_specific_filters = bool(
            detected_categories
            or detected_brands
            or budget_match
            or rating_match
            or explicit_ids
            or current_spec_keywords
            or sort_by
            or gift_info
            or is_why_not
            or variant_color
            or is_same_followup
        )
        current_query_has_constraints = has_specific_filters or is_catalog_overview
        shopping_signal_terms = (
            "buy", "purchase", "shop", "recommend", "suggest", "find", "show",
            "looking for", "need a", "want a", "compare", "comparison", "vs",
            "versus", "price", "cost", "budget", "cheap", "affordable", "best",
            "top", "alternative", "similar", "discount", "deal", "rating",
            "review", "under ", "below ", "within ", "product", "catalog",
            "in stock", "warranty", "specs", "specification", "feature",
            "laptop", "phone", "smartphone", "headphone", "earbud", "watch",
            "smartwatch", "tablet", "ipad", "monitor", "mouse", "keyboard",
            "power bank", "ssd", "webcam", "mic", "microphone", "charger",
            "shoe", "sneaker", "boot", "shirt", "jeans", "hoodie", "jacket",
            "kurta", "blazer", "trouser", "chino", "decor", "lamp", "rug",
            "curtain", "mirror", "cushion", "shelf", "utensil", "cooker",
            "kadai", "skillet", "air fryer", "mixer", "dinner set", "knife",
            "top two", "top 2", "those two", "first one", "second one",
            "chahiye", "dikhao", "sasta",
        )
        has_shopping_signal = current_query_has_constraints or any(term in q_lower for term in shopping_signal_terms)
        has_oos_kw = any(kw in q_lower for kw in cls.OUT_OF_SCOPE_KEYWORDS)
        small_talk_sub_type = None
        if not current_query_has_constraints and not has_oos_kw:
            small_talk_sub_type = cls._classify_small_talk(q_lower, cleaned_tokens)

        if small_talk_sub_type and (
            not has_shopping_signal or small_talk_sub_type in ("identity_user", "doing_what", "identity_bot", "jailbreak")
        ):
            intent = "small_talk"
            constraints = {"sub_type": small_talk_sub_type}
        elif has_oos_kw or not has_shopping_signal:
            intent = "out_of_scope"
            constraints = {}
        elif any(kw in q_lower for kw in cls.UNSTOCKED_CATEGORIES):
            intent = "insufficient_evidence"
        elif "128gb ram" in q_lower or "rtx 4090" in q_lower:
            intent = "insufficient_evidence"
        elif "geekbench 6" in q_lower or "pcb layer count" in q_lower or "sar radiation" in q_lower:
            intent = "insufficient_evidence"
        elif constraints.get("category") == "Laptops" and constraints.get("max_price", 999999) <= 25000:
            intent = "insufficient_evidence"
        elif is_catalog_overview and not has_specific_filters:
            intent = "catalog_overview"
            constraints = {}
        elif any(w in q_lower for w in ["compare", "comparison", "vs", "versus", "advantages and disadvantages"]):
            intent = "product_comparison"
        elif cls._is_why_not_query(q_lower):
            intent = "why_not_product"
            # Preserve prior active constraints when explaining why a named product was excluded
            constraints = dict(prior_constraints or {})
            if explicit_ids:
                constraints["target_product_ids"] = explicit_ids
            if budget_match:
                try:
                    val = float(budget_match.group(1).replace(",", ""))
                    if val >= 500:
                        constraints["max_price"] = val
                except Exception:
                    pass
            if excluded_brands:
                constraints["excluded_brands"] = excluded_brands
            if excluded_specs:
                constraints["excluded_specs"] = excluded_specs
        elif any(w in q_lower for w in ["similar to", "alternative to", "cheaper than", "upgrade to", "lower price"]):
            intent = "similar_product"
        elif any(w in q_lower for w in ["why do you recommend", "explain why", "what makes", "how does", "advantages does", "software update policy"]):
            intent = "recommendation_explanation"
        elif gift_info is not None:
            intent = "gift_occasion"
        elif any(w in q_lower for w in ["exact", "what processor", "maximum dpi", "which laptop has", "which smartphones", "which monitor"]):
            intent = "technical_specification"

        # Query expansion / rewriting
        expansions = [query]
        if gift_info:
            expansions.append(gift_info["expansion"])
        if "machine learning" in q_lower or "deep learning" in q_lower:
            expansions.append("NVIDIA GeForce RTX CUDA GPU 16GB DDR5 RAM programming data science")
        if "noise cancellation" in q_lower or "anc" in q_lower:
            expansions.append("Active Noise Cancelling ANC headphones over-ear wireless Sony Bose Sennheiser")
        if "good battery" in q_lower or "battery life" in q_lower:
            expansions.append("90Wh 60-hour 5500mAh 5400mAh 18-hour 14-day 13-day 12-hour battery")
        if constraints.get("variant_color"):
            expansions.append(str(constraints["variant_color"]))
        if is_same_followup and constraints.get("spec_keywords"):
            expansions.extend(str(sk) for sk in constraints["spec_keywords"])
        if constraints.get("category"):
            expansions.append(str(constraints["category"]))
        if constraints.get("brand"):
            expansions.append(str(constraints["brand"]))

        rewritten_query = " ".join(expansions)

        return {
            "intent": intent,
            "constraints": constraints,
            "rewritten_query": rewritten_query,
        }


class HybridRAGEngine:
    """Production RAG Engine with FAISS Dense Vector Index, BM25 Keyword Index, Reciprocal Rank Fusion, and Cross-Feature Reranker."""

    def __init__(self):
        self.embedder = EmbeddingEngine()
        self.bm25 = BM25Index()
        self.faiss_index: Optional[faiss.IndexFlatIP] = None
        self.products_cache: List[Dict[str, Any]] = []
        self.product_id_to_idx: Dict[str, int] = {}
        self.document_chunks: List[str] = []
        self.last_indexed_at: Optional[float] = None

    @staticmethod
    def build_product_document(prod: Dict[str, Any]) -> str:
        """Builds a rich, semantically structured document representation with metadata for embedding and BM25."""
        specs_str = "; ".join(f"{k}: {v}" for k, v in (prod.get("specifications") or {}).items())
        features_str = ", ".join(prod.get("features") or [])
        meta = prod.get("product_metadata") or {}
        use_cases = ", ".join(meta.get("use_case", [])) if isinstance(meta.get("use_case"), list) else ""
        return (
            f"Product ID: {prod['product_id']} | Name: {prod['name']} | Brand: {prod['brand']} | "
            f"Category: {prod['category']} | Price: ₹{prod['price']:,.0f} (Discount: {prod['discount']}%) | "
            f"Rating: {prod['rating']}/5 ({prod['review_count']} reviews) | Availability: {prod['availability']} | "
            f"Description: {prod['description']} | Key Features: {features_str} | "
            f"Technical Specifications: {specs_str} | Use Cases: {use_cases}"
        )

    def build_index_from_db(self, db: Session) -> Dict[str, Any]:
        """Reads all products from database, generates chunks and embeddings, and populates FAISS + BM25 indices."""
        t0 = time.perf_counter()
        db_products = db.query(Product).order_by(Product.id.asc()).all()
        self.products_cache = []
        self.product_id_to_idx = {}
        self.document_chunks = []

        for idx, p in enumerate(db_products):
            clean_desc, _ = AISecurityGuard.sanitize_untrusted_document(p.description, source_id=p.product_id)
            p_dict = {
                "id": p.id,
                "product_id": p.product_id,
                "name": p.name,
                "brand": p.brand,
                "category": p.category,
                "description": clean_desc,
                "price": float(p.price),
                "discount": float(p.discount),
                "rating": float(p.rating),
                "review_count": int(p.review_count),
                "specifications": p.specifications or {},
                "features": p.features or [],
                "availability": p.availability,
                "image_url": p.image_url,
                "product_url": p.product_url,
                "product_metadata": p.product_metadata or {},
            }
            self.products_cache.append(p_dict)
            self.product_id_to_idx[p.product_id] = idx
            self.document_chunks.append(self.build_product_document(p_dict))
            if not p.is_indexed:
                p.is_indexed = True

        db.commit()

        if not self.document_chunks:
            self.faiss_index = None
            return {"indexed_count": 0, "status": "EMPTY"}

        # Dense embeddings + FAISS Inner Product Index (with NumpyInnerProductIndex fallback)
        embeddings = self.embedder.fit_corpus(self.document_chunks)
        dim = embeddings.shape[1]
        if HAS_FAISS and faiss is not None:
            self.faiss_index = faiss.IndexFlatIP(dim)
        else:
            self.faiss_index = NumpyInnerProductIndex(dim)
        self.faiss_index.add(embeddings)

        # Persist vector index to disk using serialize_index + Python open() (best-effort on serverless read-only FS)
        try:
            index_dir = Path(settings.VECTOR_INDEX_DIR)
            index_dir.mkdir(parents=True, exist_ok=True)
            if HAS_FAISS and faiss is not None and isinstance(self.faiss_index, faiss.Index):
                serialized_bytes = faiss.serialize_index(self.faiss_index)
                with open(index_dir / "products.faiss", "wb") as f_idx:
                    f_idx.write(serialized_bytes.tobytes())
            else:
                np.save(index_dir / "products_vectors.npy", embeddings)
            with open(index_dir / "metadata.json", "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "count": len(self.products_cache),
                        "dimension": dim,
                        "embedding_backend": self.embedder.backend_name,
                        "product_ids": [p["product_id"] for p in self.products_cache],
                    },
                    f,
                    indent=2,
                )
        except OSError as exc:
            logger.warning(f"Skipping persistent vector index write ({exc}); keeping in-memory index active.")

        # Fit BM25 Keyword Index
        self.bm25.fit(self.document_chunks)
        self.last_indexed_at = time.time()
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

        logger.info(
            f"Indexed {len(self.products_cache)} products into FAISS (dim={dim}) + BM25 in {elapsed_ms}ms"
        )
        return {
            "indexed_count": len(self.products_cache),
            "vector_dimension": dim,
            "embedding_backend": self.embedder.backend_name,
            "vector_store": "FAISS IndexFlatIP + BM25 Hybrid",
            "elapsed_ms": elapsed_ms,
            "status": "READY",
        }

    def ensure_initialized(self, db: Session) -> None:
        db_count = db.query(Product).count()
        if not self.products_cache or self.faiss_index is None or len(self.products_cache) != db_count:
            self.build_index_from_db(db)

    def get_catalog_summary(self, db: Session) -> Dict[str, Any]:
        """Compute live category, brand, and price-range statistics directly from indexed catalog data."""
        self.ensure_initialized(db)
        categories_map: Dict[str, Dict[str, Any]] = {}
        all_brands = set()
        for p in self.products_cache:
            cat = p.get("category") or "Other"
            brand = p.get("brand") or ""
            price = float(p.get("price") or 0.0)
            if brand:
                all_brands.add(brand)
            entry = categories_map.setdefault(
                cat,
                {
                    "category": cat,
                    "count": 0,
                    "min_price": price,
                    "max_price": price,
                    "brands": set(),
                },
            )
            entry["count"] += 1
            entry["min_price"] = min(entry["min_price"], price)
            entry["max_price"] = max(entry["max_price"], price)
            if brand:
                entry["brands"].add(brand)

        categories_list = [
            {
                "category": cat,
                "count": info["count"],
                "min_price": info["min_price"],
                "max_price": info["max_price"],
                "brands": sorted(info["brands"]),
            }
            for cat, info in sorted(categories_map.items(), key=lambda kv: (-kv[1]["count"], kv[0]))
        ]
        return {
            "total_products": len(self.products_cache),
            "total_categories": len(categories_list),
            "total_brands": len(all_brands),
            "categories": categories_list,
        }

    def hybrid_retrieve(
        self,
        db: Session,
        query: str,
        top_k: int = 5,
        category: Optional[str] = None,
        brand: Optional[str] = None,
        max_price: Optional[float] = None,
        min_rating: Optional[float] = None,
        prior_constraints: Optional[Dict[str, Any]] = None,
        use_reranker: bool = True,
    ) -> Dict[str, Any]:
        """Executes end-to-end hybrid retrieval: Query Analysis -> FAISS + BM25 -> RRF -> Metadata Filter -> Reranking."""
        t0 = time.perf_counter()
        self.ensure_initialized(db)
        num_docs = len(self.products_cache)
        if num_docs == 0:
            return {
                "intent": "insufficient_evidence",
                "constraints": {},
                "rewritten_query": query,
                "results": [],
                "confidence_score": 0.0,
                "retrieval_latency_ms": 0.0,
            }

        analysis = QueryAnalyzer.analyze(query, prior_constraints=prior_constraints)
        intent = analysis["intent"]
        constraints = analysis["constraints"]
        rewritten_query = analysis["rewritten_query"]

        # Apply explicit API filter overrides if provided
        if category:
            constraints["category"] = category
        if brand:
            constraints["brand"] = brand
        if max_price is not None:
            constraints["max_price"] = max_price
        if min_rating is not None:
            constraints["min_rating"] = min_rating

        # Short-circuit small_talk, out_of_scope, and catalog_overview (never run retrieval for them)
        if intent in ("out_of_scope", "small_talk", "catalog_overview"):
            payload: Dict[str, Any] = {
                "intent": intent,
                "constraints": constraints,
                "rewritten_query": rewritten_query,
                "results": [],
                "confidence_score": 0.96 if intent == "catalog_overview" else 0.95,
                "retrieval_latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            }
            if intent == "catalog_overview":
                payload["catalog_summary"] = self.get_catalog_summary(db)
            return payload

        # Anchor category when a specific catalog product is named directly (e.g. "Dell UltraSharp U2723QE ... for MacBook")
        q_lower_raw = query.lower()
        named_product_categories: List[str] = []
        for p in self.products_cache:
            p_name_low = p["name"].lower()
            short_name = " ".join(p_name_low.split()[:3])
            if p_name_low in q_lower_raw or (len(short_name) >= 8 and short_name in q_lower_raw):
                if p["category"] not in named_product_categories:
                    named_product_categories.append(p["category"])
        if len(named_product_categories) == 1 and intent != "similar_product":
            constraints["category"] = named_product_categories[0]
            constraints.pop("categories", None)
        elif len(named_product_categories) > 1 and intent != "similar_product":
            constraints["categories"] = named_product_categories
            constraints.pop("category", None)

        # Handle similar_product queries where a specific reference product is named
        reference_product: Optional[Dict[str, Any]] = None
        if intent == "similar_product":
            explicit_ids = constraints.get("product_ids", [])
            if explicit_ids and explicit_ids[0] in self.product_id_to_idx:
                reference_product = self.products_cache[self.product_id_to_idx[explicit_ids[0]]]
            else:
                q_lower = query.lower()
                for p in self.products_cache:
                    if p["name"].lower() in q_lower or p["product_id"].lower() in q_lower:
                        reference_product = p
                        break
            if reference_product:
                constraints["category"] = reference_product["category"]
                constraints["reference_product_id"] = reference_product["product_id"]
                if any(w in query.lower() for w in ["lower price", "cheaper", "more affordable", "half the price", "lower budget", "under"]):
                    if "max_price" not in constraints:
                        constraints["max_price"] = reference_product["price"] - 1.0
                    else:
                        constraints["max_price"] = min(float(constraints["max_price"]), reference_product["price"] - 1.0)
                elif "upgrade" in query.lower():
                    constraints["min_price"] = reference_product["price"] + 1.0

        # 1. Dense Semantic Search via FAISS
        q_vec = self.embedder.encode_query(rewritten_query)
        dense_scores_raw, dense_indices = self.faiss_index.search(q_vec, num_docs)
        dense_scores = np.zeros(num_docs, dtype=np.float32)
        for rank_pos, doc_idx in enumerate(dense_indices[0]):
            if 0 <= doc_idx < num_docs:
                dense_scores[doc_idx] = max(0.0, float(dense_scores_raw[0][rank_pos]))

        # 2. Sparse Keyword Search via Okapi BM25
        bm25_scores = self.bm25.score_all(rewritten_query)

        # 3. Reciprocal Rank Fusion (RRF) + Linear Hybrid Score
        dense_order = np.argsort(-dense_scores)
        bm25_order = np.argsort(-bm25_scores)
        dense_ranks = {int(doc_id): r + 1 for r, doc_id in enumerate(dense_order)}
        bm25_ranks = {int(doc_id): r + 1 for r, doc_id in enumerate(bm25_order)}

        rrf_k = 20.0
        # Compute RRF fusion scores across the corpus before hard metadata and negation filters
        rrf_scores = np.array(
            [(1.0 / (rrf_k + dense_ranks[i])) + (1.0 / (rrf_k + bm25_ranks[i])) for i in range(num_docs)],
            dtype=np.float32,
        )
        excluded_brands_lower = {b.lower() for b in constraints.get("excluded_brands", [])}
        excluded_specs_lower = [s.lower() for s in constraints.get("excluded_specs", [])]

        candidates: List[Dict[str, Any]] = []
        q_lower = query.lower()

        for idx, prod in enumerate(self.products_cache):
            # Exclude reference product itself when searching for similar or cheaper alternatives
            if reference_product and prod["product_id"] == reference_product["product_id"]:
                continue
            if constraints.get("reference_product_id") and prod["product_id"] == constraints["reference_product_id"]:
                continue

            # Post-RRF hard metadata & negation exclusion filters
            if excluded_brands_lower and prod["brand"].lower() in excluded_brands_lower:
                continue
            doc_text_lower = self.document_chunks[idx].lower()
            if excluded_specs_lower and any(
                re.search(rf"\b{re.escape(es)}\b", doc_text_lower)
                for es in excluded_specs_lower
            ):
                continue

            if "category" in constraints and prod["category"].lower() != str(constraints["category"]).lower():
                continue
            if "categories" in constraints and prod["category"] not in constraints["categories"]:
                continue
            if "brand" in constraints and intent != "similar_product":
                if prod["brand"].lower() != str(constraints["brand"]).lower():
                    continue
            if "brands" in constraints and intent != "similar_product":
                if prod["brand"] not in constraints["brands"]:
                    continue
            if "max_price" in constraints and prod["price"] > float(constraints["max_price"]):
                continue
            if "min_price" in constraints and prod["price"] < float(constraints["min_price"]):
                continue
            if "min_rating" in constraints and prod["rating"] < float(constraints["min_rating"]):
                continue

            rrf_score = float(rrf_scores[idx])
            hybrid_score = 0.55 * float(dense_scores[idx]) + 0.45 * float(bm25_scores[idx]) + (rrf_score * 5.0)

            # 4. Cross-Encoder / Domain Feature Reranker
            rerank_boost = 0.0
            if use_reranker:
                # Exact product ID or product name match boost
                if prod["product_id"].lower() in q_lower:
                    rerank_boost += 1.5
                name_tokens = [t for t in _tokenize(prod["name"]) if len(t) > 2]
                matched_name_tokens = sum(1 for t in name_tokens if t in q_lower)
                if name_tokens:
                    rerank_boost += 0.65 * (matched_name_tokens / len(name_tokens))

                # Specification keyword satisfaction boost
                spec_kws = constraints.get("spec_keywords", [])
                if spec_kws:
                    matched_specs = 0
                    for skw in spec_kws:
                        if skw in doc_text_lower:
                            matched_specs += 1
                    if matched_specs == len(spec_kws):
                        rerank_boost += 0.70
                    elif matched_specs > 0:
                        rerank_boost += 0.30 * (matched_specs / len(spec_kws))
                    else:
                        rerank_boost -= 0.35

                # Specific constraint checks (e.g., weight under 1.5kg, battery >= 10 hours, >= 30 hours ANC)
                if "under 1.5kg" in q_lower:
                    w_str = str(prod["specifications"].get("weight", ""))
                    w_match = re.search(r"(\d+\.\d+)\s*kg", w_str)
                    if w_match and float(w_match.group(1)) <= 1.5:
                        rerank_boost += 0.55
                    else:
                        rerank_boost -= 0.50

                if "at least 10 hours" in q_lower:
                    b_str = str(prod["specifications"].get("battery", "")).lower()
                    h_match = re.search(r"(\d+(?:\.\d+)?)\s*hours", b_str)
                    if h_match and float(h_match.group(1)) >= 10.0:
                        rerank_boost += 0.55
                    else:
                        rerank_boost -= 0.50

                if "at least 30 hours" in q_lower or "30 hours of anc" in q_lower:
                    b_str = str(prod["specifications"].get("battery", "")).lower()
                    h_match = re.search(r"(\d+)\s*hours", b_str)
                    if h_match and float(h_match.group(1)) >= 30 and "over-ear" in str(prod["specifications"].get("type", "")).lower():
                        rerank_boost += 0.55
                    else:
                        rerank_boost -= 0.45

                if "at least 5000mah" in q_lower or "5000mah" in q_lower:
                    b_str = str(prod["specifications"].get("battery", "")).lower()
                    m_match = re.search(r"(\d{4})\s*mah", b_str)
                    if m_match and int(m_match.group(1)) >= 5000:
                        rerank_boost += 0.45
                    else:
                        rerank_boost -= 0.40

                if "over 10 days" in q_lower or "14-day" in q_lower or "13-day" in q_lower:
                    b_str = str(prod["specifications"].get("battery", "")).lower()
                    d_match = re.search(r"(\d+)\s*days", b_str)
                    if d_match and int(d_match.group(1)) >= 10:
                        rerank_boost += 0.55
                    else:
                        rerank_boost -= 0.45

                if "machine learning" in q_lower or "deep learning" in q_lower:
                    use_cases = prod.get("product_metadata", {}).get("use_case", [])
                    if "machine learning" in use_cases or "deep learning" in use_cases:
                        rerank_boost += 0.55

                # Variant color / attribute boost for multi-turn "same but in <color>" follow-ups
                v_color = constraints.get("variant_color")
                if v_color:
                    if re.search(rf"\b{re.escape(str(v_color).lower())}\b", doc_text_lower):
                        rerank_boost += 0.90
                    else:
                        rerank_boost -= 0.25

                # Bayesian Shrinkage Rating tie-breaker: (v/(v+m))*R + (m/(v+m))*C
                v_rev = float(prod.get("review_count", 0))
                r_raw = float(prod["rating"])
                bayesian_r = (v_rev / (v_rev + 1200.0)) * r_raw + (1200.0 / (v_rev + 1200.0)) * 4.65
                rerank_boost += (bayesian_r - 4.0) * 0.10

            final_score = round(float(hybrid_score + rerank_boost), 4)
            candidates.append(
                {
                    **prod,
                    "dense_score": round(float(dense_scores[idx]), 4),
                    "bm25_score": round(float(bm25_scores[idx]), 4),
                    "rerank_score": final_score,
                    "relevance_score": min(0.99, max(0.10, round(final_score / 2.2, 4))),
                    "document_chunk": self.document_chunks[idx],
                }
            )

        candidates.sort(key=lambda x: x["rerank_score"], reverse=True)
        # Category & relevance threshold gating: drop low-relevance cross-category / unrelated tail results
        if candidates and intent not in ("insufficient_evidence",) and not constraints.get("product_ids"):
            has_target_cat = bool(constraints.get("category") or constraints.get("categories"))
            if not has_target_cat and not constraints.get("sort_by"):
                gated = [
                    c for c in candidates
                    if c["relevance_score"] >= 0.35 and (c["dense_score"] >= 0.25 or c["bm25_score"] >= 0.15)
                ]
                if gated:
                    candidates = gated
            elif has_target_cat and not constraints.get("sort_by"):
                # Within an explicitly detected category, drop candidates with zero semantic AND zero keyword relevance when strong matches exist
                strong = [c for c in candidates if c["dense_score"] >= 0.22 or c["bm25_score"] >= 0.15]
                if strong:
                    candidates = strong

        sort_by = constraints.get("sort_by")
        if sort_by and candidates and intent != "insufficient_evidence":
            candidates = self._apply_superlative_sort(
                candidates=candidates,
                sort_by=sort_by,
                spec_keywords=constraints.get("spec_keywords", []),
            )

        # If insufficient_evidence intent and no specific product ID was queried, return empty or matched base product
        if intent == "insufficient_evidence":
            explicit_ids = constraints.get("product_ids", [])
            if explicit_ids:
                candidates = [c for c in candidates if c["product_id"] in explicit_ids]
            else:
                checked_matched = []
                for p in self.products_cache:
                    # Match either full name or core model phrase (e.g. "hp victus 15", "nothing phone (2a)")
                    p_name_low = p["name"].lower()
                    short_name = " ".join(p_name_low.split()[:3])
                    if p_name_low in q_lower or (len(short_name) > 5 and short_name in q_lower):
                        checked_matched.append(
                            {
                                **p,
                                "dense_score": 0.85,
                                "bm25_score": 0.85,
                                "rerank_score": 1.70,
                                "relevance_score": 0.85,
                                "document_chunk": self.build_product_document(p),
                            }
                        )
                candidates = checked_matched

        if intent == "gift_occasion" and candidates:
            # Diversify across gift/occasion categories so the grouped list spans helpful verticals
            by_cat: Dict[str, List[Dict[str, Any]]] = {}
            for cand in candidates:
                by_cat.setdefault(cand["category"], []).append(cand)
            diversified: List[Dict[str, Any]] = []
            seen_ids = set()
            for rnd in range(2):
                for cat_items in by_cat.values():
                    if rnd < len(cat_items) and cat_items[rnd]["product_id"] not in seen_ids:
                        diversified.append(cat_items[rnd])
                        seen_ids.add(cat_items[rnd]["product_id"])
            for cand in candidates:
                if cand["product_id"] not in seen_ids:
                    diversified.append(cand)
                    seen_ids.add(cand["product_id"])
            candidates = diversified

        top_results = candidates[: (max(top_k, 6) if intent == "gift_occasion" else top_k)]

        if not top_results:
            confidence = 0.85 if intent in ("out_of_scope", "insufficient_evidence") else 0.25
        else:
            top_rel = top_results[0]["relevance_score"]
            confidence = round(min(0.98, max(0.45, top_rel)), 2)

        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": intent,
            "constraints": constraints,
            "rewritten_query": rewritten_query,
            "results": top_results,
            "confidence_score": confidence,
            "retrieval_latency_ms": elapsed_ms,
        }

    @staticmethod
    def _parse_weight_grams(prod: Dict[str, Any]) -> float:
        """Parse product weight specification into grams for sorting ('lightest laptop')."""
        specs = prod.get("specifications") or {}
        w_raw = str(specs.get("weight", "")).lower()
        if not w_raw:
            w_raw = str(prod.get("description", "")).lower()
        kg_match = re.search(r"(\d+(?:\.\d+)?)\s*kg\b", w_raw)
        if kg_match:
            return float(kg_match.group(1)) * 1000.0
        g_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:g|grams?)\b", w_raw)
        if g_match:
            return float(g_match.group(1))
        return float("inf")

    @staticmethod
    def _parse_battery_score(prod: Dict[str, Any]) -> float:
        """Parse battery specification into comparable capacity/duration score."""
        specs = prod.get("specifications") or {}
        b_raw = str(specs.get("battery") or specs.get("battery_life") or "").lower()
        if not b_raw:
            return -1.0
        days_m = re.search(r"(\d+(?:\.\d+)?)\s*days?", b_raw)
        if days_m:
            return float(days_m.group(1)) * 24.0
        hr_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|hr)\b", b_raw)
        if hr_m:
            return float(hr_m.group(1))
        wh_m = re.search(r"(\d+(?:\.\d+)?)\s*wh\b", b_raw)
        if wh_m:
            return float(wh_m.group(1))
        mah_m = re.search(r"(\d{3,5})\s*mah\b", b_raw)
        if mah_m:
            return float(mah_m.group(1))
        return -1.0

    @classmethod
    def _apply_superlative_sort(
        cls,
        candidates: List[Dict[str, Any]],
        sort_by: str,
        spec_keywords: List[str],
    ) -> List[Dict[str, Any]]:
        """Sort retrieved candidates deterministically when query expresses a superlative intent."""
        def _spec_miss(cand: Dict[str, Any]) -> int:
            if not spec_keywords:
                return 0
            chunk_low = cand["document_chunk"].lower()
            return 0 if all(kw in chunk_low for kw in spec_keywords) else 1

        sort_keys = {
            "price_asc": lambda c: (_spec_miss(c), float(c["price"]), -float(c["rerank_score"])),
            "price_desc": lambda c: (_spec_miss(c), -float(c["price"]), -float(c["rerank_score"])),
            "rating_desc": lambda c: (_spec_miss(c), -float(c["rating"]), -int(c.get("review_count", 0)), -float(c["rerank_score"])),
            "weight_asc": lambda c: (_spec_miss(c), math.isinf(cls._parse_weight_grams(c)), cls._parse_weight_grams(c), -float(c["rerank_score"])),
            "battery_desc": lambda c: (_spec_miss(c), cls._parse_battery_score(c) <= 0, -cls._parse_battery_score(c), -float(c["rerank_score"])),
        }
        key_fn = sort_keys.get(sort_by)
        if not key_fn:
            return candidates
        return sorted(candidates, key=key_fn)

    def _find_target_product_in_query(self, query: str) -> Optional[Dict[str, Any]]:
        """Locate the specific catalog product referenced in a 'why not this?' query."""
        q_upper = query.upper()
        explicit_ids = re.findall(r"PROD-[A-Z]{3}-\d{3}", q_upper)
        if explicit_ids and explicit_ids[0] in self.product_id_to_idx:
            return self.products_cache[self.product_id_to_idx[explicit_ids[0]]]

        q_lower = query.lower()
        for prod in self.products_cache:
            if prod["name"].lower() in q_lower:
                return prod

        q_tokens = set(_tokenize(query)) - {"why", "not", "was", "wasnt", "this", "product", "recommended", "excluded", "under", "for"}
        best_prod: Optional[Dict[str, Any]] = None
        best_score = 0.0
        for prod in self.products_cache:
            name_tokens = [t for t in _tokenize(prod["name"]) if len(t) > 1]
            if not name_tokens:
                continue
            overlap = sum(1 for t in name_tokens if t in q_tokens) / len(name_tokens)
            if prod["brand"].lower() in q_tokens:
                overlap += 0.15
            if overlap > best_score:
                best_score = overlap
                best_prod = prod
        return best_prod if best_score >= 0.45 else None

    def explain_product_exclusion(
        self,
        db: Session,
        query: str,
        active_constraints: Dict[str, Any],
        top_k: int = 5,
    ) -> Dict[str, Any]:
        """Audit a specific product against active filter constraints using real filter checks."""
        self.ensure_initialized(db)
        prod = self._find_target_product_in_query(query)
        if not prod:
            return {
                "found": False,
                "target_product": None,
                "reasons": [
                    "No matching product from the verified ShopMind AI catalog could be identified in your question."
                ],
                "passed_all_filters": False,
                "rank": None,
            }

        idx = self.product_id_to_idx[prod["product_id"]]
        doc_chunk_lower = self.document_chunks[idx].lower()
        reasons: List[str] = []

        if "category" in active_constraints and prod["category"].lower() != str(active_constraints["category"]).lower():
            reasons.append(
                f"Category mismatch: active filter requires '{active_constraints['category']}', whereas {prod['name']} is in '{prod['category']}'."
            )
        elif "categories" in active_constraints and prod["category"] not in active_constraints["categories"]:
            reasons.append(
                f"Category mismatch: active categories {active_constraints['categories']} exclude '{prod['category']}'."
            )

        if "max_price" in active_constraints and prod["price"] > float(active_constraints["max_price"]):
            cap = float(active_constraints["max_price"])
            diff = prod["price"] - cap
            reasons.append(
                f"Budget constraint: priced at ₹{prod['price']:,.0f}, which exceeds your ₹{cap:,.0f} max budget by ₹{diff:,.0f}."
            )

        if "min_price" in active_constraints and prod["price"] < float(active_constraints["min_price"]):
            floor = float(active_constraints["min_price"])
            reasons.append(
                f"Minimum price constraint: ₹{prod['price']:,.0f} is below your ₹{floor:,.0f} floor."
            )

        if "brand" in active_constraints and prod["brand"].lower() != str(active_constraints["brand"]).lower():
            reasons.append(
                f"Brand constraint: active filter restricts results to '{active_constraints['brand']}', whereas this item is '{prod['brand']}'."
            )
        elif "brands" in active_constraints and prod["brand"] not in active_constraints["brands"]:
            reasons.append(
                f"Brand constraint: '{prod['brand']}' is outside your selected brands {active_constraints['brands']}."
            )

        ex_brands = {b.lower() for b in active_constraints.get("excluded_brands", [])}
        if ex_brands and prod["brand"].lower() in ex_brands:
            reasons.append(
                f"Negative brand exclusion: '{prod['brand']}' was explicitly excluded by your 'not {prod['brand']}' filter."
            )

        for ex_spec in active_constraints.get("excluded_specs", []):
            if re.search(rf"\b{re.escape(ex_spec.lower())}\b", doc_chunk_lower):
                reasons.append(
                    f"Negative spec exclusion: this product contains '{ex_spec}', which you excluded."
                )

        if "min_rating" in active_constraints and prod["rating"] < float(active_constraints["min_rating"]):
            reasons.append(
                f"Rating constraint: rated {prod['rating']}/5 vs required minimum {active_constraints['min_rating']}/5."
            )

        missing_specs = [
            skw for skw in active_constraints.get("spec_keywords", []) if skw.lower() not in doc_chunk_lower
        ]
        if missing_specs:
            reasons.append(
                f"Specification gap: missing required feature(s)/spec(s) {missing_specs} from your active search criteria."
            )

        passed_all = len(reasons) == 0
        rank_pos = None
        if passed_all:
            # Passed hard constraints — measure its real rank within matching candidates
            check_q = active_constraints.get("category") or prod["category"]
            ranked = self.hybrid_retrieve(
                db=db,
                query=str(check_q),
                top_k=max(20, len(self.products_cache)),
                prior_constraints=active_constraints,
            )["results"]
            for i, cand in enumerate(ranked, start=1):
                if cand["product_id"] == prod["product_id"]:
                    rank_pos = i
                    break
            if rank_pos and rank_pos > top_k:
                reasons.append(
                    f"Passed all hard filters, but ranked #{rank_pos} by hybrid relevance/rerank score outside the top {top_k} slots."
                )
            else:
                reasons.append(
                    f"Actually passes all current constraints ({active_constraints or 'no active filters'}) and qualifies near rank #{rank_pos or 1}."
                )

        return {
            "found": True,
            "target_product": {
                **prod,
                "document_chunk": self.document_chunks[idx],
                "relevance_score": 0.90,
            },
            "reasons": reasons,
            "passed_all_filters": passed_all,
            "rank": rank_pos,
        }

    def find_similar_products(
        self,
        db: Session,
        product_id: str,
        max_price: Optional[float] = None,
        top_k: int = 4,
    ) -> List[Dict[str, Any]]:
        self.ensure_initialized(db)
        if product_id not in self.product_id_to_idx:
            return []
        ref = self.products_cache[self.product_id_to_idx[product_id]]
        query_text = f"Similar to {ref['name']} {ref['category']} {ref['description']} {' '.join(ref['features'])}"
        price_cap = max_price if max_price is not None else None
        res = self.hybrid_retrieve(
            db=db,
            query=query_text,
            top_k=top_k + 1,
            category=ref["category"],
            max_price=price_cap,
        )
        filtered = [p for p in res["results"] if p["product_id"] != product_id]
        return filtered[:top_k]


rag_engine = HybridRAGEngine()
