# Patterns from other marketplaces (learn, never copy)

Never copy another platform's layout, look, names, icons or copy, and never import its backend
architecture (AgroBaba is Spring Boot + React; Medusa/Mercur are references only).

| Source | Pattern worth learning | AgroBaba translation |
|---|---|---|
| **Mercur** (open-source, MIT, `mercurjs/mercur`) | Seller onboarding wizard (store → company → address → payment); vendor panel organised by job (orders, inventory, offers, payouts, reviews); admin pages for commissions, payout accounts, stores; public seller page with ratings | "Ready to get paid" checklist (ID, payout account, cooling-off, delivery profile); seller home organised by "To do / Money / Listings"; admin nav grouped by job |
| **Amazon** | "Sold by" on every listing and cart line; one order shipped in several packages, each tracked; returns/problems started from the order line | Seller handle on cards, cart groups and order parts; one card per seller part with its own stage and actions |
| **Etsy** | Shop identity and story build trust in small sellers; seller dashboard focused on orders to ship today | Seller profile area (handle, location, verified, years on AgroBaba); "To ship" first on My Sales |
| **Jumia** (Nigeria) | Built for Nigerian mobile users: prominent search, category rails, clear delivery-location choice early, pay-on-delivery familiarity | Ask delivery state early; explain delivery payment choice (online vs on delivery) in plain words; light pages |
| **Konga** (Nigeria) | Marketplace + own logistics: buyer chooses seller delivery or platform delivery | Seller delivery vs AgroBaba delivery choice at checkout, explained per seller |
| **Alibaba** | Request for Quotation: buyer posts a need, suppliers quote; bulk/tiered pricing and minimum order quantity on listings | Demand Board responses with a listing attached; price tiers and MOQ shown on product pages |
| **IndiaMART** | "Buy leads" for suppliers - browse buyer requirements by category and location | Seller-side Demand Board filtered to the seller's categories and state |
| **Baymard / Nielsen Norman research** | Show total cost early; guest-friendly, short checkout; inline field validation; filters with counts; product images that show scale | Delivery fee and coupon effect before payment; inline errors; filter chips with counts; photos with scale (crate, bag, hand) |

Agricultural specifics no generic store covers:

- Quantities and units matter more than SKUs (bags, crates, tonnes, birds, fingerlings, hectares).
- Freshness and timing: harvest dates, perishability, inspection periods per category.
- Live animals and fish need different delivery and inspection expectations.
- Trust is personal: verified seller, location, and a track record outweigh polish.
