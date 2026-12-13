from fastapi import APIRouter, HTTPException
from uuid import UUID
from app.database import supabase

router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)

PRODUCT_FIELDS = """
    *,
    producers(
        id,
        business_name,
        business_name_ar,
        city,
        emirate,
        listing_type
    ),
    categories(
        id,
        name,
        name_ar,
        slug
    )
"""


@router.get("")
def get_products():
    response = (
        supabase.table("products")
        .select(PRODUCT_FIELDS)
        .eq("status", "published")
        .order("name")
        .execute()
    )

    return {
        "total": len(response.data),
        "products": response.data
    }


@router.get("/{product_id}")
def get_product(product_id: UUID):
    response = (
        supabase.table("products")
        .select(PRODUCT_FIELDS)
        .eq("id", str(product_id))
        .eq("status", "published")
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    product = response.data[0]

    channels = (
        supabase.table("purchase_channels")
        .select("*")
        .eq("producer_id", product["producer_id"])
        .eq("is_active", True)
        .execute()
    )

    product["purchase_channels"] = [
        channel for channel in channels.data
        if channel["product_id"] is None
        or channel["product_id"] == str(product_id)
    ]

    return product