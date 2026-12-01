# Seller experience (farmers, agro-dealers, service providers)

Pages: `account/MyAccountPage`, `account/PostListingPage` (+ `ServiceListingForm`), `account/MyListingsPage`,
`account/MySalesPage`, `account/VerifyAccountPage`, `account/PayoutAccountPage`, `quotes/ReceivedQuotesPage`,
`demands/DemandBoardPage` (responding), `account/MyBookingsPage` (provider side), `account/DisputesPage`,
`components/SellerPartActions`, `onboarding/PersonalizationWizardPage`.

Sellers are busy, often outdoors, on a phone. They need: what needs doing now, what money is coming and
when, and fast listing creation.

## Getting ready to sell and be paid

A seller can list straight away, but **to be paid** needs three things. Show them as one checklist with
progress, on the seller's home/account page, not scattered:

1. ID verification approved (`VerifyAccountPage`).
2. Payout bank account confirmed by Flutterwave in their own or business name (`PayoutAccountPage`) -
   the bank's account name is shown before saving.
3. 72 h cooling-off finished after adding or changing the account (payouts pause meanwhile; a security
   alert is sent).

Also prompt (not block) for a **delivery profile** - without one the seller delivers only in their own
state, and buyers elsewhere must choose AgroBaba delivery.

## Creating listings

- The flow is decided by role (farmer → produce, dealer → product, provider → service). Don't show the
  other flows' fields.
- Category first (specific leaf), because it drives labels, filters and inspection period. Custom category
  only when nothing fits.
- Photos: several (≥ 3 supported), first is the cover, reorderable; prepare images on the phone before
  upload (`imagePrep.ts`) to save data.
- Price per unit, unit, quantity in stock, min/max/increment, optional bulk tiers, negotiable toggle.
- Preview how the card will look in the shop before publishing.
- Edits preserve existing data; deleting archives (say "Archive", and show archived listings separately).

## Sales and fulfilment ("To do" first)

- The default view is what needs action: parts awaiting dispatch, shortfalls to report, disputes awaiting
  a reply (48 h deadline), quotes and bookings awaiting a response.
- Each sale is the seller's **vendor order** only. Before payment is verified the buyer is anonymous - show
  "Buyer details appear once payment is confirmed" as a normal state, not an error.
- Dispatch form: carrier name + phone or tracking reference (required), then "Mark as sent". Delivery photo /
  receipt = "Record delivery" (a claim; the buyer or the 72 h rule confirms receipt).
- Shortfall before sending: pick units missing and a reason; tell the seller the buyer will be refunded for
  those units automatically.

## Earnings

Show the money journey in the order it happens, with the exact labels in `money-and-copy.md`:
Pending payment → Held (until received and inspected) → Available for payout → Payout on its way → Paid out.
Separate: Failed payouts (we retry), Refund deductions, Owed back to AgroBaba. Each figure should explain
itself on tap. Show the 3% commission per sale, never on delivery fees.

## Demand Board (seller side)

- Browse open demands filtered to the seller's categories and location.
- Respond by **choosing one of their own listings** + a message (contact details blocked). If they have no
  matching listing, offer "Create a listing" and return to the demand afterwards.

## Quotes and bookings

- Received quotes: send an offer (price, quantity, additional fees, delivery terms incl. state).
- Provider bookings: accept / decline (with reason) / send quotation (amount, date), then in progress →
  completed. No payment or earnings UI for bookings - none exists.

## Seller Supply Board - NOT BUILT

A board where sellers advertise upcoming supply (e.g. "200 crates of tomatoes in 3 weeks") does not exist.
It may be proposed as a new feature with the founder's approval; until then don't show it in navigation
or copy.
