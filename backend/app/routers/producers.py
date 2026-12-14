from fastapi import APIRouter, HTTPException
from uuid import UUID
from app.database import supabase
from app.services.purchase import valid_purchase_url
from app.services.catalogue import PUBLIC_PRODUCT, public_products

router = APIRouter(
    prefix="/api/producers",
    tags=["Producers"]
)

PUBLIC_FIELDS = """
    id,
    business_name,
    business_name_ar,
    description,
    emirate,
    city,
    logo_url,
    cover_image_url,
    source_url,
    listing_type
"""


@router.get("")
def get_producers():
    response = (
        supabase.table("producers")
        .select(PUBLIC_FIELDS)
        .eq("status", "approved")
        .neq("listing_type", "demo")
        .order("business_name")
        .execute()
    )

    return {
        "total": len(response.data),
        "producers": response.data
    }


@router.get("/{producer_id}")
def get_producer(producer_id: UUID):
    response = (
        supabase.table("producers")
        .select(PUBLIC_FIELDS)
        .eq("id", str(producer_id))
        .eq("status", "approved")
        .neq("listing_type", "demo")
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Producer not found"
        )

    producer = response.data[0]

    products = (
        public_products(supabase.table("products").select(PUBLIC_PRODUCT))
        .eq("producer_id", str(producer_id))
        .execute()
    )

    links = supabase.table("purchase_channels").select("id,label,url").eq(
        "producer_id", str(producer_id)).eq("is_active", True).is_("product_id", "null").execute().data
    producer["store_links"] = [link for link in links if valid_purchase_url(link["url"])]
    producer["products"] = products.data

    return producer