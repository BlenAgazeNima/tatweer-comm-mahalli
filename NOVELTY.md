# How Mahalli helps visitors find a stall again

[Judge’s guide](JUDGES_GUIDE.md) · [Pilot plan](IMPACT.md)

A visitor who scanned a sign has a direct route back to a seller. Someone who walked away without scanning may remember only the crunch of a date, a box colour or a place. Mahalli supports both starting points in the same regional catalogue.

## What already exists

| Comparable approach | What its published material describes | How Mahalli applies the idea in Al Dhafra |
| --- | --- | --- |
| [Shopify Shopcodes](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopcode) | A product QR can open a Shopify product or checkout page. | One bilingual sign opens the producer’s entire storefront. The shop can change its catalogue while keeping the same printed sign. Sellers keep their own purchase channels. |
| [Bandwango mobile passes](https://www.bandwango.com/resources/what-is-a-mobile-pass-a-guide-for-destinations-and-local-organizations) | Destination passes can group participating businesses into trails with check-ins and offers. | A Passport entry starts with a saved product. A visitor can search private notes and filter by producer emirate or category. A stamp represents catalogue information, never proof of attendance. |
| [AlGhadeer Emirati Crafts](https://www.alghadeeruaecrafts.ae/OurProduct/clay/al-dhafra-baskets/133) | A UAE craft listing presents Al Dhafra baskets, sizes, price and the craft behind them. | A visitor can search across multiple producers by describing an item, revisit a seller, or send a request to a participating shop if a product is missing. |

These examples establish overlap. They are a focused comparison of published features, not an exhaustive market study or a claim of exclusive technology. None of these organizations is a project partner.

## What judges can compare

1. **With a scan.** Open the [Liwa demonstration stall](https://tatweer-comm-mahalli.vercel.app/producers/c95f6ae0-04e7-4a13-941a-9c6c58697b26?source=festival). A customer can keep the item, producer and a personal memory together.
2. **Without a scan.** Try [Search by memory](https://tatweer-comm-mahalli.vercel.app/explore) with “crunchy chocolate dates from Liwa”. [Search logic](backend/app/routers/search.py) checks returned IDs against published catalogue candidates. Results may vary.
3. **When an item is missing.** A customer who knows the maker can choose that participating shop in Wishes. The producer can suggest an available item. [The API](backend/app/routers/wishes.py) checks ownership and the customer decides whether the suggestion fulfils the wish.

There are limits. An unlisted product cannot appear in search, and an unknown or unregistered seller cannot receive a directed wish. The [pilot](IMPACT.md) tests whether visitors can actually reconnect and whether producers find it worth maintaining their listings.
