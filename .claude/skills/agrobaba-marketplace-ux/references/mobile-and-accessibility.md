# Mobile and accessibility

## Who and where

- Mostly Android phones, 360-412 px wide, mid-range CPUs, often 3G/4G with costly data, bright outdoor light.
- Some users read English as a second language; some share a phone.

## Mobile-first rules

- Design at 360 px first, then 768 (tablet) and 1280 (desktop). No horizontal page scrolling at any size.
- Primary action within thumb reach; sticky bottom action bar on product, cart and checkout pages.
- Touch targets ≥ 44×44 px with ≥ 8 px spacing. Inputs ≥ 16 px font (no iOS zoom), correct `inputmode`
  (`tel`, `numeric`, `decimal`) and `autocomplete`.
- Filters and long menus as bottom sheets; keep the active filter count visible.
- Performance budget: images lazy-loaded and sized (`OptimizedImage`), no layout shift (reserve image space),
  no heavy animation libraries, skeletons instead of spinners for lists. Prefer system fonts or at most two
  self-hosted font files.
- Outdoor legibility: body text ≥ 16 px, contrast comfortably above AA, never grey-on-green.

## Accessibility (WCAG 2.2 AA)

- Contrast: text 4.5:1, large text and UI parts 3:1. Status is never colour alone (add text/icon).
- Every control has a visible label; placeholders are not labels; errors sit next to the field and are
  announced (`aria-describedby`, `role="alert"` for summaries).
- Keyboard: logical tab order, visible focus ring, dialogs trap and return focus, Escape closes.
- Icons (Font Awesome) that carry meaning need text or `aria-label`; decorative ones `aria-hidden`.
- Headings in order, one `h1` per page, landmarks (`header`, `nav`, `main`, `footer`).
- Respect `prefers-reduced-motion`.
- Check with axe-core (`@axe-core/playwright`) and by hand: keyboard-only run, 200% zoom, screen reader
  spot check on checkout and listing creation.
