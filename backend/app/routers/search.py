from typing import Literal
import logging

from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.database import supabase
from app.services.ai_service import discover_products
from app.services.catalogue import catalogue_rows
from app.services.search_service import standard_search, matching_price, extract_budget

router = APIRouter(prefix="/api/search", tags=["Search"])
logger = logging.getLogger(__name__)


class SearchRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    query: str = Field(min_length=2, max_length=500)
    search_mode: Literal["description"] | None = None
    consent: bool = Field(default=False, strict=True)


@router.post("/ai")
def ai_search(request: SearchRequest):
    query = request.query
    minimum, maximum = extract_budget(query)
    catalogue = [
        product for product in catalogue_rows(supabase)
        if product.get("is_available") is not False and matching_price(product, minimum, maximum)
    ]
    if not catalogue:
        return {"query": query, "fallback": False, "products": [], "total": 0,
                "exact_match": False, "suggest_wish": True, "search_type": "ai",
                "message": "No listed products meet the available search criteria."}

    keyword_hits = standard_search(query, catalogue)
    if not request.consent and request.search_mode != "description":
        return {"query": query, "search_type": "standard", "fallback": False,
                "products": keyword_hits, "total": len(keyword_hits),
                "exact_match": False, "suggest_wish": not keyword_hits,
                "message": "Showing keyword matches."}
    candidates = (keyword_hits + [
        product for product in catalogue if product["id"] not in {hit["id"] for hit in keyword_hits}
    ])[:80]
    lookup = {product["id"]: product for product in candidates}
    try:
        result = discover_products(query, candidates)
        matches = {}
        for candidate in result["matches"]:
            product = lookup.get(candidate["product_id"])
            if product and candidate["relevance_score"] >= 75:
                score = candidate["relevance_score"]
                matches[product["id"]] = max(score, matches.get(product["id"], 0))
        products = [lookup[key] for key in sorted(matches, key=matches.get, reverse=True)[:6]]
        exact = any(product["id"] in matches and query.casefold() in (
            (product.get("name") or "").casefold(), (product.get("name_ar") or "").casefold()
        ) for product in products)
        message = "Catalogue matches" if products else "No close matches in the current catalogue."
        fallback = False
    except Exception as exc:
        logger.warning("Gemini discovery unavailable (%s).", type(exc).__name__)
        products = keyword_hits[:6]
        exact = False
        message = "Showing keyword matches."
        fallback = True

    return {
        "query": query, "search_type": "standard" if fallback else "ai",
        "fallback": fallback, "message": message, "exact_match": exact,
        "total": len(products), "products": products, "suggest_wish": not exact,
    }


class Filters(BaseModel):
    model_config = ConfigDict(extra="forbid")
    q: str = Field(default="", max_length=500)
    category: str | None = Field(default=None, max_length=150)
    emirate: str | None = Field(default=None, max_length=50)
    min_price: float | None = Field(default=None, ge=0, le=99999999.99)
    max_price: float | None = Field(default=None, ge=0, le=99999999.99)


@router.post("/standard")
def filtered_products(filters: Filters):
    return search_products(**filters.model_dump())


@router.get("/standard")
def search_products(
    q: str = Query(default="", max_length=500),
    category: str | None = Query(default=None, max_length=150),
    emirate: str | None = Query(default=None, max_length=50),
    min_price: float | None = Query(default=None, ge=0, le=99999999.99),
    max_price: float | None = Query(default=None, ge=0, le=99999999.99),
):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="Minimum price cannot exceed maximum price.")

    catalogue = [
        product for product in catalogue_rows(supabase)
        if (not category or (product.get("categories") or {}).get("slug") == category)
        and (not emirate or (product.get("producers") or {}).get("emirate") == emirate)
        and matching_price(product, min_price, max_price)
    ]
    products = standard_search(q, sorted(catalogue, key=lambda item: item["name"].casefold()))
    return {"query": q, "search_type": "standard", "total": len(products), "products": products}

