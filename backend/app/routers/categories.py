from fastapi import APIRouter
from app.database import supabase

router = APIRouter(
    prefix="/api/categories",
    tags=["Categories"]
)


@router.get("")
def get_categories():
    response = (
        supabase.table("categories")
        .select("*")
        .order("name")
        .execute()
    )

    return {
        "total": len(response.data),
        "categories": response.data
    }