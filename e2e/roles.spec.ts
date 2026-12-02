import { test, expect, type Page } from '@playwright/test';
import { mockApi } from './helpers/mockApi';

/**
 * Role-dependent navigation and the buyer -> seller switch (Dec 2026), against a mocked API.
 * Guards: "Start selling" is for buyers only; sellers keep every buying link; the switch sends
 * the chosen role and lands on verification; the Services page CTA follows the visitor's role.
 */

const footer = (page: Page) => page.locator('#footer');
const accountNav = (page: Page) => page.locator('nav[aria-label="My account"]');

async function openUserMenu(page: Page) {
  await page.locator('header button[aria-haspopup="true"]').first().click();
}

test.describe('Start selling is only offered to buyers', () => {
  test('logged-out visitors do not see it in the footer', async ({ page }) => {
    await mockApi(page, null);
    await page.goto('/services');
    await expect(footer(page).getByRole('link', { name: 'Agricultural services' })).toBeVisible();
    await expect(footer(page).getByRole('link', { name: 'Start selling' })).toHaveCount(0);
  });

  for (const role of ['farmer', 'agro-dealer', 'service-provider'] as const) {
    test(`${role}: no Start selling in footer or account menu, and the page says they already sell`, async ({ page }) => {
      await mockApi(page, role);
      await page.goto('/account/change-password');
      await expect(accountNav(page)).toBeVisible();
      await expect(accountNav(page).getByRole('link', { name: 'Start selling' })).toHaveCount(0);
      await expect(footer(page).getByRole('link', { name: 'Start selling' })).toHaveCount(0);

      await page.goto('/account/become-seller');
      await expect(page.getByText(/You’re already selling as/)).toBeVisible();
      await expect(page.locator('.role-option')).toHaveCount(0);
    });
  }

  test('buyer sees Start selling in the footer and account menu', async ({ page }) => {
    await mockApi(page, 'buyer');
    await page.goto('/account/change-password');
    await expect(accountNav(page).getByRole('link', { name: 'Start selling' })).toHaveAttribute('href', '/account/become-seller');
    await expect(footer(page).getByRole('link', { name: 'Start selling' })).toHaveAttribute('href', '/account/become-seller');
  });
});

test.describe('Buyer switches to a seller role', () => {
  test('choosing Farmer sends the role, lands on verification, and the menus update', async ({ page }) => {
    const api = await mockApi(page, 'buyer');
    await page.goto('/account/become-seller');

    const options = page.locator('.role-option');
    await expect(options).toHaveCount(3);
    await expect(options).toContainText(['Farmer', 'Agro-dealer', 'Service provider']);

    const submit = page.getByRole('button', { name: /Switch/ });
    await expect(submit).toBeDisabled(); // nothing chosen yet
    await options.filter({ hasText: 'Farmer' }).click();
    await expect(submit).toBeDisabled(); // not confirmed yet
    await page.getByLabel(/can’t switch back/).check();
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page).toHaveURL(/\/account\/verify$/);
    expect(api.becomeSellerCalls).toEqual([{ role: 'farmer' }]);

    // Now a farmer: selling tools appear, Start selling disappears, buying stays.
    await expect(accountNav(page).getByRole('link', { name: 'Post produce' })).toBeVisible();
    await expect(accountNav(page).getByRole('link', { name: 'Start selling' })).toHaveCount(0);
    await expect(accountNav(page).getByRole('link', { name: 'My orders' })).toBeVisible();
    await expect(footer(page).getByRole('link', { name: 'Start selling' })).toHaveCount(0);
  });
});

test.describe('Sellers can still buy', () => {
  for (const role of ['farmer', 'agro-dealer', 'service-provider'] as const) {
    test(`${role}: buying links are in the account menu and header menu`, async ({ page }) => {
      await mockApi(page, role);
      await page.goto('/account/change-password');
      // Providers' "Bookings" page holds both requests received and services they booked themselves.
      const bookings = role === 'service-provider' ? 'Bookings' : 'My bookings';
      for (const name of ['My orders', bookings, 'My quote requests', 'My cart', 'Browse the marketplace', 'Disputes', 'Post a demand', 'My demands']) {
        await expect(accountNav(page).getByRole('link', { name, exact: true })).toBeVisible();
      }
      await expect(page.locator('header a[href="/cart"]').first()).toBeVisible();

      await openUserMenu(page);
      for (const name of ['My orders', 'My listings', 'Post a listing', 'My demands', 'Post a demand']) {
        await expect(page.getByRole('menuitem', { name })).toBeVisible();
      }
    });
  }

  test('buyer menu is unchanged: demands and cart, no selling tools', async ({ page }) => {
    await mockApi(page, 'buyer');
    await page.goto('/account/change-password');
    await openUserMenu(page);
    await expect(page.getByRole('menuitem', { name: 'My demands' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Post a demand' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'My listings' })).toHaveCount(0);
  });
});

test.describe('Services page', () => {
  test('shows the eight service tiles and the three-step booking flow', async ({ page }) => {
    await mockApi(page, null);
    await page.goto('/services');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.ip-tile')).toHaveCount(8);
    await expect(page.locator('.ip-flow-step')).toHaveCount(3);
    await expect(page.getByText('You pay the provider directly.', { exact: false })).toBeVisible();
  });

  const cases = [
    { role: null, label: 'Create a free account', href: '/register' },
    { role: 'buyer', label: 'Start offering services', href: '/account/become-seller' },
    { role: 'service-provider', label: 'Post a service', href: '/account/post-listing' },
  ] as const;
  for (const c of cases) {
    test(`provider call to action for ${c.role ?? 'logged-out visitor'}`, async ({ page }) => {
      await mockApi(page, c.role);
      await page.goto('/services');
      await expect(page.getByRole('link', { name: c.label })).toHaveAttribute('href', c.href);
      await expect(page.getByRole('link', { name: 'Offer your services' })).toHaveAttribute('href', c.href);
    });
  }

  for (const role of ['farmer', 'agro-dealer'] as const) {
    test(`${role} is not offered the provider sign-up`, async ({ page }) => {
      await mockApi(page, role);
      await page.goto('/services');
      await expect(page.getByRole('link', { name: 'Talk to us' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Offer your services' })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Do you provide agricultural services?' })).toHaveCount(0);
    });
  }
});
