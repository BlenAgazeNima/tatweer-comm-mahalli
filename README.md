# Mahalli محلي | Rooted in Al Dhafra

**Team MarBle** · Blen Nima (team lead) and Marilyn Igwe

[**Open the working MVP**](https://tatweer-comm-mahalli.vercel.app/home) · [**Judge’s two-minute guide**](JUDGES_GUIDE.md) · [Testing and user feedback](TESTING.md) · [Developer setup](DEVELOPMENT.md)

After Liwa Festival, a visitor may remember the taste of a chocolate date long after forgetting the stall’s name. For a local grower or family business, that can mean a missed repeat sale. Mahalli helps visitors find the maker again through a festival QR code, a saved product or a description from memory.

[**Watch the 90-second demo on Canva**](https://www.canva.com/design/DAHeKAA5F4M/ott_eI9EPhgMxxO-T3BPGQ/view) · English captions · [Download MP4](https://raw.githubusercontent.com/BlenAgazeNima/tatweer-comm-mahalli/main/demo/Mahalli.mp4) · [Subtitles](demo/Mahalli.srt)

Follow a visitor from a search to a Digital Passport save on the live site. The producer and administrator walkthroughs use labelled sample data.

## Try it without an account

Open [Explore](https://tatweer-comm-mahalli.vercel.app/explore) and search for **I remember crunchy chocolate dates from Liwa**. Open a result to find the producer and their purchase channels. For a direct example, see [Crunshly from Liwa Dates](https://tatweer-comm-mahalli.vercel.app/products/3434aea2-aecb-4f38-a9da-7aa3fceb9d1c).

| At the festival | Back home | When a product is missing |
| --- | --- | --- |
| Scan a stall sign to browse its storefront. Save a favourite in **Passport**. | Search by taste, packaging or place. Revisit notes, heritage stamps and seller links. | Send a **Wish** to a participating producer. They can suggest an available listing for the customer to review. |

### Scan a demonstration stall

| [Liwa Date House](https://tatweer-comm-mahalli.vercel.app/producers/c95f6ae0-04e7-4a13-941a-9c6c58697b26?source=festival) | [Al Dhafra Crafts](https://tatweer-comm-mahalli.vercel.app/producers/b5bd8b6a-cb63-4a90-8f86-e5e602268a56?source=festival) |
| :---: | :---: |
| <img src="festival/liwa-stall.png" width="230" alt="Bilingual Liwa Date House demonstration stall sign"> | <img src="festival/crafts-stall.png" width="230" alt="Bilingual Al Dhafra Crafts demonstration stall sign"> |
| [Printable sign](festival/liwa-stall.png) · [QR only](festival/liwa-qr.png) | [Printable sign](festival/crafts-stall.png) · [QR only](festival/crafts-qr.png) |

Team MarBle operates these two fictional shops. Both sample items are unavailable for purchase. Liwa Dates, Al Dhafra Honey and Halawah are publicly sourced listings. We have no formal partnerships with those businesses. Purchases take place on sellers’ own channels.

## Who benefits?

- **Visitors** can return to a favourite product without remembering its name, keep private notes and share memories through [Our heritage](https://tatweer-comm-mahalli.vercel.app/customer/stories).
- **Farmers, artisans and family businesses** can publish a catalogue, generate a bilingual stall sign and respond to demand after festival season.
- **Community reviewers** can assess business applications, customer memories and optional product stories. The [judge’s guide](JUDGES_GUIDE.md) shows the protected screens without requiring administrator access.

## Changes since Milestone 3

- **17 December** · [Prioritized Al Dhafra](https://github.com/BlenAgazeNima/tatweer-comm-mahalli/commit/94ea9e0) in browsing and bilingual copy. Labelled the two team-run stores and clarified the source of independent listings.
- **18 December** · [Added bilingual festival signs](https://github.com/BlenAgazeNima/tatweer-comm-mahalli/commit/2f513f9) that open a producer’s shop without registration. Signed-in customers can save an item and optionally record a festival discovery.
- Added a [judge’s walkthrough](JUDGES_GUIDE.md), [follow-up results](TESTING.md#follow-up-with-the-same-two-testers), [comparison with existing tools](NOVELTY.md) and [costed pilot plan](IMPACT.md).

## Evidence and limits

Two prospective customers found the purchase options but initially struggled to understand Passport. We added a homepage guide and changed the saving action to **Save for later in Passport**. In a follow-up, both said navigation was easier, the difference between Passport and Wishes was clear, and the QR code made reconnecting with producers easier. Independent producer adoption and repeat purchases remain unmeasured.

On 18 December 2026, **15 backend tests and 9 frontend checks passed**. The [testing report](TESTING.md) separates automated checks, live observations and participant feedback.

## How it works

The English and Arabic React interface calls FastAPI. Supabase provides authentication, PostgreSQL and file storage. Gemini ranks catalogue candidates for submitted descriptions, with keyword matching available when the service fails. Passport experiences are self-reported. A scan alone creates no journal entry.

[Frontend](frontend/src) · [API](backend/app) · [Database changes](backend/supabase) · [Setup and deployment](DEVELOPMENT.md) · [Photography credits](frontend/public/abu-dhabi/credits.txt)
