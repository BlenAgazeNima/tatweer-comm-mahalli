# Mahalli | Testing and user feedback

[Judge’s guide](JUDGES_GUIDE.md) · [Live MVP](https://tatweer-comm-mahalli.vercel.app/home) · [Development setup](DEVELOPMENT.md)

**18 December 2026 · Application revision [2f513f9](https://github.com/BlenAgazeNima/tatweer-comm-mahalli/commit/2f513f9)**

## What people told us

Team MarBle asked two prospective customers about finding products, buying, navigation and returning after a festival. These are paraphrased responses from the initial sessions. An unanswered question is marked explicitly.

| Question | Participant 1 | Participant 2 |
| --- | --- | --- |
| Could you find a product without knowing its name? | Yes, by describing it. | No response recorded. |
| Did Passport make sense? | Initially unclear. Once understood, it was useful for saving items. | Its purpose was unclear. Suggested icons or a short explanation. |
| Could you find where to buy? | Yes. | Yes. |
| Would you return after a festival? | Yes, to search with a description after forgetting the name. | Yes, including for something unavailable at the event. |
| What was confusing? | Passport and Wishes on the first visit. | Where to go after the homepage. |
| What would you improve? | Liked the design and experience. No other suggestions. | Explain unfamiliar terms and guide first-time visitors. |
| Have you struggled to rediscover a local product? | No response recorded. | Yes. Similar products made the correct one hard to identify. |

### How the design changed

| Observation | Product decision | Where to check |
| --- | --- | --- |
| A visitor was unsure where to go next. | Added icons, short descriptions and links for Explore, Passport and Wishes. | [Homepage](https://tatweer-comm-mahalli.vercel.app/home), below the introduction |
| Both initially struggled with Passport. | Changed the action to **Save for later in Passport** and explained the private journal. | [Product page](https://tatweer-comm-mahalli.vercel.app/products/3434aea2-aecb-4f38-a9da-7aa3fceb9d1c) as a customer, or [sample Passport](docs/passport.png) |
| A participant valued searching from memory. | Made description search the initial mode with automatic matching and a processing notice. | [Explore](https://tatweer-comm-mahalli.vercel.app/explore) |
| A participant wanted to find unavailable items. | Explained Wishes as requests and added a named recipient and producer suggestions. | [Wishes](https://tatweer-comm-mahalli.vercel.app/wishes) as a customer |

### Follow-up with the same two testers

After the changes, Team MarBle asked the original participants three questions. Both answered yes to each question.

| Follow-up question | Responses |
| --- | --- |
| Is the homepage easier to navigate now? | 2 yes |
| Is the difference between Passport and Wishes clear? | 2 yes |
| Does the festival QR code make it easier to reconnect with producers? | 2 yes |

Initially, both participants were unsure what Passport meant. In the follow-up, both said they could distinguish saving a product from requesting one. The QR question asked about perceived usefulness. The team separately checked scanning below.

These are self-reported responses from two returning testers who were already familiar with Mahalli. We did not time tasks, observe repeat sales or interview independent producers.

## Automated checks

| Scope | Result | Coverage |
| --- | --- | --- |
| [FastAPI tests](backend/tests/test_smoke.py) | 15 passed | Role checks, simulated producer approval and publishing, search ranking and fallback, budget and link validation, moderation, Passport updates, directed wishes and account deletion |
| [Frontend tests](frontend/tests) | 9 passed | CSV import, timeline sorting, date fallback, stamps, filters, bilingual Passport rendering, producer screens and decoding each shop’s QR and full sign |
| Production build | Passed | Vite built the application. The main JavaScript bundle exceeded Vite’s 500 kB warning threshold. |

The backend suite substitutes external services. Its simulated offline Gemini errors exercise keyword fallback. The QR tests decode rendered images at 510 pixels wide and check the destination.

### Reproduce locally

After [environment setup](DEVELOPMENT.md), run from the repository root in PowerShell. The recorded run used Python 3.15.2 and Node.js 26.13.1. Serial frontend tests avoid a Windows Vite cache collision seen during parallel runs.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
Set-Location ../frontend
node --test --test-concurrency=1 tests/*.test.js
$env:VITE_API_URL='/'
npm.cmd run build
```

## Live checks on 18 December

| Check | Observed result |
| --- | --- |
| Guest access | Root, Home, Explore, customer stories and both festival storefront URLs returned HTTP 200. These are HTTP route checks. |
| API and catalogue | Health returned 200. The product API returned 23 published records, including two non-purchasable demonstration items. |
| Description search | “I remember crunchy chocolate dates from Liwa” returned Thins Liwa and Energy Bar with fallback disabled. Results can vary. |
| QR destinations | The two shop APIs returned Liwa Date Gift Box (Demo) and Woven Palm Basket (Demo), both unavailable for purchase. |
| Private endpoints | Signed-out requests for Passport, the producer overview, the Wishes inbox and admin applications each returned HTTP 401. |
| Heritage | The community stories API returned zero published submissions. The three editorial short stories are [fictional examples](frontend/src/ShortStories.jsx). |

**Authenticated integration check.** A temporary customer used local FastAPI against Supabase to save an item from each demo shop. A journal update recorded a festival name and discovery date for one. The other remained a normal save. Reading the entries confirmed the distinction. Duplicate saves returned 409. Test entries and the temporary account were removed.

**Interface checks.** Local Chrome rendered the [Passport](docs/passport.png), [producer dashboard](docs/producer.png) and [admin review queue](docs/admin.png) with sample records. None showed horizontal page overflow at 390, 768 or 1320 CSS pixels in English. The producer screenshot uses the public shop URL. These captures illustrate the interfaces without exposing personal information.

## Manual checks by Team MarBle

The team confirmed that scanning a festival QR code worked and that Chrome no longer displayed the previously reported warning during its latest check. These observations apply to the setup tested.

## What the tests establish

- **Festival use.** The team confirmed a successful scan. Testing did not cover both printed signs under festival lighting or establish consistent keyboard navigation, Arabic layout and email confirmation across devices.
- **Producer responses.** Automated tests covered suggestions using simulated stock. Both demo products are unavailable for purchase, so the team has yet to validate a live response from an independent producer with available stock.
- **Longer-term impact.** The [proposed pilot](IMPACT.md) would measure whether visitors can find a shop again without help, how often sellers respond to wishes and how many post-event orders sellers can confirm.


