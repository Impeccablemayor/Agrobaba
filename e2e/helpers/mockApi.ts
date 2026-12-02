import type { Page, Request } from '@playwright/test';

/**
 * Fakes the Spring Boot API in the browser so logged-in screens can be tested without a backend
 * or database. `role: null` = logged out. Every other API call gets an empty-but-valid answer.
 * The fake profile is mutable: a successful POST /api/auth/become-seller updates it, like the server.
 */
export type MockRole = 'buyer' | 'farmer' | 'agro-dealer' | 'service-provider' | 'admin' | null;

function fakeJwt(): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'e2e@example.com', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
}

export interface MockApi {
  /** Bodies of every POST /api/auth/become-seller the page sent. */
  becomeSellerCalls: Array<Record<string, unknown>>;
}

export async function mockApi(page: Page, role: MockRole): Promise<MockApi> {
  const state: MockApi = { becomeSellerCalls: [] };
  const profile = role && {
    id: 7, name: 'E2E User', email: 'e2e@example.com', role, publicHandle: 'Buyer 45821',
    country: 'Nigeria', state: 'Oyo', city: 'Ibadan', stateId: null, cityId: null,
    contact: '', address: '', businessName: null, bio: null,
    verified: false, businessVerified: false, emailVerified: true, avatar: null, createdAt: '2026-01-01T00:00:00',
  };

  await page.route(/\/api\//, async (route) => {
    const req: Request = route.request();
    const path = new URL(req.url()).pathname;
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path === '/api/auth/refresh') {
      return profile ? json(200, { ...profile, token: fakeJwt() }) : json(401, { status: 401, message: 'No session' });
    }
    if (path === '/api/auth/me') {
      return profile ? json(200, profile) : json(401, { status: 401, message: 'Unauthorized' });
    }
    if (path === '/api/auth/become-seller' && req.method() === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      state.becomeSellerCalls.push(body);
      if (!profile || profile.role !== 'buyer') return json(400, { status: 400, message: 'Only buyer accounts can switch to a seller role.' });
      profile.role = String(body.role) as NonNullable<MockRole>;
      profile.publicHandle = 'Farmer 31907';
      return json(200, profile);
    }
    if (path === '/api/cart') return json(200, { id: 1, items: [], total: 0, itemCount: 0 });
    // Paged endpoints accept either shape in the app; an empty list is the safe default.
    return json(200, req.method() === 'GET' ? [] : {});
  });
  return state;
}
