# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: marketplace.spec.ts >> Marketplace & Cart User Flows >> homepage renders hero section, categories, and navigation links
- Location: e2e\marketplace.spec.ts:4:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('.hp-cat').first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('.hp-cat').first() with timeout 5000ms
  - waiting for locator('.hp-cat').first()

```

```yaml
- link "Skip to main content":
  - /url: "#main-content"
- banner:
  - link "AgroBaba home":
    - /url: /
    - img "AgroBaba"
  - navigation "Main menu":
    - link "Marketplace":
      - /url: /shop
    - link "Demand Board":
      - /url: /demands
    - link "Services":
      - /url: /services
    - link "Brands":
      - /url: /brands
    - link "About":
      - /url: /about
  - text: 
  - combobox "Search produce, equipment, inputs…"
  - button "Search": 
  - link "Sign in":
    - /url: /login
  - link "Join free":
    - /url: /register
- list:
  - listitem:
    - link "All listings":
      - /url: /shop
  - listitem:
    - link "Farm Produce":
      - /url: /shop?categoryId=130
  - listitem:
    - link "Agro Inputs":
      - /url: /shop?categoryId=182
  - listitem:
    - link "Livestock & Aquaculture":
      - /url: /shop?categoryId=168
  - listitem:
    - link "Farm Equipment & Machinery":
      - /url: /shop?categoryId=206
  - listitem:
    - link "Services":
      - /url: /shop?categoryId=215
  - listitem:
    - link "Demand Board":
      - /url: /demands
- main:
  - region "Buy and sell farm produce, inputs and services across Nigeria":
    - heading "Buy and sell farm produce, inputs and services across Nigeria" [level=1]
    - paragraph: Farmers, agro-dealers and service providers list here. Buyers search, compare sellers and order, or post what they need on the Demand Board.
    - search:
      - combobox "Search produce, livestock, inputs, equipment and services"
      - button "Search"
    - text: "Popular:"
    - link "Tomatoes":
      - /url: /shop?search=tomatoes
    - link "Fertilizer":
      - /url: /shop?search=fertilizer
    - link "Maize":
      - /url: /shop?search=maize
    - link "Cassava":
      - /url: /shop?search=cassava
    - link "Tractor hire":
      - /url: /shop?search=tractor
    - link "Poultry feed":
      - /url: /shop?search=poultry
    - link "Browse the marketplace":
      - /url: /shop
    - link "View Demand Board":
      - /url: /demands
    - paragraph: Product orders are paid through AgroBaba. Sellers are paid after delivery is confirmed.
  - region "Why buy on AgroBaba":
    - list:
      - listitem:
        - heading "Verified sellers" [level=3]
        - paragraph: "Look for the verified badge: sellers who have confirmed their identity and business."
      - listitem:
        - heading "Direct market trade" [level=3]
        - paragraph: Buy straight from farmers, agro-dealers and service providers.
      - listitem:
        - heading "Payment protection" [level=3]
        - paragraph: AgroBaba holds your payment until you confirm your order, then pays the seller.
      - listitem:
        - heading "Delivery across states" [level=3]
        - paragraph: Seller delivery or AgroBaba delivery, depending on the seller and your state.
  - region "Post a buyer demand":
    - paragraph:
      - strong: Can't find what you need?
      - text: Post it on the Demand Board and let sellers respond.
    - link "Post a demand":
      - /url: /demands/new
  - region "Shop by category":
    - paragraph: Marketplace
    - heading "Shop by category" [level=2]
    - link "All listings":
      - /url: /shop
    - list:
      - listitem:
        - link "01 · Flagship Farm Produce Grains, tubers, fruit, vegetables Explore":
          - /url: /shop?categoryId=130
      - listitem:
        - link "Value-Added Products Garri, palm oil, flour, processed foods":
          - /url: /shop?categoryId=155
      - listitem:
        - link "Livestock & Aquaculture Poultry, goats, cattle, catfish, fingerlings":
          - /url: /shop?categoryId=168
      - listitem:
        - link "Agro Inputs Seeds, fertiliser, feed, agrochemicals":
          - /url: /shop?categoryId=182
      - listitem:
        - link "Farm Equipment & Machinery Tractors, processing machines, pumps":
          - /url: /shop?categoryId=206
      - listitem:
        - link "Services Vets, tractor hire, land clearing":
          - /url: /shop?categoryId=215
      - listitem:
        - link "Land & Facilities Farmland, storage, cold rooms":
          - /url: /shop?categoryId=240
      - listitem:
        - link "All categories":
          - /url: /shop
  - paragraph: Fresh off the grid
  - heading "Latest on the marketplace" [level=2]
  - paragraph: New listings from farmers, agro-dealers and service providers.
  - link "Browse all listings":
    - /url: /shop
  - paragraph: No listings have loaded yet. The marketplace server may still be connecting.
  - link "Open the shop":
    - /url: /shop
  - region "Recent buyer demands":
    - paragraph: The Demand Board
    - heading "Recent buyer demands" [level=2]
    - paragraph: What buyers are looking for right now. Sellers respond with their listings.
    - link "Demand Board":
      - /url: /demands
    - text:  Smoked fish Demand by Farmer
    - heading "20 packs of dry fish" [level=4]:
      - link "20 packs of dry fish":
        - /url: /demands/46
    - paragraph: Freshly made
    - text: ₦20,000  lagos · 23d ago  Other Produce Demand by Buyer
    - heading "100 create of eggs at medium size" [level=4]:
      - link "100 create of eggs at medium size":
        - /url: /demands/45
    - paragraph: Egg at farm price
    - text: ₦4,800  Oyo state · 54d ago  Rice Demand by Buyer
    - heading "2 bags of Chinese rice" [level=4]:
      - link "2 bags of Chinese rice":
        - /url: /demands/44
    - paragraph: Chinese rice
    - text: ₦30,000  Igando Lagos · 55d ago
  - region "Two journeys, one marketplace.":
    - paragraph: How it works
    - heading "Two journeys, one marketplace." [level=2]:
      - text: Two journeys,
      - emphasis: one marketplace.
    - paragraph: Products move through the cart. Services are booked with the provider. We spell both out so you know what to expect.
    - article "Buying products":
      - text: Products
      - heading "Produce, livestock, inputs, equipment" [level=3]
      - list:
        - listitem:
          - heading "Find what you need" [level=4]
          - paragraph: Search or browse by category. Compare price per unit, minimum order, location and seller.
        - listitem:
          - heading "Order and pay online" [level=4]
          - paragraph: One checkout, even with items from several sellers. Each seller ships their part separately.
        - listitem:
          - heading "Receive and confirm" [level=4]
          - paragraph: Inspect on arrival. Report a problem before the seller is paid; AgroBaba steps in if needed.
    - article "Booking services":
      - text: Services
      - heading "Vets, tractor hire, land prep & more" [level=3]
      - list:
        - listitem:
          - heading "Send a booking request" [level=4]
          - paragraph: Tell the provider what you need, where and when. No cart — services never pass through checkout.
        - listitem:
          - heading "Agree the quote" [level=4]
          - paragraph: They accept at the listed rate or send a quotation. You agree the details directly with them.
        - listitem:
          - heading "Work gets done" [level=4]
          - paragraph: Provider marks the booking complete. You rate the service so other buyers know what to expect.
  - region "Are you a Farmer, Dealer, or Service Provider?":
    - article:
      - paragraph: For sellers
      - heading "Are you a Farmer, Dealer, or Service Provider?" [level=2]:
        - text: Are you a
        - emphasis: Farmer, Dealer,
        - text: or
        - emphasis: Service Provider?
      - paragraph: List your harvests, agricultural inputs, machinery, or expertise directly to serious buyers across Nigeria. Transparent escrow payout and zero listing fees.
      - link "Start Selling Today":
        - /url: /register
      - text: 
    - article:
      - paragraph: For buyers
      - heading "Sourcing specific crops, feeds, or equipment?" [level=2]:
        - text: Sourcing
        - emphasis: specific crops,
        - text: feeds, or equipment?
      - paragraph: Post your exact requirements on the Demand Board. Verified farmers and suppliers will send you competitive quotes directly with no middleman hassle.
      - link "Post a Buyer Demand":
        - /url: /demands/new
      - text: 
- contentinfo:
  - link "AgroBaba home":
    - /url: /
    - img "AgroBaba"
  - paragraph: Connecting farmers, agro-dealers, agricultural service providers and buyers across Nigeria. Direct agricultural trade with clear prices and quantities.
  - text:  Payment is processed securely
  - link "Facebook":
    - /url: https://facebook.com/agrobaba
    - text: 
  - link "Twitter":
    - /url: https://twitter.com/agrobaba
    - text: 
  - link "Instagram":
    - /url: https://instagram.com/agrobaba
    - text: 
  - link "WhatsApp":
    - /url: https://wa.me/2349112144007
    - text: 
  - heading "Explore" [level=4]
  - list:
    - listitem:
      - link " Home":
        - /url: /
    - listitem:
      - link " Marketplace":
        - /url: /shop
    - listitem:
      - link " Demand Board":
        - /url: /demands
    - listitem:
      - link " Agricultural services":
        - /url: /services
    - listitem:
      - link " Brands":
        - /url: /brands
    - listitem:
      - link " For companies":
        - /url: /corporate
  - heading "Categories" [level=4]
  - list:
    - listitem:
      - link " Farm Produce":
        - /url: /shop?categoryId=130
    - listitem:
      - link " Agro Inputs":
        - /url: /shop?categoryId=182
    - listitem:
      - link " Livestock & Aquaculture":
        - /url: /shop?categoryId=168
    - listitem:
      - link " Farm Equipment & Machinery":
        - /url: /shop?categoryId=206
    - listitem:
      - link " Services":
        - /url: /shop?categoryId=215
  - heading "Contact" [level=4]
  - list:
    - listitem:  Adegbayi, Ibadan, Oyo State, Nigeria
    - listitem:
      - text: 
      - link "info@agro-baba.com":
        - /url: mailto:info@agro-baba.com
    - listitem:
      - text: 
      - link "0911 214 4007":
        - /url: tel:+2349112144007
    - listitem:
      - text: 
      - link "Chat on WhatsApp":
        - /url: https://wa.me/2349112144007
  - paragraph: © 2026 AgroBaba. All rights reserved.
  - link "About us":
    - /url: /about
  - text: ·
  - link "Help and support":
    - /url: /contact
  - text: · Empowering Nigerian agriculture
- region "Notifications"
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Marketplace & Cart User Flows', () => {
  4  |   test('homepage renders hero section, categories, and navigation links', async ({ page }) => {
  5  |     await page.goto('/');
  6  | 
  7  |     // Check navbar brand header
  8  |     const header = page.locator('.site-header');
  9  |     await expect(header).toBeVisible();
  10 | 
  11 |     // Check hero heading (the page's single h1)
  12 |     const heroHeading = page.locator('h1');
  13 |     await expect(heroHeading).toBeVisible();
  14 | 
  15 |     // Check categories showcase
  16 |     const categoryCards = page.locator('.hp-cat');
> 17 |     await expect(categoryCards.first()).toBeVisible();
     |                                         ^ Error: expect(locator).toBeVisible() failed
  18 |   });
  19 | 
  20 |   test('shop page displays product cards with prices and allows quick navigation', async ({ page }) => {
  21 |     await page.goto('/shop');
  22 | 
  23 |     // Verify search input exists
  24 |     const searchInput = page.locator('input[placeholder*="Search" i], input[type="text"]').first();
  25 |     await expect(searchInput).toBeVisible();
  26 | 
  27 |     // Wait for product cards to load
  28 |     const productCard = page.locator('.product-card').first();
  29 |     await expect(productCard).toBeVisible({ timeout: 10000 });
  30 | 
  31 |     // Ensure price tag is visible
  32 |     const cardPrice = productCard.locator('.card-price');
  33 |     await expect(cardPrice).toBeVisible();
  34 |   });
  35 | 
  36 |   test('cart route is protected and redirects unauthenticated visitors to login', async ({ page }) => {
  37 |     await page.goto('/cart');
  38 | 
  39 |     // ProtectedRoute redirects guest users to /login
  40 |     await expect(page).toHaveURL(/.*login/);
  41 | 
  42 |     // Login page's main heading is rendered
  43 |     const loginHeader = page.getByRole('heading', { level: 1 });
  44 |     await expect(loginHeader).toBeVisible();
  45 |   });
  46 | });
  47 | 
```