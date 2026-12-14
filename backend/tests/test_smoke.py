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
    def test_directed_wish_access_and_match(self):
        from unittest.mock import MagicMock
        from app.services.auth_service import get_authenticated_client
        user = {"role":"customer","id":"self"}
        app.dependency_overrides[get_current_user] = lambda: user
        self.addCleanup(app.dependency_overrides.clear)
        db = MagicMock()
        app.dependency_overrides[get_authenticated_client] = lambda: db
        shop = "00000000-0000-0000-0000-000000000001"
        product = "00000000-0000-0000-0000-000000000002"
        wish = "00000000-0000-0000-0000-000000000003"
        body = {"product_name":"Dates","emirate":"Dubai"}
        path = "/api/wishes"
        self.assertEqual(self.client.post(path,json=body).status_code,422)
        self.assertEqual(self.client.get(path+"/inbox").status_code,403)
        with patch("app.routers.wishes.get_admin_client",return_value=db), patch("app.routers.wishes.reachable") as reachable:
            body["recipient_id"] = shop
            reachable.return_value.eq.return_value.execute.return_value.data = []
            self.assertEqual(self.client.post(path,json=body).status_code,422)
            reachable.return_value.eq.return_value.execute.return_value.data = [{"id":shop}]
            db.table.return_value.insert.return_value.execute.return_value.data = [body]
            self.assertEqual(self.client.post(path,json=body).status_code,201)
            user["role"] = "producer"
            table = db.table.return_value
            table.select.return_value.in_.return_value.eq.return_value.order.return_value.execute.return_value.data = []
            table.select.return_value.in_.return_value.eq.return_value.eq.return_value.order.return_value.execute.return_value.data = []
            self.assertEqual(self.client.get(path+"/inbox").status_code,200)
            reachable.return_value.eq.assert_called_with("owner_id","self")
            columns = table.select.call_args_list[-2].args[0].split(",")
            self.assertTrue({"user_id","email","city"}.isdisjoint(columns))
            table.select.return_value.in_.assert_called_with("producer_id",[shop])
            matches = table.select.return_value.eq.return_value.in_.return_value.eq.return_value.eq.return_value.execute.return_value
            matches.data = [{"producer_id":shop}]
            update = table.update.return_value.eq.return_value
            rows = update.eq.return_value.eq.return_value.execute.return_value
            rows.data = []
            endpoint = path+"/"+wish+"/suggestion"
            self.assertEqual(self.client.patch(endpoint,json={"product_id":product}).status_code,404)
            update.eq.assert_called_with("recipient_id",shop)
            rows.data = [{"id":wish}]
            self.assertEqual(self.client.patch(endpoint,json={"product_id":product}).status_code,200)

    def test_passport_private_updates(self):
        from unittest.mock import MagicMock
        from app.services.auth_service import get_authenticated_client
        db = MagicMock()
        app.dependency_overrides[get_current_user] = lambda: {"id":"self","role":"customer"}
        app.dependency_overrides[get_authenticated_client] = lambda: db
        self.addCleanup(app.dependency_overrides.clear)
        path = "/api/passport/00000000-0000-0000-0000-000000000001"
        update = db.table.return_value.update
        update.return_value.eq.return_value.eq.return_value.execute.return_value.data = [{"experience":"tried"}]
        self.assertEqual(self.client.patch(path,json={"experience":"tried"}).status_code,200)
        update.assert_called_once_with({"experience":"tried"})
        update.return_value.eq.assert_called_once_with("user_id","self")
        for invalid in [{"user_id":"other"},{"experience":"verified"},{"discovered_on":"2999-12-31"}]:
            self.assertEqual(self.client.patch(path,json=invalid).status_code,422)
        self.assertEqual(self.client.put("/api/passport/cover",json={"display_name":"  A  "}).status_code,200)
        db.table.return_value.upsert.assert_called_once_with({"user_id":"self","display_name":"A"},on_conflict="user_id")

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

    def test_producer_to_customer(self):
        """Exercise the API with in-memory PostgREST rows and both RPCs stubbed."""
        from types import SimpleNamespace
        from uuid import uuid4
        from unittest.mock import MagicMock
        owner, business, application, category = [str(uuid4()) for _ in range(4)]
        user = {"role": "customer", "id": owner, "email": "owner@example.org"}
        app.dependency_overrides[get_current_user] = lambda: user
        self.addCleanup(app.dependency_overrides.clear)
        db = MagicMock()
        rows = {"cultural_stories": [], "community_memories": [], "categories": [{"id": category}], "producers": [], "products": [],
                "producer_applications": [], "purchase_channels": []}

        def rpc(name, params):
            if name == "register_producer":
                maker = dict(id=business, business_name=params["p_business_name"], owner_id=params["p_user_id"], status="pending", listing_type="registered")
                rows["producers"].append(maker)
                rows["producer_applications"].append(dict(id=application, producer_id=business, producers=maker))
            else:
                self.assertEqual(name, "review_producer_application")
                self.assertEqual(params["p_application_id"], application)
                rows["producers"][0]["status"] = params["p_decision"]
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=business))

        def table(name):
            query = MagicMock()
            selected = rows[name].copy()
            for method in ("select", "order", "limit", "or_", "range"):
                getattr(query, method).return_value = query

            def match(field, value, negate=False):
                if field == "product_variants.is_active":
                    return query
                def read(row):
                    if field.startswith("producers."):
                        return rows["producers"][0][field.split(".")[1]]
                    return row.get(field)
                selected[:] = [row for row in selected if (read(row) == value) != negate]
                return query

            def insert(data):
                row = {"id":str(uuid4()), **data}
                rows[name].append(row)
                selected[:] = [row]
                return query

            def execute():
                if query.update.called:
                    for row in selected:
                        row.update(query.update.call_args.args[0])
                return SimpleNamespace(data=selected)

            query.insert.side_effect = insert
            query.update.return_value = query
            query.eq.side_effect = match
            query.in_.side_effect = lambda field, values: match(field, values[0])
            query.is_.side_effect = lambda field, value: match(field, None)
            query.neq.side_effect = lambda key, value: match(key, value, True)
            query.execute.side_effect = execute
            return query

        db.table.side_effect = table
        db.rpc.side_effect = rpc
        for module in ("admin", "producer_registration", "producer_products", "producer_channels"):
            self.enterContext(patch(f"app.routers.{module}.get_admin_client", return_value=db))
        self.enterContext(patch("app.routers.products.supabase", db))
        api = self.client
        details = dict(business_name="Example", contact_name="Owner",
                       description="Presentation only", city="Liwa", emirate="Abu Dhabi")
        self.assertEqual(api.post("/api/producer/register", json=details).status_code, 403)
        user["email_verified"] = True
        result = api.post("/api/producer/register", json=details)
        self.assertEqual(result.status_code, 201, result.text)
        user["role"] = "producer"
        result = api.post("/api/producer/products", json=dict(name="Nivea", category_id=category,
                                                              description="sample " * 1000))
        self.assertEqual(result.status_code, 201, result.text)
        product = result.json()["product"]["id"]
        public = "/api/products/" + product
        status = "/api/producer/products/" + product + "/status"
        for label, url in [("website", "https://www.nivea-me.com/"), ("instagram", "https://www.instagram.com/nivea/"),
                           ("noon", "https://www.noon.com/uae-en/search?q=nivea")]:
            result = api.post("/api/producer/channels", json=dict(channel_type=label, label=label, url=url,
                              product_id=product if label == "noon" else None))
            self.assertEqual(result.status_code, 201, result.text)
        self.assertEqual(api.patch(status, json={"status":"published"}).status_code, 403)
        self.assertEqual(api.get(public).status_code, 404)
        queue = "/api/admin/applications"
        self.assertEqual(api.get(queue).status_code, 403)
        user.update(role="admin", id=str(uuid4()))
        self.assertEqual(api.get(queue+"?status=pending").json()["applications"][0]["id"], application)
        self.assertEqual(len(api.get(queue).json()["applications"][0]["store_links"]), 2)
        result = api.patch(queue+"/"+application+"/review", json={"decision":"approved"})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(api.get(public).status_code, 404)
        user.update(role="producer", id=owner)
        saved_links = rows["purchase_channels"]
        rows["purchase_channels"] = []
        self.assertEqual(api.patch(status, json={"status":"published"}).status_code, 422)
        rows["purchase_channels"] = saved_links
        self.assertEqual(api.patch(status, json={"status":"published"}).status_code, 200)
        story = "/api/producer/products/" + product + "/story"
        payload = {"content":"This is a product story for admin review.", "consent":True}
        self.assertEqual(api.post(story, json=payload).status_code, 201)
        self.assertEqual(api.post(story, json=payload).status_code, 409)
        self.assertNotIn("story_slug", api.get(public).json())
        self.assertEqual(rows["community_memories"][0]["content"], payload["content"])
        for channel in saved_links[:2]:
            endpoint = "/api/producer/channels/" + channel["id"] + "/status"
            self.assertEqual(api.patch(endpoint,json={"is_active":False}).status_code,200)
        endpoint = "/api/producer/channels/" + saved_links[2]["id"] + "/status"
        self.assertEqual(api.patch(endpoint,json={"is_active":False}).status_code,409)
        for link in saved_links:
            link["is_active"] = True
        rows["cultural_stories"].append({"slug":"memory-"+rows["community_memories"][0]["id"],"status":"published"})
        self.assertIn("story_slug", api.get(public).json())
        user.update(role="customer", id=str(uuid4()))
        channels = api.get(public).json()["purchase_channels"]
        self.assertEqual({c["channel_type"] for c in channels}, {"website", "instagram", "noon"})

    @patch("app.routers.memories.get_admin_client")
    def test_memory_photo_consent_and_review(self, admin):
        from io import BytesIO
        from PIL import Image
        from app.routers.memories import attach_photos

        app.dependency_overrides[get_current_user] = lambda: {"role":"customer", "id":"owner"}
        self.addCleanup(app.dependency_overrides.clear)
        image = BytesIO()
        Image.new("RGB", (10, 10)).save(image, "PNG")
        photo = {"file": ("photo.png", image.getvalue(), "image/png")}
        data = {"title":"Liwa", "content":"A day at the market " * 400, "consent":"false"}
        endpoint = "/api/memories/with-cover"
        self.assertEqual(self.client.post(endpoint, files=photo, data=data).status_code, 422)
        admin.assert_not_called()
        data["consent"] = "on"
        result = self.client.post(endpoint, files=photo, data=data)
        self.assertEqual(result.status_code, 201, result.text)
        key = result.json()["id"]
        db = admin.return_value
        bucket = db.storage.from_.return_value
        self.assertEqual(bucket.upload.call_args.kwargs["path"], key + ".webp")
        row = {"slug":"memory-" + key}
        published = db.table.return_value.select.return_value.eq.return_value.in_.return_value.execute.return_value
        published.data = []
        attach_photos([row], published=True)
        bucket.create_signed_urls.assert_not_called()
        published.data = [{"id":key}]
        bucket.create_signed_urls.return_value = [{"path":key+".webp", "signedURL":"signed-photo"}]
        attach_photos([row], published=True)
        self.assertEqual(row["cover_image_url"], "signed-photo")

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
            self.assertEqual(self.client.post("/api/stories", json=story).status_code, 403)
            business.update(status="approved", listing_type="registered")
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
            external.side_effect = RuntimeError("offline")
            result = self.client.post("/api/search/ai", json={"query":"Sample","search_mode":"description"})
            external.assert_called_once()
            self.assertTrue(result.json()["fallback"])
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

