from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.database import supabase
from app.routers.producer_products import story_key
from app.services.catalogue import PUBLIC_PRODUCT, catalogue_rows, public_products
from app.services.purchase import valid_purchase_url

router = APIRouter(prefix="/api/products", tags=["Products"])


@router.get("")
def get_products():
    products = sorted(catalogue_rows(supabase), key=lambda product: product["name"].casefold())
    return {"total": len(products), "products": products}


@router.get("/{product_id}")
def get_product(product_id: UUID):
    rows = public_products(supabase.table("products").select(PUBLIC_PRODUCT)).eq(
        "id", str(product_id)
    ).limit(1).execute().data
    if not rows:
        raise HTTPException(status_code=404, detail="Product not found.")

    product = rows[0]
    channels = (
        supabase.table("purchase_channels")
        .select("id,product_id,channel_type,label,url,is_primary")
        .eq("producer_id", product["producer_id"])
        .eq("is_active", True)
        .or_(f"product_id.is.null,product_id.eq.{product_id}")
        .order("is_primary", desc=True)
        .execute()
    ).data
    product["purchase_channels"] = [channel for channel in channels if valid_purchase_url(channel["url"])]
    stories = supabase.table("cultural_stories").select("slug").eq(
        "slug", "memory-" + story_key(product_id)).eq("status", "published").limit(1).execute().data
    if stories:
        product["story_slug"] = stories[0]["slug"]
    product["purchase_channels"].sort(key=lambda channel: channel.get("product_id") is None)
    return product
