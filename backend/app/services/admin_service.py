from supabase import create_client, Client

from app.config import (
    SUPABASE_URL,
    SUPABASE_SECRET_KEY
)


def get_admin_client() -> Client:

    if not SUPABASE_SECRET_KEY:
        raise RuntimeError(
            "Missing Supabase secret key."
        )

    return create_client(
        SUPABASE_URL,
        SUPABASE_SECRET_KEY
    )