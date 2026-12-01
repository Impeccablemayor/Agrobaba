# Verifying UI work

Never call UI work done from the code alone - look at it running.

## Run locally

- PostgreSQL 17 running; backend `cd Agro-baba-backend && mvn spring-boot:run` (http://localhost:8080);
  frontend `npx vite --port 5173 --strictPort`.
- Test accounts (local DB only, password `Agrobaba123!`): farmers `adebayo.farmer@`, `amina.farmer@`;
  dealers `ibrahim.dealer@`, `ngozi.dealer@`; providers `tunde.provider@`, `halima.vet@`; buyers
  `emeka.buyer@`, `blessing.buyer@` - all `@agrobaba.test`. Admin via `/portal-77x-admin` with the `.env`
  admin credentials (never print them).
- Clean up any orders, bookings, listings or demands created while checking.

## Look at it

- Playwright with the system Chrome (`channel: 'chrome'`), viewports **360×800**, **768×1024**,
  **1280×800**. Screenshot every changed page in each role that can see it.
- Run `@axe-core/playwright` on each changed page; no new serious/critical violations.
- Keyboard-only pass through the changed flow.
- Use `impeccable` audit/critique on demand for the changed pages (no automatic hooks).

## Re-check the journeys a change can break

- Buyer: search → product → cart (2 sellers) → checkout → payment callback → My Orders part actions.
- Seller: post listing (each flow) → My Listings → My Sales part actions → earnings.
- Seller viewing own listing: no buy/quote action.
- Service: book → provider accepts/quotes → buyer accepts.
- Demand: post → seller responds with listing → buyer accepts → order.
- Admin: navigation per admin role; a money action shows confirm + approval (202) states.

## Checks that must keep passing

`npm test`, `npx tsc -b`, `npx oxlint src` (known `only-export-components` warnings in `src/contexts/`),
and the Playwright e2e specs in `e2e/`.
