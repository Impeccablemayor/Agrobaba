# Buyer experience

Pages: `HomePage`, `shop/ShopPage`, `shop/ProductDetailPage`, `shop/ServiceDetailPage`, `demands/*`,
`checkout/CartPage`, `checkout/CheckoutPage`, `checkout/PaymentCallbackPage`, `account/MyOrdersPage`,
`account/MyBookingsPage`, `account/DisputesPage`, `quotes/*`, `messages/*`.

## What a buyer needs at each step

| Step | The buyer is asking | Design must answer with |
|---|---|---|
| Discover | "Do they have what I need, near me, in the quantity I need?" | Category entry points by **what the item is** (`listingTypeLabel`), location, quantity units, price per unit |
| Compare | "Which seller can I trust?" | Seller handle, verified badge (only when `verified`), rating/reviews count, seller location and delivery coverage, response to quotes |
| Decide | "What will this really cost and when will it arrive?" | Unit price, price tiers, min/max order quantity, delivery options and who pays delivery, coupon effect - before checkout, not after |
| Pay | "Is my money safe?" | Accurate protection wording (see `money-and-copy.md`), Flutterwave as the payment provider, what happens after paying |
| Track | "Where is each part of my order?" | One card per seller part with its own stage, sender, delivery code, timeline and the actions allowed at that stage |
| Problem | "Something is wrong - what can I do?" | "Report a problem" / dispute per seller part, cancel a part until it is sent, clear deadlines (inspection, 48 h seller reply) |

## Discovery, search and filters

- Lead with categories that match Nigerian agricultural vocabulary (catfish fingerlings, day-old chicks,
  NPK, cassava stems, tractor hire). Search must forgive spelling and local names (`SearchSuggest`).
- Filters that matter here: category section/group, location (state), price range, unit, verified sellers,
  in stock. Keep filters reachable on mobile (bottom sheet), show the active filters as removable chips and
  the result count. Filters, search, category and URL must agree (`marketplaceFilters.ts`).
- Product cards: image, name, category label, price **per unit**, location, seller handle + verified mark.
  Don't put an "Add to cart" button on service cards.
- Empty results: suggest posting a demand on the Demand Board - this is AgroBaba's answer to "nobody sells
  this yet".

## Product detail

- Above the fold on 360 px: image gallery (swipe), name, price per unit, tiers if any, quantity stepper that
  respects min/max/increment, primary action.
- Primary action depends on the listing: Add to cart (product) / Request a quote (negotiable or bulk) /
  Book this service (service). A seller viewing their own listing sees "Edit listing", never a buy action.
- Seller block: handle, verified state, location, delivery coverage, link to message the seller (contact
  filter applies).
- Trust content: what happens after payment, inspection period, problems process. No claims beyond
  `money-and-copy.md`.

## Cart (multi-seller)

- Group by seller with "Sold by {handle}" and a subtotal per seller (already implemented when >1 seller).
- Show per-group issues inline (out of stock, listing changed, own listing) with a one-tap fix.
- Explain early that each seller ships separately and may deliver at different times.

## Checkout

- Order: delivery location (state/city) → delivery per seller (seller delivers / AgroBaba delivers;
  delivery fee online or on delivery) → coupon → summary → pay.
- When a seller doesn't cover the buyer's state, say so next to that seller's items with the alternative
  (AgroBaba delivery), not as a generic error after submit.
- Summary lists each seller's items, delivery and totals, then the grand total and the coupon saving.
- After redirect back from Flutterwave, show "Confirming your payment…" until the server verifies; never
  say "Paid" from the redirect alone.

## Orders and tracking

- My Orders: one entry per checkout; inside, one card per seller part (`VendorOrdersList`) with stage,
  timeline, dispatch details, delivery code, and stage-appropriate actions: Confirm receipt, Everything is
  fine, Report a problem, Cancel this part (until sent), Open dispute.
- Show deadlines as plain dates ("Inspection ends Fri 22 Nov, 3:00 pm"), not only countdowns.

## Services (bookings)

- Booking form collects requirements, location, preferred date, quantity/unit, extras.
- Booking status uses its own vocabulary (requested, quote sent, accepted, in progress, completed). No
  cart, no payment protection, no inspection - don't borrow product order UI.

## Demand Board (buyer side)

- Post a demand: pick a specific subcategory, quantity with unit, budget, location, deadline. Explain that
  sellers will respond with listings and that contact details can't be shared in messages.
- Viewing responses: compare by price, quantity, seller trust, location; accepting one creates an order and
  takes the buyer to payment.
