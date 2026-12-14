from collections import Counter

from fastapi import APIRouter, Depends, HTTPException

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client


router = APIRouter(
    prefix="/api/dashboard",
    tags=["Producer Dashboard"]
)


# ==========================================
# PRODUCER DASHBOARD OVERVIEW
# ==========================================

@router.get("/overview")
def get_dashboard_overview(
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    # Retrieve businesses owned by this producer
    businesses = (
        client.table("producers")
        .select("""
            id,
            business_name,
            business_name_ar,
            description,
            emirate,
            city,
            logo_url,
            listing_type,
            status
        """)
        .eq("owner_id", user["id"])
        .execute()
    ).data

    if not businesses:
        raise HTTPException(
            status_code=404,
            detail="No registered business found."
        )

    if len(businesses) > 1:
        raise HTTPException(
            status_code=409,
            detail="Multiple businesses found. Business selection required."
        )

    business = businesses[0]
    producer_id = business["id"]

    # Retrieve the producer's products
    products = (
        client.table("products")
        .select("""
            id,
            name,
            name_ar,
            price,
            currency,
            image_url,
            status
        """)
        .eq("producer_id", producer_id)
        .execute()
    ).data

    product_ids = [
        product["id"]
        for product in products
    ]

    views = []
    clicks = []
    saves = []

    # Retrieve analytics only for owned products
    if product_ids:

        views = (
            client.table("product_views")
            .select("product_id")
            .in_("product_id", product_ids)
            .execute()
        ).data

        clicks = (
            client.table("channel_clicks")
            .select("product_id")
            .in_("product_id", product_ids)
            .execute()
        ).data

        saves = (
            client.table("saved_products")
            .select("product_id")
            .in_("product_id", product_ids)
            .execute()
        ).data

    # Calculate individual product performance
    view_counts = Counter(
        item["product_id"] for item in views
    )

    click_counts = Counter(
        item["product_id"] for item in clicks
    )

    save_counts = Counter(
        item["product_id"] for item in saves
    )

    product_performance = []

    for product in products:
        if product["status"] == "archived":
            continue

        product_id = product["id"]

        product_performance.append({
            **product,
            "views": view_counts[product_id],
            "purchase_clicks": click_counts[product_id],
            "saves": save_counts[product_id]
        })

    # Rank products by views
    product_performance.sort(
        key=lambda product: product["views"],
        reverse=True
    )

    return {
        "business": business,

        "overview": {
            "total_products": len(products),

            "published_products": sum(
                p["status"] == "published"
                for p in products
            ),

            "draft_products": sum(
                p["status"] == "draft"
                for p in products
            ),

            "archived_products": sum(
                p["status"] == "archived"
                for p in products
            ),

            "total_views": len(views),

            "total_purchase_clicks": len(clicks),

            "total_saves": len(saves)
        },

        "product_performance": product_performance
    }

# ==========================================
# PRODUCER DEMAND INTELLIGENCE
# ==========================================

@router.get("/demand")
def get_dashboard_demand(
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    # Retrieve the producer's business
    businesses = (
        client.table("producers")
        .select("id, business_name, status, listing_type")
        .eq("owner_id", user["id"])
        .execute()
    ).data

    if not businesses:
        raise HTTPException(
            status_code=404,
            detail="No registered business found."
        )

    if len(businesses) > 1:
        raise HTTPException(
            status_code=409,
            detail="Business selection required."
        )

    business = businesses[0]

    # Restrict market insights to approved businesses
    if business["status"] != "approved" or business["listing_type"] == "demo":
        raise HTTPException(
            status_code=403,
            detail="Business approval is required."
        )

    # Identify relevant product categories
    products = (
        client.table("products")
        .select("category_id")
        .eq("producer_id", business["id"])
        .in_("status", ["published", "draft"])
        .execute()
    ).data

    category_ids = {
        product["category_id"]
        for product in products
        if product["category_id"] is not None
    }

    # Retrieve aggregated market demand
    geographic_demand = (
        client.rpc("get_geographic_demand")
        .execute()
    ).data

    category_demand = (
        client.rpc("get_category_demand")
        .execute()
    ).data

    # Minimum number of customers required
    # before displaying a demand group
    minimum_customers = 3

    geographic_demand = [
        item for item in geographic_demand
        if item["unique_customers"] >= minimum_customers
    ]

    relevant_demand = [
        item for item in category_demand
        if item["category_id"] in category_ids
        and item["unique_customers"] >= minimum_customers
    ]

    relevant_demand.sort(
        key=lambda item: item["unique_customers"],
        reverse=True
    )

    return {
        "business_name": business["business_name"],

        "geographic_demand": geographic_demand,

        "relevant_category_demand": relevant_demand,

        "privacy_threshold": minimum_customers,

        "has_geographic_demand": bool(
            geographic_demand
        ),

        "has_relevant_demand": bool(
            relevant_demand
        ),

        "message": (
            "Demand insights are based on active "
            "customer wishes. Small demand groups "
            "are hidden to protect customer privacy."
        )
    }