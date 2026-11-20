# Business rules (as implemented, 20 Nov 2026)

Verified against the backend (`Agro-baba-backend`, Spring Boot) and this frontend. If something here
disagrees with the code, the code wins - fix this file.

## Roles

- One role per account today: `buyer`, `farmer`, `agro-dealer`, `service-provider`, plus `admin`
  (admins also have an admin role: SUPER, FINANCE, SUPPORT, VERIFICATION).
- **Multi-role accounts are a product goal, not built.** Don't design screens that assume a user holds
  several roles; do keep layouts able to grow a role switcher later (e.g. don't hard-wire one dashboard).
- The role decides what a seller can list (`Roles.allowedProductType`):
  farmer → `produce` flow, agro-dealer → `product` flow, service-provider → `service` flow.
- Buyers cannot list and cannot respond to demands.
- Admins appear publicly as "Agrobaba Official".
- Public identity is a generated **handle** (`publicHandle`), not the real name.

## Listings

- `product.type` is the listing **flow** (produce / product / service), **not a category**. Show and filter
  by `categoryCode` via `src/lib/listingLabels.ts`. Never label everything "Fresh Produce".
- Category codes are hierarchical (`livestock.fish.catfish`). Sections: Fresh Produce, Processed &
  Value-Added, Livestock (Poultry and Fish & Aquaculture get their own labels), Farm Inputs, Equipment &
  Machinery, Agro Service, Land & Facilities, Waste & By-products, Other. Sellers may add a custom
  category when nothing fits.
- Listings support several images (gallery), price tiers (bulk prices), min/max/increment order
  quantity, units, location, tags, "negotiable".
- Deleting a listing **archives** it. Sellers manage their own listings only (server-checked).
- Services publish through `/api/services` with requirements, extras, pricing unit and engagement method.

## Buying products

- Cart is per user and server-validated (price, stock, listing status). Sellers **cannot add their own
  listing** to the cart, buy it at checkout or request a quote on it (checked in three places).
- Cart groups lines by seller ("Sold by …") when more than one seller is present.
- Checkout: buyer chooses delivery state (coverage is enforced per seller - a seller may deliver only in
  their own state, selected states, nationwide, or not at all), who delivers (`SELLER_MANAGED` or
  `AGROBABA_MANAGED`) and whether the seller's delivery fee is paid **online** or **on delivery**.
  AgroBaba delivery has no price at checkout.
- Coupons: influencer codes (AgroBaba-funded, 1% off the sale, never delivery, once per buyer) and
  seller-funded codes (that seller's items only). One coupon per order.
- Payment: Flutterwave. Payment is only "paid" when the server verifies it with the provider - never on
  redirect alone. Unpaid orders can be cancelled by the buyer.
- Quotes: buyer requests a quote on a listing → seller sends an offer → buyer accepts → buyer checks out at
  the quoted price/terms (quoted delivery is tied to the quote's state).

## One checkout, many sellers

- `orders` = the parent checkout (one payment). `vendor_orders` = one per seller (number
  `{invoice}-{n}`), with its own status, amounts, fulfilment stage and payout.
- The parent order's status is the least advanced of its live seller parts.
- Each seller sees only their own lines, totals and vendor order.

## Fulfilment stages (per seller part)

`UNPAID → AWAITING_DISPATCH → IN_TRANSIT → AWAITING_RECEIPT → INSPECTION → COMPLETED`, plus `ON_HOLD`
and `CANCELLED` (`src/lib/fulfilmentRules.ts`).

- Dispatch requires carrier name + phone or a tracking reference.
- A seller's delivery photo/receipt is only a **claim**. Receipt is confirmed by the buyer, buyer
  collection, a delivery code, an admin - or automatically 72 h after the seller's delivery claim
  (buyer reminded at 24 h and 48 h).
- Inspection starts at receipt (never at dispatch), per category, default 72 h. Buyer can end it early
  ("Everything is fine") or "Report a problem" (puts that seller's payout on hold).
- Timeline events per part are shown to buyer, seller and admin (buyer's complaint text only to admins).

## Problems, cancellations, refunds

- Buyer may **cancel one seller's paid part until it is sent** → full automatic refund of that part.
- Seller may report a **shortfall** before sending (reason: out of stock / spoilt / harvest smaller /
  other) → buyer refunded automatically for missing units; buyer sees the reason.
- Disputes are per seller part: opened after sending and before completion, evidence (≤ 4 photos/PDFs
  per message), seller has **48 h** to reply, then AgroBaba decides (full/partial refund, release to
  seller, seller refunded directly, other).
- **AgroBaba refunds only while it still holds that seller's money.** After the seller is paid out there
  is no platform refund; admin may record "seller refunded the buyer directly".

## Seller money

- Earnings are derived from **verified payments only**.
- States a seller sees (`MySalesPage`): Pending payment (not earnings yet) → Held (until received and
  inspected) → Available for payout → Payout on its way → Paid out; also Failed payouts, Refund
  deductions, Owed back to AgroBaba.
- Commission: 3% of the sale, never on delivery. Quote "additional fees" are the seller's and carry 3%.
- To be paid a seller needs: approved ID verification, a payout bank account confirmed by Flutterwave in
  their (or their business's) name, and the 72 h cooling-off after adding/changing an account.
- Payouts: one transfer per seller part, a daily batch an admin approves; automated transfers are **off**
  in production until legal/provider approvals. Bank numbers are always masked (`******6789`).

## Privacy

- **Payment-gated buyer information**: a seller sees the buyer's name/address only after the payment is
  verified (and not flagged, and their part not cancelled); phone/address on a shipment only if they
  deliver it. Before that, sellers know an order exists (number, items, amount) but not who.
- Chat, demand responses, quotes, bookings and disputes run through a **contact-info filter** that blocks
  phone numbers, emails, links and "let's move off-platform" phrases. Design forms so the user learns
  this before typing, not only from an error.

## Demand Board (built)

- Any signed-in user can post a demand (a specific leaf subcategory is required, plus quantity, budget,
  location, deadline); it is public.
  Statuses: open, matched, closed.
- Only sellers (farmer/dealer/provider) can respond, and only by attaching **one of their own listings**
  plus a message; never to their own demand.
- The buyer accepts one response → an **order** is created → normal payment and fulfilment.

## Services (built, but different)

- Booking statuses: requested → accepted / declined, or quote_sent → accepted / quote_rejected, then
  in_progress → completed; cancelled.
- **No in-app payment exists for bookings today.** Payment protection, held earnings, inspection,
  disputes and refunds above apply to product orders, not to bookings. Don't show them on service screens.

## Not built (do not design as if it exists)

- **Seller Supply Board** (sellers posting available supply for buyers to browse). Proposal only.
- Multi-role accounts and role applications.
- In-app payment for service bookings.
- Wishlist / saved items, seller storefront pages with followers, product comparison, buyer-to-seller
  ratings beyond the existing reviews - check the code before assuming any of these.
- Real Flutterwave payouts in production (built, switched off pending approvals).
