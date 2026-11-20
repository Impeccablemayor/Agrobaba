# Money words and copy rules

## Payment protection - what is true today

- Buyers pay through **Flutterwave** into **AgroBaba's** account. AgroBaba holds the seller's share until
  the buyer confirms receipt (or the automatic confirmation) and the inspection period ends, then pays the
  seller (minus the 3% commission on the sale).
- This applies to **product orders**. It does **not** apply to service bookings (no in-app payment) or to
  money already paid out to a seller (no platform refund after payout).
- Legal/provider approvals for holding funds are **pending** (`Agro-baba-backend/PRODUCTION_READINESS.md`
  §8). Until the founder confirms otherwise:
  - prefer **"AgroBaba holds your payment until you confirm your order"**, "Protected payment", "Buyer
    protection" for product orders;
  - avoid "escrow" in public copy, and never "regulated escrow", "licensed", "insured", "guaranteed",
    "100% safe", "every deal", "all transactions";
  - never write "mock" anywhere a user can see it.
- Known conflict to resolve with the founder: several pages currently say "Escrow-protected payments on
  every deal" / "all transactions are escrow-protected" (Login, Register, Footer, Google sign-up, Demand
  Board). That overstates coverage (services, post-payout). Don't copy that wording into new screens.

## Glossary (use these exact words)

| Concept | Say | Don't say |
|---|---|---|
| Checkout made of several sellers' parts | order; **part** / "from {seller}" for one seller's share | sub-order, vendor order (internal) |
| Payment confirmed by Flutterwave | Payment confirmed | Paid (on redirect), Successful (before verification) |
| Seller money before payment verified | Pending payment (not earnings yet) | Earnings, Balance |
| After payment, before receipt + inspection | Held (until received and inspected) | Locked, Frozen, In escrow |
| Ready to transfer | Available for payout | Withdrawable (there is no self-withdrawal) |
| Transfer started | Payout on its way | Withdrawn |
| Transfer done | Paid out | |
| AgroBaba's fee | 3% commission on the sale (not on delivery) | Platform tax, charges |
| Buyer cancels a seller's unsent part | Cancel this part (full refund) | |
| Seller can't supply all units | Shortfall - you'll be refunded for missing units | |
| Paused payout due to a problem | On hold | Blocked |
| Delivery evidence from seller | Seller recorded delivery | Delivered (until receipt confirmed) |

Money format: `₦12,500` (no decimals unless kobo matter; admin finance screens show two decimals). Use
tabular figures for columns of money.

## Tone

Plain English for Nigerian users; short sentences; active voice; button says exactly what happens
("Mark as sent", "Confirm receipt", "Send offer"). Errors say what happened and what to do next; they never
blame. Empty states invite the next action. Avoid jargon (ledger, settlement, vendor order) outside admin.
