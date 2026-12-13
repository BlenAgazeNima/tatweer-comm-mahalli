# Mahalli

Mahalli is an Emirati product discovery and cultural heritage application. The React frontend uses Supabase Auth for email accounts and FastAPI for application data. FastAPI reads and writes the existing Supabase database and Storage. Gemini ranks candidates drawn from the published catalogue.

## Project layout

| Directory | Contents |
| --- | --- |
| `frontend/` | React application, Vite configuration and npm lockfile |
| `backend/app/` | FastAPI routers, role checks, catalogue visibility and Gemini integration |
| `backend/tests/` | Offline smoke and authorization tests |
| `backend/supabase/` | Read-only schema audit and optional database privilege hardening |

## Install and run in VS Code

Open the `tatweer-community` folder. Use Node.js 22.12 or newer and Python 3.15, which matches the original backend environment used for the compatibility check.

In the first VS Code PowerShell terminal:

```powershell
cd backend
python -m venv .venv
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Fill in `backend/.env`, then start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal opened from the project root:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Fill in `frontend/.env.local` before starting Vite, or restart Vite after editing it. Open <http://localhost:5173>. API health and OpenAPI are available at <http://127.0.0.1:8000/health> and <http://127.0.0.1:8000/docs>.

## Environment variables

| Location | Variable | Value |
| --- | --- | --- |
| Backend | `SUPABASE_URL` | Existing Supabase project URL |
| Backend | `SUPABASE_KEY` | Project publishable or legacy anon key |
| Backend | `SUPABASE_SECRET_KEY` | Server-only secret or legacy service-role key |
| Backend | `GEMINI_API_KEY` | Server-only Gemini key |
| Backend | `GEMINI_MODEL` | Gemini model enabled for your account with structured JSON output |
| Backend | `FRONTEND_ORIGINS` | Comma-separated exact frontend origins |
| Frontend | `VITE_API_URL` | FastAPI URL |
| Frontend | `VITE_SUPABASE_URL` | Same Supabase project URL |
| Frontend | `VITE_SUPABASE_PUBLISHABLE_KEY` | Project publishable or legacy anon key |

Keep server keys in the backend environment only. Vite exposes all `VITE_` values in the browser bundle. Set the Supabase Auth site URL and allowed redirects for the local or deployed frontend. Configure outbound confirmation email if email confirmation is enabled. Configure the deployed web host to rewrite frontend routes such as `/products/<id>` to `index.html`.

## Existing Supabase project

This project expects the original Mahalli Supabase schema. The source snapshot did not contain the schema or RPC definitions. Connecting the original database preserves IDs, data and existing relationships. A blank Supabase project requires the schema from your existing project before the application will work. `/health` checks the API process, while `/api/categories` also exercises Supabase connectivity.

- Preserve `profiles`, `producers`, `producer_applications`, `products`, `product_variants`, `categories`, `purchase_channels`, `saved_products`, `wishes`, `cultural_stories`, `story_products`, `product_views` and `channel_clicks`. The code relies on their existing foreign keys for nested reads.
- Keep the Auth signup trigger that creates a `profiles` row with role `customer`. The trigger may use the signup name. It must assign roles independently of user-editable metadata. Set up the first administrator privately in Supabase by assigning `admin` to a trusted account's profile.
- Preserve the existing `register_producer` and `review_producer_application` RPCs. Registration must create a pending producer and application atomically and grant the producer role. Review must atomically move a pending application to its final status, record reviewer and notes, and reject subsequent reviews. Confirm a unique constraint for owned registrations if one owner can hold only one business.
- Preserve `get_geographic_demand` and `get_category_demand`. Their output feeds the approved producer dashboard. Displayed groups require at least three distinct customers.
- Verify row-level security. A signed-in account can read its own profile and access only its own Passport and Wishes rows. Public API reads require approved, non-demo producers and published products. Review the corresponding direct Supabase read policies, including unpublished stories and variants. Direct table access uses Supabase grants and policies independently of FastAPI filters.
- Use `backend/supabase/verify.sql` to inventory the original project. Review `restrict_server_operations.sql` in staging to restrict browser writes to server-managed tables and browser execution of privileged RPCs. It changes grants and contains no table or data changes. Verify any other clients that share this database before applying it.
- Create or retain the `product-images` bucket with public reads, server-only writes and an appropriate upload limit of 5 MB. The API validates and re-encodes images to WebP. Public image URLs can be accessed independently of product publication status.
- Keep only owner-authorized, verified catalogue and heritage records in the public database. Rows recorded with producer listing type `demo` are excluded. Review legacy records with other listing types before publishing. The application does not seed catalogue content, reviews, statistics, partnerships or stories.

## Operating the app

1. Browse and filter the public catalogue, run AI discovery and open a product to find its purchase channels or producer profile.
2. Sign up as a customer to save products and notes, or create and manage Wishes.
3. Submit a business application through **For producers**. Review it from **Administration** using an administrator account.
4. Sign in as the approved producer to create a draft, upload an image, add a purchase channel and publish. The dashboard uses recorded events and aggregated Wishes.
5. Publish verified cultural stories in the existing Supabase content workflow. The heritage pages display published entries and related public products.

AI discovery considers up to 80 catalogue candidates per request. It uses recognised AED budget phrases and only returns IDs from the supplied, eligible catalogue. Gemini failure uses keyword search. Unstructured requirements such as taste, event memories and allergies still depend on the product information that producers supply. Configure deployment-level request limits for public AI and analytics endpoints before opening the service to broad traffic. View and click counts are engagement events, and repeated events may be counted.

See `TESTING.md` for verification and live acceptance steps.


## Publishing Mahalli

- Use the same Supabase project for the deployed frontend and backend to retain existing accounts and records. Verify that a newly confirmed account has a matching customer row in profiles.
- Set VITE_API_URL to the public HTTPS backend address before building. Set FRONTEND_ORIGINS on the backend to the deployed frontend origin. Update the Supabase Auth Site URL and redirect allowlist for email confirmation.
- Configure the host to serve index.html on direct visits to /admin/login, /customer/stories, /producer/stories and nested story links. Existing /stories links redirect by role.
- Administrators sign in at /admin/login with an existing admin profile. There is no public admin registration.
- For new Supabase projects apply backend/community_memories.sql after creating cultural_stories. The backend service role handles private submissions and atomic review.
