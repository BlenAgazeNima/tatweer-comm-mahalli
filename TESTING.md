# Mahalli testing report

| Check | Result |
| --- | --- |
| Frontend production compilation | Passed using the existing project's installed Vite and React dependencies |
| Clean npm dependency install | Blocked by DNS resolution for the npm registry in this session |
| Backend compatibility | FastAPI imported and generated OpenAPI with the existing Python virtual environment |
| Offline integration tests | Six passed with FastAPI TestClient. Covered route registration, authentication, role rejection, AI candidate and budget validation, Gemini fallback, invalid input, and HTTPS purchase URL validation |
| Live Supabase smoke reads | Passed outside the network sandbox. Health, categories and products returned HTTP 200 on December 13, 2026. |
| Live Auth, row policies and admin RPCs | Pending on the existing Supabase project |
| Live Gemini and Storage | Pending on the configured services |
| Browser and device verification | Headless Chrome did not return a verifiable DOM at the three attempted viewport sizes. Visual and interactive verification remains pending. |

Re-run the frontend build with `npm run build` from `frontend`. Run backend smoke tests with `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` from `backend`. The offline fixtures remain in the test process and do not seed Supabase.

## Live acceptance checklist

Run these checks on an existing staging copy with the original schema.

1. Anonymous users can access Explore and Heritage. Known verified records appear. Draft, archived, suspended and demo records never appear in catalogue, detail or story-related results. Invalid IDs and missing stories show errors.
2. Filter the catalogue by category, emirate and price, including available variants. Search with a known product description, a missing product, an Arabic AED budget, and Gemini disabled. Confirm that the result links resolve to live products.
3. Register and confirm a customer account. Save a product, set a private note, create a Wish, change its status and delete it. Try the same record IDs from another customer account and verify access is prohibited.
4. Submit a producer application. Review it once as an administrator and check that repeated reviews cannot change the decision. Verify that a rejected applicant can see the review notes and cannot publish.
5. As an approved producer, create and edit a draft. Upload a JPEG, PNG or WebP. Reject a mislabeled or oversized file. Add an HTTPS purchase channel, publish and exercise the public detail page. Archive the listing and verify that it disappears. Test product and channel ownership with two approved producers.
6. Verify that dashboard counts reflect events and that demand groups below the threshold are hidden. Verify that public clients cannot run the admin RPCs or edit their own roles.
7. Check layouts, keyboard navigation, inline validation and focus at 390, 768 and 1440 CSS pixels. Simulate a failed API request and verify retry handling.


