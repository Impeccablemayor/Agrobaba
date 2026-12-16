import { test, expect, type Page, type Request } from '@playwright/test';

type Role = 'buyer' | 'admin' | null;

/** Admin login portal is the deliberately obscured path. */
const ADMIN_LOGIN = '/portal-77x-admin';

interface Scenario {
  /** Who is "currently signed in" when the page loads. */
  initialRole: Role;
  /** How POST /api/auth/login should respond. */
  loginResponse: { status: 200; role: 'admin' | 'buyer'; email: string; name: string } | { status: 401 };
}

async function mockAuth(page: Page, s: Scenario): Promise<{ logoutCalls: number; loginCalls: Array<Record<string, unknown>> }> {
  const counters = { logoutCalls: 0, loginCalls: [] as Array<Record<string, unknown>> };

  const profileFor = (role: 'buyer' | 'admin') => ({
    id: role === 'admin' ? 1 : 7,
    name: role === 'admin' ? 'Admin User' : 'Buyer User',
    email: role === 'admin' ? 'admin@agrobaba.test' : 'buyer@agrobaba.test',
    role,
    publicHandle: role === 'admin' ? 'Admin' : 'Buyer 45821',
    country: 'Nigeria', state: 'Oyo', city: 'Ibadan', stateId: null, cityId: null,
    contact: '', address: '', businessName: null, bio: null,
    verified: false, businessVerified: false, emailVerified: true, avatar: null,
    createdAt: '2026-01-01T00:00:00',
  });

  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const fakeJwt = () => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'e2e', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;

  const initial = s.initialRole ? profileFor(s.initialRole) : null;

  await page.route(/\/api\//, async (route) => {
    const req: Request = route.request();
    const path = new URL(req.url()).pathname;
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path === '/api/auth/refresh') {
      return initial ? json(200, { ...initial, token: fakeJwt() }) : json(401, { status: 401, message: 'No session' });
    }
    if (path === '/api/auth/me') {
      return initial ? json(200, initial) : json(401, { status: 401, message: 'Unauthorized' });
    }
    if (path === '/api/auth/login' && req.method() === 'POST') {
      const body = (req.postDataJSON() as Record<string, unknown>) ?? {};
      counters.loginCalls.push(body);
      if (s.loginResponse.status === 401) return json(401, { status: 401, message: 'Bad credentials' });
      const loggedInProfile = profileFor(s.loginResponse.role);
      return json(200, { ...loggedInProfile, token: fakeJwt(), refreshToken: fakeJwt() });
    }
    if (path === '/api/auth/logout') {
      counters.logoutCalls++;
      return json(204, {});
    }
    // Admin dashboard data endpoints — return empty but valid payloads so no page blows up.
    return json(200, req.method() === 'GET' ? [] : {});
  });

  return counters;
}

test.describe('Admin login route guard', () => {
  test('1. Buyer signed in, enters VALID admin credentials → session replaced, routed to /admin', async ({ page }) => {
    const c = await mockAuth(page, {
      initialRole: 'buyer',
      loginResponse: { status: 200, role: 'admin', email: 'admin@agrobaba.test', name: 'Admin User' },
    });

    await page.goto(ADMIN_LOGIN);
    await expect(page.getByRole('heading', { name: /Admin sign in/i })).toBeVisible();

    await page.locator('#al-email').fill('admin@agrobaba.test');
    await page.locator('#al-password').fill('correctAdminPass');
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    expect(c.loginCalls).toHaveLength(1);
    expect(c.logoutCalls).toBe(0);

    const storedUser = await page.evaluate(() => localStorage.getItem('agrobaba_user'));
    expect(storedUser).not.toBeNull();
    expect(JSON.parse(storedUser!).role).toBe('admin');
  });

  test('2. Buyer signed in, enters INVALID admin credentials → buyer session preserved, form stays, error toast', async ({ page }) => {
    const c = await mockAuth(page, { initialRole: 'buyer', loginResponse: { status: 401 } });

    await page.goto(ADMIN_LOGIN);
    await expect(page.getByRole('heading', { name: /Admin sign in/i })).toBeVisible();

    // Give the AuthContext bootstrap time to populate localStorage from /api/auth/refresh.
    await expect.poll(async () => page.evaluate(() => localStorage.getItem('agrobaba_user'))).not.toBeNull();
    const buyerStored = await page.evaluate(() => localStorage.getItem('agrobaba_user'));
    expect(JSON.parse(buyerStored!).role).toBe('buyer');

    await page.locator('#al-email').fill('wrong@admin.test');
    await page.locator('#al-password').fill('wrongpass');
    await page.getByRole('button', { name: /Sign in/i }).click();

    // Stays on the admin login page, no navigate.
    await expect(page).toHaveURL(new RegExp(ADMIN_LOGIN));
    await expect(page.getByRole('heading', { name: /Admin sign in/i })).toBeVisible();

    // No logout was called — buyer session intact.
    expect(c.logoutCalls).toBe(0);
    const afterStored = await page.evaluate(() => localStorage.getItem('agrobaba_user'));
    expect(JSON.parse(afterStored!).role).toBe('buyer');
  });

  test('3. Buyer signed in, enters VALID BUYER credentials on admin portal → forced logout, signed-out state', async ({ page }) => {
    const c = await mockAuth(page, {
      initialRole: 'buyer',
      loginResponse: { status: 200, role: 'buyer', email: 'buyer@agrobaba.test', name: 'Buyer User' },
    });

    await page.goto(ADMIN_LOGIN);
    await expect(page.getByRole('heading', { name: /Admin sign in/i })).toBeVisible();

    await page.locator('#al-email').fill('buyer@agrobaba.test');
    await page.locator('#al-password').fill('buyerpass');
    await page.getByRole('button', { name: /Sign in/i }).click();

    // AdminLoginPage detected role !== 'admin' and called logout().
    await expect.poll(() => c.logoutCalls, { timeout: 5000 }).toBeGreaterThanOrEqual(1);
    // Stored user cleared.
    await expect.poll(async () => page.evaluate(() => localStorage.getItem('agrobaba_user'))).toBeNull();
    // URL has NOT advanced to /admin.
    expect(page.url()).not.toMatch(/\/admin$/);
  });

  test('4. Admin logs out, revisits /admin → redirected to /login', async ({ page }) => {
    // Simulate "after logout": no initial session.
    await mockAuth(page, { initialRole: null, loginResponse: { status: 401 } });

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);
  });

  test('6. Admin refreshes inside /admin → spinner then dashboard, no spurious redirect', async ({ page }) => {
    await mockAuth(page, { initialRole: 'admin', loginResponse: { status: 401 } });

    await page.goto('/admin');
    // After restoration completes, URL stays on /admin (does NOT bounce to /login or /account).
    await expect(page).toHaveURL(/\/admin$/);

    const storedUser = await page.evaluate(() => localStorage.getItem('agrobaba_user'));
    expect(JSON.parse(storedUser!).role).toBe('admin');
  });

  test('Admin visits /portal-77x-admin → redirected to /admin (cold boot too)', async ({ page }) => {
    await mockAuth(page, { initialRole: 'admin', loginResponse: { status: 401 } });

    await page.goto(ADMIN_LOGIN);
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('Guest visits /portal-77x-admin → form shown', async ({ page }) => {
    await mockAuth(page, { initialRole: null, loginResponse: { status: 401 } });

    await page.goto(ADMIN_LOGIN);
    await expect(page.getByRole('heading', { name: /Admin sign in/i })).toBeVisible();
  });
});
