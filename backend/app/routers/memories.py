"""Private Supabase review queue."""
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.services.admin_service import get_admin_client
from app.services.auth_service import require_roles

router = APIRouter(prefix="/api/memories", tags=["Community memories"])


class Memory(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=3, max_length=150)
    credit: str = Field(default="", max_length=60, pattern=r"^[^\r\n]*$")
    content: str = Field(min_length=30, max_length=6000)
    consent: Literal[True]


class Review(BaseModel):
    decision: Literal["publish", "decline"]


@router.post("", status_code=201)
def submit(memory: Memory, user: dict = Depends(require_roles("customer"))):
    key = str(uuid4())
    get_admin_client().table("community_memories").insert({
        "id": key, "owner": user["id"], "title": memory.title,
        "credit": memory.credit or "Anonymous", "content": memory.content,
    }).execute()
    return {"id": key, "status": "pending"}


@router.get("/mine")
def mine(user: dict = Depends(require_roles("customer"))):
    rows = (get_admin_client().table("community_memories").select("id,title,status,created")
            .eq("owner", user["id"]).order("created", desc=True).execute())
    return {"memories": rows.data}


@router.get("/pending")
def pending(user: dict = Depends(require_roles("admin"))):
    rows = (get_admin_client().table("community_memories").select("id,title,credit,content,created")
            .eq("status", "pending").order("created").execute())
    return {"memories": rows.data}


@router.patch("/{key}")
def review(key: UUID, request: Review, user: dict = Depends(require_roles("admin"))):
    status = "published" if request.decision == "publish" else "declined"
    result = get_admin_client().rpc("review_community_memory", {
        "p_id": str(key), "p_reviewer": user["id"], "p_status": status,
    }).execute()
    if not result.data:
        raise HTTPException(409, "This submission is no longer pending.")
    return {"status": status}
