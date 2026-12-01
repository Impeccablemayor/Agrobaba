# AgroBaba design system — "Leaf & Loam"

The visual standard for every AgroBaba screen. Source of truth: the homepage on
`feature/ui-ux-amber-experiment`, generalised in redesign Batch 1 (Nov 2026).
Business rules and money wording live in `.claude/skills/agrobaba-marketplace-ux/` and win on any conflict.

## Files

| File | Holds |
|---|---|
| `src/styles/tokens.css` | Every colour, type, radius, shadow and interaction token (with measured contrast) |
| `src/styles/base.css` | Buttons, form fields, tables, breadcrumb |
| `src/styles/design-system.css` | App shell (header, category bar, tab bar, footer), cards, status chips, tabs, banners, states, menus, dialogs, search suggestions, pagination, admin shell, page header |
| `src/styles/pages/discovery.css` | Shop, product and service pages (`.shop-*`, `.pd-*`, `.svc-*`, `.lg-*`, `.seller-card*`) — Batch 2 |
| `src/styles/pages/checkout.css` | Cart, checkout and payment confirmation (`.co-*`) — Batch 3 |
| `src/styles/pages/workspace.css` | Account and seller workspace: menu, frame, figures, notices, dialogs, record lists (`.acct-*`, `.ds-*`) — Batch 4 |
| `src/styles/pages/auth-screens.css` | Sign in, sign up, recovery, verification, admin sign-in (`.au-*`) — Batch 6 |
| `src/styles/pages/home-leaf-loam.css` | Homepage only (`.hp-*`) |
| `src/components/ui/` | `EmptyState`, `ErrorState`, `Skeleton` (+ `CardGridSkeleton`, `RowsSkeleton`), `StatusBadge`, `Pagination`, `PageHeader` |
| `src/components/ui/` (Batch 4) | `Dialog` (accessible pop-up), `StatGrid`, `Notice`, `FilterTabs` |
| `src/components/account/` | `AccountLayout` (frame + breadcrumb + header), `AccountNav` (menu grouped Selling / Buying / Demand Board / Account) |
| `src/lib/statusLabels.ts` | Display words and colours for order, payment, booking and shipment statuses |
| `src/components/ListingGallery.tsx`, `ListingSellerCard.tsx` | Listing photos (swipe + thumbnails) and the "Sold by / Provided by" block |

Legacy page CSS still loads before the design-system layer; each redesign batch folds its pages into
these patterns and deletes the old rules.

## Colour

| Role | Token | Value | Rule |
|---|---|---|---|
| Brand / primary action | `--primary` | `#1B6B3A` | Buttons, links, current selection. 6.54:1 |
| Hover, deep surfaces | `--primary-dark` | `#144D2A` | White text 9.88:1 |
| Tint | `--primary-light` | `#E8F5EE` | Chips, selected rows. Never muted text on it |
| Secondary brand | `--accent` | `#F4A11D` | Fills only, always dark text (8.26:1). Never amber text on white |
| Amber tiles/chips | `--accent-soft` | `#FFDFA3` | Dark text 13.5:1 |
| Amber as text | `--accent-ink` | `#7A4C04` | On amber tints |
| Warm white | `--warm-white` | `#FFF8EE` | Empty states, placeholders, warm sections |
| Depth | `--earth-brown` | `#5A381E` | Footer, info notes |
| Text | `--text` / `--text-secondary` / `--muted` | `#1A1A1A` / `#374151` / `#6B7280` | 17.4 / 10.3 / 4.83:1 |
| Field outline | `--border-field` | `#868B93` | 3.43:1 (form fields must be visible) |
| Status | `--success` `--warning` `--danger` | `#15803D` `#B45309` `#DC2626` | Warning is NOT the brand amber |

Proportions: the homepage (a persuasion page) is boldly green with amber actions. Task screens
(account, seller, admin, forms) are restrained: white/near-white content, green for actions and
selection, amber for medium/small actions and highlights, brown for depth.

## Clickable roles

| Role | Class | Look |
|---|---|---|
| Main action on light surfaces | `.btn-primary` | Green, white text |
| Main action on green surfaces | white button | White, green text |
| Medium/small actions, highlights | `.btn-secondary`, `.card-add-btn`, chips | Amber, dark text |
| Secondary action | `.btn-outline` | Green outline |
| Quiet amber action | `.btn-outline-accent` | Amber outline, amber-ink text |
| Destructive | `.btn-danger` | Red, white text |
| Text action | `.btn-link` | Underlined green |

Sizes: 44px tall by default, `.btn-sm` 40px for dense toolbars. Header icons 40px (36px at ≤360px).

## Type

Noto Sans (OFL) everywhere: naira sign, tabular figures, Yoruba/Hausa/Igbo letters. Base 16px.
Fixed product scale: 12 / 13 / 14 / 16 / 18 / 20 / 24 / 30 (`--fs-xs` … `--fs-3xl`). Nothing below 12px.
Money and tables use tabular figures. Headings: one `h1` per page (`PageHeader`).

## Components and states

- Every interactive element has hover, focus (3px green ring; amber on green surfaces), active, disabled.
- Loading: skeletons for lists and grids, `LoadingSpinner` only for whole-page waits.
- Empty: `EmptyState` says what is missing and offers the next action.
- Errors: `ErrorState` — never show an empty list when a request failed.
- Status: `StatusBadge` (success / pending / danger / info / neutral) — label always carries meaning.
- Menus and dropdowns must not be clipped by scrolling containers (`ActionMenu` uses fixed positioning).
- Forms: label above the field, help text below, inline error with `aria-invalid`, 48px fields, 16px text.
- Tables: sentence-case headers, 14px cells; on phones use a scrolling container or a card layout.

## Rules from the design review (Impeccable)

No eyebrow labels above headings · no one-sided accent bars on boxes · no emoji as icons ·
no gradient text · no zero-blur offset "block" shadows as a depth system (the homepage hero frame is
the one approved exception) · themed browser surfaces (selection, caret, scrollbar, focus).

## Discovery patterns (Batch 2)

- **Shop:** search first; desktop (≥1024px) has a category tree + filters sidebar; phones/tablets get a
  Filters bottom sheet (dialog: focus trapped, Escape closes, focus returns) and sub-category chips.
  Active refinements show as removable amber chips; sort is a labelled select; result count is live.
- **Product:** gallery, then the buy column: category chip, title, price **per unit**, bulk-price table,
  stock, the action (Add to cart / Request a quote / owner "Edit listing"), seller card, "How buying works".
- **Service:** booking, never cart. Price or "Price on request", engagement text from the provider's
  method, "How booking works" steps, booking form in a sticky side card (jump link on phones).
  No payment-protection wording on services (there is no in-app payment for bookings).

## Buying patterns (Batch 3)

- **Cart:** one card per seller ("From {seller}", seller subtotal) with line cards, not a table; quantity
  stepper bound by the listing's min/step/max and stock; line problems shown on the line; "Remove" is
  a named text button. A note explains that sellers send their parts separately.
- **Checkout:** numbered sections (1 address, 2 delivery, 3 review and pay). Delivery choices are real
  radio cards; coverage problems sit next to them and the disabled pay button says why. The pay button
  states the amount. Coupon has a label. Collected fields must be ones the order API actually accepts.
- **Payment result:** one card per state (confirming, confirmed, still processing with "Check again",
  failed, no reference). Never says "paid" from the redirect alone — only from the server's verify.

## Workspace patterns (Batch 4)

- Every account page uses `AccountLayout`: grouped menu beside the page on desktop (≥1024px); on phones the
  menu sits at the bottom of the account overview and other pages show a breadcrumb back to My account.
- Figures: `StatGrid`, sentence-case labels, at most four up front; the rest behind a "show all" disclosure.
- Records (orders, sales, bookings, listings, disputes): cards with title, reference, amount, status chips
  and named action buttons; never tables on phones.
- Pop-ups: `Dialog` only (labelled, Escape, focus kept inside and returned); yes/no questions: `ConfirmDialog`.
- Messages in a page: `Notice` (info warm white, warning amber, danger red, success green).
- Status words come from `lib/statusLabels.ts`, money words from the marketplace skill's glossary.

## Demand Board and conversations (Batch 5)

- Demand Board follows the Shop pattern (search, labelled sort, category chips, live count) with a short,
  accurate "how it works" strip. Demand, quote and chat pages reuse the product/service detail layout
  (`svc-layout`: details left, action card right) and the workspace records/dialogs.
- Quote and demand status words are per side (what the buyer waits for vs what the seller must do).
- Chat uses brand tokens (no third-party messenger colours), never shows presence we don't track, and states
  the real rule: messages containing phone numbers or emails are refused (`ContactInfoFilter`).
- e2e specs select by design-system classes and roles (`h1`, `.hp-cat`, `.demand-grid`, `.ds-empty`), never by legacy classes kept only for tests.

## Sign-in and onboarding (Batch 6)

- Auth pages render without the site header/footer but inside `<main>`. `AuthSplit` (brand panel + form)
  for sign in/up, `AuthCard` for single-purpose screens; the form title is the page's only `h1`.
- `PasswordField`: labelled show/hide button (`aria-pressed`). Role picker: real radio inputs inside
  `.role-option` cards. One-time code: six labelled boxes in a named group.
- Brand panel copy is factual (see `AuthLayout.tsx` POINTS): no testimonials, rankings or escrow claims.
- Onboarding tiles are `<button aria-pressed>`; each step heading is the `h1` and receives focus on step change.
- Required fields are unmarked and optional ones say "(optional)"; `StateCitySelect markRequired={false}` follows that.
