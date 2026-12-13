"""Shared visibility rules for public product reads."""

PUBLIC_PRODUCER = "producers!inner(id,business_name,business_name_ar,city,emirate)"
PUBLIC_VARIANTS = """
    product_variants(id,variant_name,variant_name_ar,attributes,price,image_url,
                     is_available,is_default,is_active)
"""
PUBLIC_PRODUCT = f"""
    id,producer_id,category_id,name,name_ar,description,description_ar,price,currency,
    image_url,is_available,tags,ingredients,flavors,origin,festival_names,cultural_significance,
    {PUBLIC_PRODUCER},categories(id,name,name_ar,slug),{PUBLIC_VARIANTS}
"""


def public_products(query, prefix=""):
    return (
        query.eq(f"{prefix}status", "published")
        .eq(f"{prefix}producers.status", "approved")
        .neq(f"{prefix}producers.listing_type", "demo")
        .eq(f"{prefix}product_variants.is_active", True)
    )


def catalogue_rows(client):
    """Read all visible products in deterministic batches below the API row cap."""
    result = []
    page_size = 100
    while True:
        start = len(result)
        rows = public_products(client.table("products").select(PUBLIC_PRODUCT)).order(
            "id"
        ).range(start, start + page_size - 1).execute().data
        result.extend(rows)
        if len(rows) < page_size:
            return result

