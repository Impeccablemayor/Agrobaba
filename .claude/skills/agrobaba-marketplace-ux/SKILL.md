---
name: agrobaba-marketplace-ux
description: AgroBaba's multi-vendor agricultural marketplace rules for any UI/UX work in this repo - buyer discovery, product/service listings, multi-seller cart and checkout, vendor orders and fulfilment, seller dashboards and earnings, the Demand Board, admin screens, and money/payment wording. Use whenever a page, component, flow or piece of copy in the AgroBaba frontend is designed, redesigned, audited or reviewed, together with the general design skills (impeccable, brand-identity).
---

# AgroBaba Marketplace UX

AgroBaba is a multi-vendor marketplace for Nigerian agriculture: farmers, agro-dealers and agricultural
service providers sell; buyers buy; AgroBaba admins run the platform and the money. Most users are on
mid-range Android phones, often on slow or expensive data.

This skill holds the **marketplace knowledge** general design skills lack: how the platform actually works,
which rules every screen must respect, and which words are safe for money. It does not choose colours,
fonts or layouts on its own.

## How this skill fits with the others

| Need | Use |
|---|---|
| Visual direction, critique, audit, polish | `impeccable` (on demand; its hooks are deliberately not installed) |
| Brand directions, palettes, type, logo | `brand-identity` (keep the existing logo unless the founder approves a change) |
| Quick lookup of UX rules / font pairings | `ui-ux-pro-max` (reference only - never let its generic palettes override AgroBaba's identity) |
| React code quality | `vercel-react-best-practices`, `vercel-composition-patterns` (ignore Next.js / server-component rules: this is a Vite SPA) |
| **What the marketplace does and must say** | **this skill** - it wins on any conflict about business rules, roles, privacy or money wording |

## Non-negotiables (check every change against these)

1. **The code is the source of truth.** Before designing a screen, read the page, its hooks in
   `src/hooks/` and its client in `src/lib/`. Never design for a feature that does not exist; list
   proposed new features separately as proposals. See `references/business-rules.md` § "Not built".
2. **UI never enforces security.** Hiding a button is a courtesy; the backend enforces ownership,
   roles, prices, stock and privacy. A redesign must never remove a confirmation, warning or check, and
   must never start sending a value (price, role, seller id) the server previously computed.
3. **Products and services are different journeys.** Products go cart → checkout → order. Services
   are *booked* (request → quote → accepted → in progress → completed) and never enter the cart.
4. **One checkout, several sellers.** Each seller's part (vendor order) has its own status, actions,
   delivery and money. Never show one seller's lines, totals or buyer details to another seller.
5. **Buyer details are payment-gated.** Sellers see a buyer's name, phone or address only after the
   payment is verified by the provider. Design seller screens so the "locked" state is normal and clear.
6. **Money words are precise.** Use the glossary in `references/money-and-copy.md`. Never call it
   "regulated escrow", never promise protection the platform does not give (services, money already paid
   out), never write "mock".
7. **Mobile first, accessible always.** Design at 360 px first; WCAG 2.2 AA; touch targets ≥ 44 px;
   every state (loading, empty, error, success, locked, on hold) designed. See
   `references/mobile-and-accessibility.md`.
8. **Change only what the task covers.** Keep routes, query keys, API calls and props stable during
   visual work. Don't touch backend, payment or financial logic from a UI task.

## Workflow for UI work

1. Identify the role(s) and journey affected (buyer / seller / admin; product / service / demand).
2. Load the matching reference:
   - buyer pages → `references/buyer-experience.md`
   - seller pages → `references/seller-experience.md`
   - admin pages → `references/admin-experience.md`
   - anything showing money, payment, delivery or protection → `references/money-and-copy.md`
   - any rule question → `references/business-rules.md`
   - learning from other marketplaces → `references/marketplace-patterns.md`
3. Design with `impeccable` / `brand-identity`, applying the rules above.
4. Verify with `references/verification.md` (Playwright at 360/768/1280, axe-core, the test accounts,
   the role-switch checks) before calling the work done.

## Reference files

- `references/business-rules.md` - roles, listing flows, categories, orders, fulfilment, disputes, refunds,
  payouts, Demand Board, quotes, services, privacy, and what is **not built**.
- `references/buyer-experience.md` - discovery, search and filters, product/service pages, seller trust,
  multi-seller cart, checkout, order tracking, problems after delivery.
- `references/seller-experience.md` - onboarding, verification and payout account, listing creation,
  sales and vendor-order fulfilment, earnings, Demand Board responses, quotes, bookings.
- `references/admin-experience.md` - admin roles, permission-aware navigation, dense data screens,
  finance and approvals.
- `references/money-and-copy.md` - the money glossary, allowed/forbidden phrases, tone.
- `references/mobile-and-accessibility.md` - Nigerian mobile context, performance budget, a11y checklist.
- `references/marketplace-patterns.md` - patterns learned from Mercur, Amazon, Etsy, Jumia, Konga,
  Alibaba and IndiaMART, and how they translate to AgroBaba (learn, never copy).
- `references/verification.md` - how to check UI work in the real app.

Keep these files true: when a business rule changes in the code, update the matching reference in the
same change.
