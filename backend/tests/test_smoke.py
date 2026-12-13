"""Local contract tests. All external services are replaced at their API boundary."""

import os
import unittest
from unittest.mock import patch

os.environ["SUPABASE_URL"] = "https://mahalli-test.invalid"
os.environ["SUPABASE_KEY"] = "local-test-placeholder"

from fastapi.testclient import TestClient

from app.main import app
from app.routers import search
from app.services.auth_service import get_current_user
from app.services.purchase import valid_purchase_url
from app.services.search_service import extract_budget, matching_price, standard_search


class MahalliSmokeTest(unittest.TestCase):
    def test_self_deletion_requires_matching_identity(self):
        user = {"role": "customer", "email": "demo@example.com", "id": "self"}
        app.dependency_overrides[get_current_user] = lambda: user
        self.addCleanup(app.dependency_overrides.clear)
        with patch("app.routers.auth.create_client") as client, patch("app.routers.auth.get_admin_client") as admin:
            proof = client.return_value.auth.sign_in_with_password.return_value
            delete = admin.return_value.auth.admin.delete_user
            def attempt(**extra):
                return self.client.request("DELETE", "/api/auth/me", json={"password": "test", **extra})
            self.assertEqual(attempt(id="another").status_code, 422)
            proof.user.id = "another"
            self.assertEqual(attempt().status_code, 403)
            proof.user.id = "self"
            user["role"] = "admin"
            self.assertEqual(attempt().status_code, 403)
            delete.assert_not_called()
            for role in ("customer", "producer"):
                user["role"] = role
                self.assertEqual(attempt().status_code, 200)
                delete.assert_called_once_with("self")
                delete.reset_mock()

    def setUp(self):
        self.client = TestClient(app)

    def test_health_and_route_registration(self):
        self.assertEqual(self.client.get("/health").json(), {"status": "healthy"})
        routes = self.client.get("/openapi.json").json()["paths"]
        for route in ("/api/stories/{slug}", "/api/products/{product_id}",
                      "/api/producer/images/{product_id}", "/api/producer/channels",
                      "/api/dashboard/demand", "/api/admin/applications/{application_id}/review"):
            self.assertIn(route, routes)

    def test_private_routes_require_authentication(self):
        for route in ("/api/passport", "/api/wishes", "/api/admin/applications", "/api/dashboard/overview"):
            self.assertEqual(self.client.get(route).status_code, 401, route)

    def test_cross_role_access_is_denied(self):
        app.dependency_overrides[get_current_user] = lambda: {"role": "customer", "id": "test"}
        try:
            self.assertEqual(self.client.get("/api/admin/applications").status_code, 403)
            self.assertEqual(self.client.get("/api/producer/products").status_code, 403)
        finally:
            app.dependency_overrides.clear()

    def test_story_publication(self):
        story = {"title": "Weaving", "summary": "A family craft", "content": "A tradition passed down through generations."}
        user = {"role": "customer", "id": "owner"}
        app.dependency_overrides[get_current_user] = lambda: user
        self.addCleanup(app.dependency_overrides.clear)
        self.assertEqual(self.client.post("/api/stories", json=story).status_code, 403)
        user["role"] = "producer"
        with patch("app.routers.producer_products.get_admin_client") as lookup, patch("app.routers.stories.get_admin_client") as writer:
            business = {"id": "shop", "status": "suspended", "listing_type": "demo"}
            lookup.return_value.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [business]
            self.assertEqual(self.client.post("/api/stories", json=story).status_code, 403)
            writer.assert_not_called()
            business["status"] = "pending"
            self.assertEqual(self.client.post("/api/stories", json={**story, "producer_id": "other"}).status_code, 422)
            self.assertEqual(self.client.post("/api/stories", json=story).status_code, 201)
            row = writer.return_value.table.return_value.insert.call_args.args[0]
            self.assertEqual(row["producer_id"], "shop")
            self.assertEqual(row["status"], "published")
            from io import BytesIO
            from PIL import Image
            photo = BytesIO()
            Image.new("RGB", (100, 100)).save(photo, "PNG")
            bucket = writer.return_value.storage.from_.return_value
            bucket.get_public_url.return_value = "https://example.org/cover.webp"
            result = self.client.post("/api/stories/with-cover", data=story,
                                      files={"file": ("cover.png", photo.getvalue(), "image/png")})
            self.assertEqual(result.status_code, 201, result.text)
            bucket.upload.assert_called_once()
            self.assertEqual(writer.return_value.table.return_value.insert.call_args.args[0]["cover_image_url"],
                             bucket.get_public_url.return_value)

    def test_pending_demo_draft_and_photo(self):
        from io import BytesIO
        from uuid import uuid4
        from PIL import Image

        app.dependency_overrides[get_current_user] = lambda: {"role": "producer", "id": "owner"}
        self.addCleanup(app.dependency_overrides.clear)
        product_id = str(uuid4())
        with patch("app.routers.producer_products.get_admin_client") as lookup, patch("app.routers.producer_images.get_admin_client") as images:
            table = lookup.return_value.table.return_value
            table.select.return_value.eq.return_value.execute.return_value.data = [
                {"id": "shop", "status": "pending", "listing_type": "demo"}
            ]
            table.insert.return_value.execute.return_value.data = [{"id": product_id}]
            result = self.client.post("/api/producer/products", json={
                "name": "Dates", "description": "Fresh local dates", "category_id": str(uuid4())
            })
            self.assertEqual(result.status_code, 201, result.text)
            self.assertEqual(table.insert.call_args.args[0]["status"], "draft")
            photo = BytesIO()
            Image.new("RGB", (128, 128)).save(photo, "PNG")
            store = images.return_value.storage.from_.return_value
            store.get_public_url.return_value = "https://example.org/dates.webp"
            image_table = images.return_value.table.return_value
            image_table.select.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value.data = [{"status": "draft"}]
            result = self.client.post(f"/api/producer/images/{product_id}", files={"file": ("dates.png", photo.getvalue(), "image/png")})
            self.assertEqual(result.status_code, 201, result.text)
            store.upload.assert_called_once()
            result = self.client.patch(f"/api/producer/products/{product_id}/status", json={"status": "published"})
            self.assertEqual(result.status_code, 403)

    def test_memory_moderation(self):
        from fastapi import HTTPException

        user = {"id": "one", "role": "customer"}
        app.dependency_overrides[get_current_user] = lambda: user
        self.addCleanup(app.dependency_overrides.clear)
        path = "/api/memories"
        body = {"title": "Fridays", "content": "We would spend Friday in my grandmother's kitchen."}
        with patch("app.routers.memories.get_admin_client") as client:
            table = client.return_value.table.return_value
            query = table.select.return_value.eq
            rows = query.return_value.order.return_value.execute.return_value
            rows.data = []
            rpc = client.return_value.rpc
            rpc.return_value.execute.return_value.data = True
            self.assertEqual(self.client.post(path, json=body).status_code, 422)
            body["consent"] = True
            key = self.client.post(path, json=body).json()["id"]
            other = self.client.post(path, json={**body, "credit": "Sam"}).json()["id"]
            url = path + "/" + key
            publish = {"decision": "publish"}
            self.assertEqual(self.client.patch(url, json=publish).status_code, 403)
            self.assertEqual(self.client.get(path+"/pending").status_code, 403)
            user["id"] = "two"
            self.assertEqual(self.client.get(path+"/mine").json()["memories"], [])
            user["role"] = "admin"
            self.assertEqual(self.client.patch(path+"/"+other, json={"decision":"decline"}).status_code, 200)
            query.assert_called_with("owner", "two")
            rpc.assert_called_with("review_community_memory", {"p_id": other, "p_reviewer": "two", "p_status": "declined"})
            rpc.return_value.execute.side_effect = HTTPException(503, "Unavailable")
            self.assertEqual(self.client.patch(url, json=publish).status_code, 503)
            rows.data = [{"id": key}]
            self.assertEqual(len(self.client.get(path+"/pending").json()["memories"]), 1)
            query.assert_called_with("status", "pending")
            rpc.return_value.execute.side_effect = None
            self.assertEqual(self.client.patch(url, json=publish).status_code, 200)
            rpc.assert_called_with("review_community_memory", {"p_id": key, "p_reviewer": "two", "p_status": "published"})
            rpc.return_value.execute.return_value.data = False
            rows.data = []
            self.assertEqual(self.client.patch(url, json=publish).status_code, 409)
            self.assertEqual(self.client.get(path+"/pending").json()["memories"], [])

    def test_ai_discards_unknown_duplicates_and_out_of_budget(self):
        products = [
            {"id": "within", "name": "Sample A", "price": 30},
            {"id": "above", "name": "Sample B", "price": 80},
        ]
        model_output = {"matches": [
            {"product_id": "above", "relevance_score": 100},
            {"product_id": "unknown", "relevance_score": 100},
            {"product_id": "within", "relevance_score": 90},
            {"product_id": "within", "relevance_score": 99},
        ]}
        with patch.object(search, "catalogue_rows", return_value=products), patch.object(
            search, "discover_products", return_value=model_output
        ):
            result = self.client.post("/api/search/ai", json={"query": "sample under AED 50", "consent": True})
        self.assertEqual(result.status_code, 200)
        self.assertEqual([product["id"] for product in result.json()["products"]], ["within"])

    def test_no_tracking_or_external_search_by_default(self):
        with patch.object(search, "catalogue_rows", return_value=[{"id":"item","name":"Sample","price":30}]), patch.object(search, "discover_products") as external:
            result = self.client.post("/api/search/ai", json={"query": "Sample"})
            self.assertEqual(result.json()["total"], 1)
            external.assert_not_called()
        for event in ("view", "click"):
            self.assertEqual(self.client.post("/api/analytics/" + event, json={}).status_code, 404)

    def test_gemini_fallback_and_validation(self):
        catalogue = [{"id": "item", "name": "Sample", "price": 30}]
        with patch.object(search, "catalogue_rows", return_value=catalogue), patch.object(
            search, "discover_products", side_effect=RuntimeError("offline")
        ):
            result = self.client.post("/api/search/ai", json={"query": "Sample", "consent": True})
        self.assertTrue(result.json()["fallback"])
        self.assertEqual(result.json()["total"], 1)
        self.assertEqual(self.client.post("/api/search/ai", json={"query": "  "}).status_code, 422)
        self.assertEqual(self.client.get("/api/search/standard?min_price=50&max_price=10").status_code, 422)

    def test_purchase_urls_and_price_filters(self):
        self.assertTrue(valid_purchase_url("https://example.org/store"))
        self.assertFalse(valid_purchase_url("javascript:alert(1)"))
        self.assertFalse(valid_purchase_url("https://someone@example.org/store"))
        self.assertFalse(matching_price({"price": None}, None, 50))
        self.assertFalse(matching_price({"price": 20, "is_available": False}, None, 50))
        self.assertTrue(matching_price({"product_variants": [{"price": 25, "is_active": True}]}, 20, 30))
        self.assertEqual(extract_budget("أقل من 50 درهم"), (None, 50))
        self.assertEqual(standard_search("unrelated", [{"id": "item", "name": "Sample"}]), [])


if __name__ == "__main__":
    unittest.main()

