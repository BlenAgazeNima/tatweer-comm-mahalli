# Mahalli | Rooted in Al Dhafra

[Explore the live website](https://tatweer-comm-mahalli.vercel.app/home) · [Search by memory](https://tatweer-comm-mahalli.vercel.app/explore)

Mahalli helps visitors find local producers again after festivals in Al Dhafra. Try searching for “crunchy chocolate dates from Liwa”, open a product and follow its purchase link. A customer account lets visitors save finds to their Passport or request a missing product through Wishes.

**About the demonstration**  
Liwa Dates, Al Dhafra Honey and Halawah are publicly sourced listings. Their inclusion does not imply a partnership. Team MarBle operates Liwa Date House (Demo) and Al Dhafra Crafts (Demo) as fictional shops to demonstrate the producer dashboard and Wishes. These shops use the registered producer workflow so judges can see how requests reach an approved seller.

## Try the festival QR codes

| Demonstration shop | Printable bilingual sign | QR only |
| --- | --- | --- |
| [Liwa Date House](https://tatweer-comm-mahalli.vercel.app/producers/c95f6ae0-04e7-4a13-941a-9c6c58697b26?source=festival) | [Stall card](festival/liwa-stall.png) | [PNG](festival/liwa-qr.png) |
| [Al Dhafra Crafts](https://tatweer-comm-mahalli.vercel.app/producers/b5bd8b6a-cb63-4a90-8f86-e5e602268a56?source=festival) | [Stall card](festival/crafts-stall.png) | [PNG](festival/crafts-qr.png) |

Scan a sign or open the shop link. Choose its demo product, sign in as a customer and save it to Passport. Leave the festival box empty for a regular save. Only confirm a festival discovery if it applies. The event name is editable, the date uses UAE time and experiences are self-reported. Scanning alone records no Passport entry. The sample products cannot be purchased.

Approved producers can download their own sign under **Dashboard → Festival QR code**. Generate print copies on the public site so visitors can reach the encoded address. Print with Fit to page and keep the white border intact.

## Technology

Mahalli is an Emirati product discovery and cultural heritage application. The React frontend uses Supabase Auth for email accounts and FastAPI for application data. FastAPI reads and writes the existing Supabase database and Storage. Gemini ranks candidates drawn from the published catalogue.

## Project layout

| Directory | Contents |
| --- | --- |
| `frontend/` | React application, Vite configuration and npm lockfile |
| `backend/app/` | FastAPI routers, role checks, catalogue visibility and Gemini integration |
| `backend/tests/` | Offline smoke and authorization tests |
| `backend/supabase/` | Read-only schema audit and optional database privilege hardening |

## Run locally

Open the `tatweer-community` folder. Use Node.js 22.12 or newer and Python 3.15, which matches the original backend environment used for the compatibility check.

In the first VS Code PowerShell terminal:

```powershell
cd backend
python -m venv .venv
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Fill in `backend/.env`, then start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal opened from the project root:

```powershell
cd frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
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
- Apply `backend/supabase/20261214_passport_journal.sql` followed by `backend/supabase/20261214_directed_wishes.sql` before deploying the journal and inbox. Passport stamps represent catalogue metadata. Optional experiences are self-reported. Older saves retain their notes and use the save date until a discovery date is supplied.
- Customers address each new wish to one approved shop with an owner. Older active wishes require explicit sending. In **Customer wishes**, that shop can suggest an available published product. Only the customer marks a wish fulfilled or withdrawn. Refresh Wishes to see suggestions.
- Use `backend/supabase/verify.sql` to inventory the original project. Review `restrict_server_operations.sql` in staging to restrict browser writes to server-managed tables and browser execution of privileged RPCs. It changes grants and contains no table or data changes. Verify any other clients that share this database before applying it.
- Create or retain the `product-images` bucket with public reads, server-only writes and an appropriate upload limit of 5 MB. The API validates and re-encodes images to WebP. Public image URLs can be accessed independently of product publication status.
- Keep only owner-authorized, verified catalogue and heritage records in the public database. Rows recorded with producer listing type `demo` are excluded. Review legacy records with other listing types before publishing. The three short fictional stories are editorial examples, separate from contributor submissions.

- Create a private `memory-photos` bucket with server-only access. Memory images use the submission UUID and a WebP extension. Admin and approved story views receive signed links valid for 15 minutes. Keep the public product bucket separate.
- This repository assumes an existing schema. The audit and hardening scripts are not a complete database bootstrap.

## From application to storefront

1. A customer signs up and verifies their email. A maker enters an email at `/apply` and opens the verification link. The verified customer then completes the business profile, sets a password for a new account and submits with consent. Existing verified customers can go straight to the form. Email confirmation alone does not submit an application.
2. In `/producer`, pending applicants can prepare drafts and HTTPS purchase channels. Choose all products for a website or Instagram profile. Choose a specific draft for a direct Noon or Amazon listing. The producer supplies each link. Mahalli does not guess product matches or process checkout.
3. A trusted admin opens `/admin/login` and reviews the **business** under Applications. The queue refreshes on focus and every 30 seconds. Product drafts never appear in this queue. A demo account without a submitted application cannot be approved.
4. After approval, refresh the dashboard and open Products. Select Publish product on a saved draft. At least one active HTTPS channel must apply. A draft can be deleted into the archive and restored. The producer can now publish stories at `/producer/stories`. Archiving a product removes it from public discovery.
5. In a separate customer session open `/explore`, select the product and check Where to buy. Verify the links open the intended destinations. Customers can save finds to Passport and manage Wishes.
6. Customers share memories at `/customer/stories`. A memory and its optional photo need a separate editorial review before publication. Use only photos you have permission to publish. Keep uploads below 4 MB. Product photos have public URLs even when a listing is private.

### Bringing an existing store to Mahalli

Add store-wide links on the application or under Purchase channels. Use Products > Import a catalogue for a CSV export. Select one category per batch. The file is parsed in the browser. Preview the rows and confirm before creating drafts. Names already present in the catalogue or repeated in the file are skipped. Add photos to the drafts individually.

| CSV column | Meaning |
| --- | --- |
| name | Required product name, also accepts Title |
| description | At least 10 characters, also accepts Body (HTML) as plain text |
| price | Optional number in AED, also accepts Variant Price |
| url | Optional direct HTTPS purchase link, also accepts Product URL |

This is a one-time import. A store URL does not automatically import inventory or synchronize prices. The importer does not group variants. Use unique names for separate listings.

After publishing, open Product story (optional) to send a story to the admin's Memories and product stories queue. Approval adds the story to Our heritage and links it from the product. One submission is supported per product. Publishing and unpublishing the product is separate from editorial review.

The language button switches between English and Arabic for the tab. Author-provided Arabic fields take precedence in Arabic mode. Free text remains in its original language when no translation exists. Submitting a description automatically uses Gemini to rank published candidates and falls back to keyword matching. View and click collection is disabled.

## Verification

Run these commands from the repository root in PowerShell.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m unittest discover -s tests
Set-Location ../frontend
npm run build
```

The offline workflow test uses simulated database rows and RPCs. Use the steps above in staging to verify database permissions, email delivery and storage. Never use real credentials on a page flagged by the browser.

## Publishing Mahalli

- Use the same Supabase project for the deployed frontend and backend to retain existing accounts and records. Verify that a newly confirmed account has a matching customer row in profiles.
- Set VITE_API_URL to the public HTTPS backend address before building. Set FRONTEND_ORIGINS on the backend to the deployed frontend origin. Update the Supabase Auth Site URL and redirect allowlist for email confirmation.
- Configure the host to serve index.html on direct visits to /admin/login, /customer/stories, /producer/stories and nested story links. Existing /stories links redirect by role.
- Administrators sign in at /admin/login with an existing admin profile. There is no public admin registration.
- For new Supabase projects apply backend/community_memories.sql after creating cultural_stories. The backend service role handles private submissions and atomic review.

- For same-origin Vercel deployment use VITE_API_URL=/ and keep API rewrites ahead of the SPA fallback.
- Allow the exact production /reset-password URL in Supabase Auth. Configure custom SMTP under Authentication > Emails with a verified Brevo sender, the Mahalli display name, port 587 and a dedicated SMTP key. Keep it out of Git. The production project was configured for 30 auth emails per hour. Check provider quotas and inactivity expiry before events. Confirmation and recovery templates live in backend/supabase/templates.
