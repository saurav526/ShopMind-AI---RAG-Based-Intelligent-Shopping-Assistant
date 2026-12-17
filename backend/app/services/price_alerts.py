"""Background and on-demand wishlist price-drop alert checker."""

from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.core.config import logger
from app.models.models import Product, WishlistItem, utc_now


def check_price_drop_alerts(db: Session, user_id: Optional[int] = None) -> Dict[str, Any]:
    """Evaluate wishlist items with target prices against current catalog prices and trigger alerts."""
    query = db.query(WishlistItem).filter(WishlistItem.target_price.isnot(None))
    if user_id is not None:
        query = query.filter(WishlistItem.user_id == user_id)

    items = query.all()
    now = utc_now()
    alerts: List[Dict[str, Any]] = []

    for item in items:
        product = item.product or db.query(Product).filter(Product.product_id == item.product_id).first()
        if not product:
            continue
        item.last_checked_at = now
        current_price = float(product.price)
        target = float(item.target_price)
        if current_price <= target:
            item.alert_triggered = True
            item.triggered_price = current_price
            if not item.alert_triggered_at:
                item.alert_triggered_at = now
            alerts.append(
                {
                    "wishlist_item_id": item.id,
                    "user_id": item.user_id,
                    "product_id": product.product_id,
                    "product_name": product.name,
                    "current_price": current_price,
                    "target_price": target,
                    "savings": round(target - current_price, 2),
                    "triggered_at": item.alert_triggered_at.isoformat() if item.alert_triggered_at else now.isoformat(),
                }
            )
        else:
            item.alert_triggered = False
            item.triggered_price = None
            item.alert_triggered_at = None

    if items:
        db.commit()
    logger.debug(f"Price-drop check evaluated {len(items)} tracked wishlist items ({len(alerts)} alerts triggered).")
    return {
        "checked_count": len(items),
        "triggered_count": len(alerts),
        "alerts": alerts,
    }
