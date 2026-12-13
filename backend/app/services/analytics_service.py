import logging

from app.services.admin_service import get_admin_client


logger = logging.getLogger(__name__)


def track_search(
    query: str,
    search_type: str,
    results_count: int,
    user_id: str | None = None,
    emirate: str | None = None,
    category_id: str | None = None
):

    if not query.strip():
        return

    try:
        client = get_admin_client()

        client.table("search_events").insert({
            "search_query": query.strip()[:500],
            "search_type": search_type,
            "results_count": results_count,
            "user_id": user_id,
            "emirate": emirate,
            "category_id": category_id
        }).execute()

    except Exception:
        logger.exception("Failed to record search event.")

def track_product_view(
    product_id: str,
    source: str,
    user_id: str | None = None,
    emirate: str | None = None
):

    try:
        client = get_admin_client()

        client.table("product_views").insert({
            "product_id": product_id,
            "source": source,
            "user_id": user_id,
            "emirate": emirate
        }).execute()

        return True

    except Exception:
        logger.exception("Failed to record product view.")
        return False


def track_channel_click(
    channel_id: str,
    product_id: str,
    user_id: str | None = None,
    emirate: str | None = None
):

    try:
        client = get_admin_client()

        client.table("channel_clicks").insert({
            "channel_id": channel_id,
            "product_id": product_id,
            "user_id": user_id,
            "emirate": emirate
        }).execute()

        return True

    except Exception:
        logger.exception("Failed to record channel click.")
        return False