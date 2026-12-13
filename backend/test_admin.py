from app.services.admin_service import get_admin_client


client = get_admin_client()

tables = [
    "search_events",
    "product_views",
    "channel_clicks",
    "wishes",
    "saved_products"
]

for table in tables:

    response = (
        client.table(table)
        .select("id", count="exact")
        .limit(1)
        .execute()
    )

    print(
        f"{table}: Connected successfully "
        f"({response.count} records)"
    )