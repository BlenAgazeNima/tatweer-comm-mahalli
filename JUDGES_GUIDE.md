# Mahalli | Judge’s guide

**Team MarBle · Blen Nima and Marilyn Igwe · Al Dhafra**

A visitor remembers the crunch of a chocolate date from Liwa. The wrapper is gone, and so is the name of the stall. Can they find the seller again?

[**Watch the 90-second demo on Canva**](https://www.canva.com/design/DAHeKAA5F4M/ott_eI9EPhgMxxO-T3BPGQ/view) · English captions · [Download MP4](https://raw.githubusercontent.com/BlenAgazeNima/tatweer-comm-mahalli/main/demo/Mahalli.mp4) · [Subtitles](demo/Mahalli.srt)

Follow a visitor from a search to a Digital Passport save on the live site. The producer and administrator walkthroughs use labelled sample data.

| Judging criterion | Evidence |
| --- | --- |
| Working MVP · 30 | [Try the live search](https://tatweer-comm-mahalli.vercel.app/explore), scan the signs below and inspect [test results](TESTING.md#automated-checks). |
| Problem and fit · 20 | [Visitors, producers and the Al Dhafra use case](README.md#who-benefits) |
| Evidence from real users · 20 | [Initial interviews](TESTING.md#what-people-told-us), [design changes](TESTING.md#how-the-design-changed) and [follow-up](TESTING.md#follow-up-with-the-same-two-testers) |
| Novelty · 15 | [Comparison with QR commerce, destination passes and Emirati craft retail](NOVELTY.md) |
| Feasibility and impact · 15 | [Pilot responsibilities, budget and measures](IMPACT.md) |

## Try it in two minutes

**No sign-in, app installation or payment is required for this walkthrough.** [Open Explore](https://tatweer-comm-mahalli.vercel.app/explore) directly, or start at [Mahalli](https://tatweer-comm-mahalli.vercel.app/) and choose **Continue as a guest**.

1. **Search from memory.** Choose **Search by memory** if needed. Enter `I remember crunchy chocolate dates from Liwa` and select **Find matches**. Look for the producer’s name beneath each result. Search ranks published products and results can vary. Gemini processes submitted descriptions, so leave out personal information.
2. **Find a way to buy.** Open [Crunshly from Liwa Dates](https://tatweer-comm-mahalli.vercel.app/products/3434aea2-aecb-4f38-a9da-7aa3fceb9d1c). Look under **Where to buy** for the seller link. The business handles checkout. No purchase is needed.
3. **Try the festival route.** Scan either code below with a phone, or tap the shop name on the same device. Open the sample product. A guest can see the shop and product before deciding whether to sign in to save it.
4. **Explore the cultural side.** Open [Our heritage](https://tatweer-comm-mahalli.vercel.app/customer/stories) and expand **The last footprints**, a fictional short story set in Liwa. Use **العربية** to try the right-to-left interface. Contributor text stays in its original language where no translation exists.

| [Liwa Date House (Demo)](https://tatweer-comm-mahalli.vercel.app/producers/c95f6ae0-04e7-4a13-941a-9c6c58697b26?source=festival) | [Al Dhafra Crafts (Demo)](https://tatweer-comm-mahalli.vercel.app/producers/b5bd8b6a-cb63-4a90-8f86-e5e602268a56?source=festival) |
| :---: | :---: |
| <img src="festival/liwa-qr.png" alt="Scan to open Liwa Date House" width="185"> | <img src="festival/crafts-qr.png" alt="Scan to open Al Dhafra Crafts" width="185"> |
| Liwa Date Gift Box · [Bilingual sign](festival/liwa-stall.png) | Woven Palm Basket · [Bilingual sign](festival/crafts-stall.png) |

Team MarBle runs both fictional shops. Their sample products are unavailable for purchase. Liwa Dates, Al Dhafra Honey and Halawah are separate, publicly sourced listings. Their inclusion does not imply a partnership or endorsement.

## What happens after the festival?

### A customer saves a find

An existing customer can select **Sign in to save** from a festival product, return to it and choose **Save for later in Passport**. Leave the festival checkbox empty for a normal save. Scanning alone never creates a discovery. Customers can record their own festival, date, location or memory, or edit an entry later.

In [Passport](https://tatweer-comm-mahalli.vercel.app/passport), select a stamp to filter the timeline. Stamps describe the maker’s emirate and the product category. Visits, tastings and purchases are self-reported. A saved product keeps the link to the maker.

**Screenshot evidence** · The three screens below use the application’s actual React components with local sample data. The producer preview uses the public QR destination. The screens illustrate separate stages of the workflow. No private accounts or actual customer activity are shown.

<img src="docs/passport.png" width="680" alt="Sample Passport showing a saved date box, stamps and the discovery timeline">

### A producer brings a stall online

1. The producer verifies an email address, completes a business profile and submits it for review. Pending applicants can prepare drafts.
2. An administrator reviews the business. After approval, the producer can publish products with an active purchase link, import CSV drafts and add photos.
3. Under **Festival QR code**, the producer can download a QR image or a bilingual sign. Both link to the storefront, so the producer can update products without reprinting the sign.
4. If a visitor cannot find an item, they can send a **Wish** to a specific participating shop. Its **Customer wishes** inbox lets the producer suggest an available published item. The customer reviews it and decides whether to mark the wish fulfilled.

The two demo items cannot be suggested because they are unavailable. The [automated workflow checks](backend/tests/test_smoke.py) exercise recommendations with simulated available stock. No live producer reply is promised.

<img src="docs/producer.png" width="680" alt="Sample approved producer dashboard with a bilingual QR sign and download controls">

### An administrator reviews applications and memories

The administrator can approve or reject a business application and record review notes. Customers can submit memories with permission and an optional photo. Administrators review those submissions and optional product stories separately. The sample below shows a pending application before approval.

<img src="docs/admin.png" width="680" alt="Sample administrator screen showing a pending application and decision controls">

## What we learned

Both testers found the purchase links but initially needed more clarity about Passport. We added a homepage guide and changed the product action to **Save for later in Passport**. When asked again, both said navigation was easier, Passport and Wishes were distinct, and festival QR codes helped them reconnect with producers. [Read the exact follow-up questions](TESTING.md#follow-up-with-the-same-two-testers).

A regional pilot would measure how many visitors return after 30 days, how often producers respond to wishes and how many repeat sales participating businesses can confirm. The current evidence demonstrates working features and early customer interest. Sales impact and producer adoption remain unmeasured.

[Back to the project](README.md) · [Photography credits](https://tatweer-comm-mahalli.vercel.app/abu-dhabi/credits.txt)
