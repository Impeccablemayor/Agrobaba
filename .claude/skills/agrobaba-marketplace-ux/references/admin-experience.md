# Admin experience

Pages: `src/pages/admin/*` inside `AdminLayout`; login at `/portal-77x-admin` (`AdminLoginPage`).

Admins are AgroBaba staff working on laptops most of the day, sometimes on phones. Optimise for accuracy,
scanning and auditability over visual flair.

## Roles and navigation

- Admin roles: SUPER, FINANCE, SUPPORT, VERIFICATION. Every `/api/admin` endpoint has a permission rule
  (`AdminPermissionRules`; unmapped = super only). The frontend mirrors this in `src/lib/adminAccess*.ts`.
- Navigation shows only what the admin's role can open; a page reached without permission shows a clear
  "Your role can't open this" state, not a broken table.
- Group navigation by job:
  - Marketplace: Overview, Users, Verifications, Products, Categories, Demands, Personalization, Flash sales,
    Coupons, Influencers, Tickets, Emails, Activity.
  - Orders & delivery: Orders, Logistics, Inspection, Disputes.
  - Money: Finance, Payments, Transactions, Payouts, Ledger, Reconciliation, Approvals.
  - Team: Admin team.

## Data screens

- Tables: sticky header, right-aligned money in tabular figures, status chips with text (never colour only),
  filters + search + date range, CSV export where the backend provides it, pagination.
- On phones, tables become stacked cards with the 3-4 key fields; nothing scrolls the page sideways.
- Row actions in an overflow menu (`ActionMenu`); destructive or money-moving actions use `ConfirmDialog`
  with the amount and the consequence spelled out, and require a reason where the backend asks for one.

## Money controls (don't weaken in a redesign)

- Two-person approval above ₦200,000 (refunds, manual payouts, influencer payouts) and for loosening payout
  settings: the UI must show "Sent for approval" (HTTP 202) distinctly from "Done".
- Bank numbers are masked; full number only via the audited "Reveal" with a reason.
- Payout batches need approval; emergency pause is prominent but guarded.
- Ledger is append-only: no edit buttons, ever.
- Reconciliation exceptions are closed with a note.
