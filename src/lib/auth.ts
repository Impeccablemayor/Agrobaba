import { KEYS, getItem, setItem } from './storage.ts';
import { purgeLegacySharedCart } from './cartModel.ts';
import { showToast } from './toastBus.ts';
import { api, ApiError, authRefresher, getApiBaseUrl, setAuthToken } from './api.ts';
import { decodeJwtExp, REFRESH_PROTECTION_HEADER, REFRESH_PROTECTION_VALUE } from './refresh.ts';
import { clearPendingRevoke, hasPendingRevoke, markPendingRevoke } from './pendingRevoke.ts';
import { authLog } from './authEvents.ts';
import type { Role, SafeUser, User } from '../types.ts';

// Push the token refresh to ~60s before its exp so an active user almost never hits a 401. When a
// refresh cannot complete (network/server trouble) the 60s backoff keeps the check running without
// ever logging the user out or spinning a tight loop.
const PROACTIVE_REFRESH_SKEW_MS = 60_000;
const PROACTIVE_IMMEDIATE_THRESHOLD_MS = 30_000;
const PROACTIVE_RETRY_DELAY_MS = 60_000;
const PROACTIVE_MAX_DELAY_MS = 60 * 60 * 1000;

let proactiveTimer: ReturnType<typeof setTimeout> | null = null;
/* The logout POST currently in flight, if any, so a subsequent login can wait it out (never race a
 * fresh cookie against a logout's Set-Cookie clear). */
let logoutInFlight: Promise<boolean> | null = null;

export function getCurrentUser(): SafeUser | null {
  return getItem<SafeUser>(KEYS.user);
}

export function isLoggedIn(): boolean {
  return getCurrentUser() !== null;
}

export function getUserRole(): Role | null {
  return getCurrentUser()?.role ?? null;
}

/** A JWT alone is NOT proof of authentication - it only means a session _might_ exist. The
 *  backend must confirm it via the /api/auth/me verification call before the app trusts it. */
export function hasStoredToken(): boolean {
  return authRefresher.hasToken();
}

/** True when the backend reached and explicitly rejected the session with 401 (expired, revoked,
 *  or an invalid refresh token). 403 is deliberately NOT treated as session-death here: it means
 *  "forbidden" (e.g. an insufficient-role request), not "logged out", so it must never clear the
 *  user's session. */
export function isAuthRejection(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: Role;
  country?: string;
  state?: string;
  city?: string;
  /** Dropdown clients send the validated catalogue pair; the backend then ignores any strings. */
  stateId?: number;
  cityId?: number;
  contact?: string;
  address?: string;
  acceptedTerms?: boolean;
}

export async function registerUser(data: RegisterInput): Promise<boolean> {
  try {
    await settlePendingLogout();
    await api.post<{ emailVerificationRequired: boolean; email: string }>('/api/auth/register', {
      name: data.name,
      email: data.email.toLowerCase(),
      password: data.password,
      role: data.role || 'buyer',
      country: data.country || '',
      state: data.state || '',
      city: data.city || '',
      ...(data.stateId != null && data.cityId != null ? { stateId: data.stateId, cityId: data.cityId } : {}),
      contact: data.contact || '',
      address: data.address || '',
      acceptedTerms: data.acceptedTerms === true,
    });

    /* Registration is NO LONGER an authenticated action: the backend issues no token until the
       email is verified, so there is deliberately no setAuthToken/user storage here. The caller
       routes the customer to the OTP verification screen instead. */
    showToast('Verification code sent - check your inbox to activate your account.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create account';
    showToast(message, 'error');
    return false;
  }
}

export type LoginOutcome = 'success' | 'error' | 'verification-required';

export async function loginUser(email: string, password: string): Promise<LoginOutcome> {
  try {
    await settlePendingLogout();
    const response = await api.post<{ token: string; refreshToken?: string; id: number; role: string; name: string; email: string }>('/api/auth/login', { email, password });
    setAuthToken(response.token);
    if (response.refreshToken) {
      authRefresher.setRefreshToken(response.refreshToken);
    }
    // A fresh, credential-proven session supersedes any pending logout intent.
    clearPendingRevoke();

    const safeUser = {
      id: String(response.id),
      name: response.name,
      email: response.email,
      role: response.role as Role,
      country: '',
      city: '',
      contact: '',
      address: '',
      verified: false,
      businessVerified: false,
      joinedAt: new Date().toISOString(),
      avatar: null,
    } as SafeUser;

    setItem(KEYS.user, safeUser);
    showToast(`Welcome back, ${response.name}!`, 'success');
    return 'success';
  } catch (error) {
    // 403 = the password was correct but the email is not verified yet (backend gate). The
    // caller routes to the verification screen - NOT a credential error, so no toast here.
    if (error instanceof ApiError && error.status === 403) {
      return 'verification-required';
    }
    const message = error instanceof Error ? error.message : 'Unable to sign in';
    showToast(message, 'error');
    return 'error';
  }
}

export type GoogleAuthOutcome = 'success' | 'error' | 'linking-required' | 'terms-required';

export interface GoogleAuthResult {
  outcome: GoogleAuthOutcome;
  email?: string;
}

export async function loginWithGoogle(idToken: string, acceptedTerms?: boolean): Promise<GoogleAuthResult> {
  try {
    await settlePendingLogout();
    const response = await api.post<{
      token: string;
      refreshToken?: string;
      id: number;
      role: string;
      name: string;
      email: string;
      avatar?: string;
    }>('/api/auth/google', { idToken, acceptedTerms: acceptedTerms === true });

    setAuthToken(response.token);
    if (response.refreshToken) {
      authRefresher.setRefreshToken(response.refreshToken);
    }
    clearPendingRevoke();

    const safeUser = {
      id: String(response.id),
      name: response.name,
      email: response.email,
      role: response.role as Role,
      country: '',
      city: '',
      contact: '',
      address: '',
      verified: false,
      businessVerified: false,
      joinedAt: new Date().toISOString(),
      avatar: response.avatar || null,
    } as SafeUser;

    setItem(KEYS.user, safeUser);
    showToast(`Welcome, ${response.name}!`, 'success');
    return { outcome: 'success', email: response.email };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409) {
        return { outcome: 'linking-required' };
      }
      if (error.status === 400 && error.message?.toLowerCase().includes('terms')) {
        return { outcome: 'terms-required' };
      }
    }
    const message = error instanceof Error ? error.message : 'Unable to sign in with Google';
    showToast(message, 'error');
    return { outcome: 'error' };
  }
}

export async function linkGoogleAccountWithPassword(idToken: string, password: string): Promise<boolean> {
  try {
    await settlePendingLogout();
    const response = await api.post<{
      token: string;
      refreshToken?: string;
      id: number;
      role: string;
      name: string;
      email: string;
      avatar?: string;
    }>('/api/auth/google/link', { idToken, password });

    setAuthToken(response.token);
    if (response.refreshToken) {
      authRefresher.setRefreshToken(response.refreshToken);
    }
    clearPendingRevoke();

    const safeUser = {
      id: String(response.id),
      name: response.name,
      email: response.email,
      role: response.role as Role,
      country: '',
      city: '',
      contact: '',
      address: '',
      verified: false,
      businessVerified: false,
      joinedAt: new Date().toISOString(),
      avatar: response.avatar || null,
    } as SafeUser;

    setItem(KEYS.user, safeUser);
    showToast(`Account successfully linked! Welcome, ${response.name}!`, 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to link Google account';
    showToast(message, 'error');
    return false;
  }
}

export function logoutUser(): void {
  cancelProactiveRefresh();
  localStorage.removeItem(KEYS.user);
  /* The cart is NOT preserved here: it is server-side and scoped to the account. CartContext
     clears the in-memory copy the moment the authenticated user disappears, so the next account
     that logs in on this browser can only ever see its OWN server cart. */
  setAuthToken(null);
  authRefresher.setRefreshToken(null);
}

/** Best-effort server-side session revocation (calls /api/auth/logout, which deletes the session
 *  row and clears the HttpOnly refresh cookie). Fire-and-forget on purpose: local logout must never
 *  be blocked by the network or the backend auth cache. The POST is issued while the token is still
 *  present so the Authorization header is attached. Resolves true when the server confirmed the
 *  session is revoked and the cookie is gone. */
export async function logoutBackend(): Promise<boolean> {
  const refreshToken = authRefresher.getRefreshToken();
  const run = (async () => {
    try {
      await api.post('/api/auth/logout', refreshToken ? { refreshToken } : undefined);
      return true;
    } catch {
      // Server-side logout is best-effort; the pending-revoke marker (see pendingRevoke.ts) makes
      // sure the next app start completes the revocation instead of silently restoring the session.
      return false;
    }
  })();
  logoutInFlight = run;
  try {
    return await run;
  } finally {
    if (logoutInFlight === run) logoutInFlight = null;
  }
}

/** Await any logout POST still in flight before starting/rotating a session, so a slow logout can
 *  never race a fresh login and clear the NEW cookie with its own Set-Cookie. */
async function settlePendingLogout(): Promise<void> {
  const pending = logoutInFlight;
  if (pending) {
    try {
      await pending;
    } catch {
      /* best effort */
    }
  }
}

/** Cookie-authenticated logout: revokes the session solely from the HttpOnly refresh cookie (using
 *  the same X-Refresh-Protection CSRF defense as /refresh), so it works even after the short-lived
 *  access token is gone. Returns true when the server responded - at which point it has revoked the
 *  session (if ownership matched) and cleared the cookie. Called on boot when a logout was requested
 *  but never confirmed by the server. */
export async function revokePendingLogout(): Promise<boolean> {
  try {
    const refreshToken = authRefresher.getRefreshToken();
    const headers: Record<string, string> = {
      [REFRESH_PROTECTION_HEADER]: REFRESH_PROTECTION_VALUE,
    };
    if (refreshToken) {
      headers['Content-Type'] = 'application/json';
      headers['X-Refresh-Token'] = refreshToken;
    }
    const response = await fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: refreshToken ? JSON.stringify({ refreshToken }) : undefined,
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Records that the user asked to log out but the server has not yet confirmed the revocation, so a
 *  re-opened browser can never silently log the session back in (see pendingRevoke.ts). */
export function requestLogout(): void {
  markPendingRevoke();
}

/** True when the previous visit never confirmed an explicit logout - the boot flow MUST settle it
 *  before attempting any silent session restore. */
export function hasUnconfirmedLogout(): boolean {
  return hasPendingRevoke();
}

/** Called after the server confirmed revocation of a pending logout. */
export function confirmLogoutRevoked(): void {
  clearPendingRevoke();
}

function armProactiveTimer(delayMs: number, note?: Record<string, unknown>): void {
  if (proactiveTimer !== null) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
  proactiveTimer = setTimeout(() => {
    proactiveTimer = null;
    void runProactiveRefresh();
  }, delayMs);
  authLog('AUTH_PROACTIVE_SCHEDULED', note ? { delayMs, ...note } : { delayMs });
}

export function cancelProactiveRefresh(): void {
  if (proactiveTimer !== null) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
    authLog('AUTH_PROACTIVE_CANCELLED');
  }
}

/** Arms exactly ONE timer while the user is authenticated. Called by AuthContext whenever the auth
 *  status becomes 'authenticated' (login, register, silent boot restore). Each firing re-arms itself
 *  from the refreshed token, so a single chain of timers tracks the session without loops. */
export function scheduleProactiveRefresh(): void {
  const token = authRefresher.getToken();
  const expSeconds = token ? decodeJwtExp(token) : null;
  if (!token || expSeconds === null) {
    cancelProactiveRefresh();
    return;
  }
  const remainingMs = expSeconds * 1000 - Date.now() - PROACTIVE_REFRESH_SKEW_MS;
  let delayMs: number;
  if (remainingMs <= PROACTIVE_IMMEDIATE_THRESHOLD_MS) {
    delayMs = 0;
  } else {
    delayMs = Math.min(Math.max(remainingMs, PROACTIVE_RETRY_DELAY_MS), PROACTIVE_MAX_DELAY_MS);
  }
  armProactiveTimer(delayMs);
}

async function runProactiveRefresh(): Promise<void> {
  const token = authRefresher.getToken();
  if (!token) {
    cancelProactiveRefresh();
    return;
  }
  const outcome = await authRefresher.refresh();
  if (outcome.ok) {
    scheduleProactiveRefresh();
  } else if (outcome.cause === 'infra') {
    // Infra failure must never log the user out: keep the session and re-check on a fixed backoff.
    authLog('AUTH_RETRY', { kind: 'proactive', cause: 'infra' });
    armProactiveTimer(PROACTIVE_RETRY_DELAY_MS, { infra: true });
  }
  // cause 'session' already signalled revocation through the 401 path - nothing to re-schedule.
}

interface ProfileResponse {
  id: number;
  name: string;
  email: string;
  role: string;
  country: string | null;
  state: string | null;
  city: string | null;
  stateId: number | null;
  cityId: number | null;
  contact: string | null;
  address: string | null;
  businessName: string | null;
  bio: string | null;
  verified: boolean;
  businessVerified: boolean;
  avatar: string | null;
}

function mapProfileToSafeUser(profile: ProfileResponse): SafeUser {
  return {
    id: String(profile.id),
    name: profile.name,
    email: profile.email,
    role: profile.role as Role,
    country: profile.country || '',
    state: profile.state || '',
    city: profile.city || '',
    stateId: profile.stateId ?? null,
    cityId: profile.cityId ?? null,
    contact: profile.contact || '',
    address: profile.address || '',
    businessName: profile.businessName || undefined,
    bio: profile.bio || undefined,
    verified: profile.verified,
    businessVerified: profile.businessVerified,
    joinedAt: '',
    avatar: profile.avatar || null,
  };
}

/** Asks Spring Boot to verify the stored JWT and returns the freshly confirmed user. Throws
 *  an ApiError on 401/403 (invalid session) or a network error when the backend is unreachable,
 *  letting the caller distinguish the two cases. */
export async function fetchProfile(): Promise<SafeUser> {
  const profile = await api.get<ProfileResponse>('/api/auth/me');
  const safeUser = mapProfileToSafeUser(profile);
  setItem(KEYS.user, safeUser);
  return safeUser;
}

export type SellerRole = 'farmer' | 'agro-dealer' | 'service-provider';

/** Switches the signed-in buyer's account to a seller role (one-way; the backend rejects
 *  non-buyers). The account starts unverified, so AgroBaba still vets it before payouts. */
export async function becomeSeller(role: SellerRole): Promise<boolean> {
  try {
    const profile = await api.post<ProfileResponse>('/api/auth/become-seller', { role });
    setItem(KEYS.user, mapProfileToSafeUser(profile));
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to switch your account';
    showToast(message, 'error');
    return false;
  }
}

export async function updateUser(updatedData: Partial<User>): Promise<boolean> {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  try {
    // Location travels only as a matched stateId/cityId pair - and only when BOTH dropdowns were
    // chosen. Sending neither ids nor strings makes the backend leave the stored location alone,
    // which is right when a legacy city text has no catalogue match yet.
    const hasLocationIds = updatedData.stateId != null && updatedData.cityId != null;
    const profile = await api.put<ProfileResponse>('/api/auth/profile', {
      name: updatedData.name,
      country: updatedData.country,
      contact: updatedData.contact,
      address: updatedData.address,
      businessName: updatedData.businessName,
      bio: updatedData.bio,
      ...(hasLocationIds ? { stateId: updatedData.stateId, cityId: updatedData.cityId } : {}),
    });

    const safeUser = mapProfileToSafeUser(profile);
    setItem(KEYS.user, safeUser);
    showToast('Profile updated successfully!', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update profile';
    showToast(message, 'error');
    return false;
  }
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<boolean> {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  try {
    await api.put('/api/auth/password', { oldPassword, newPassword });
    showToast('Password updated successfully!', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to change password';
    showToast(message, 'error');
    return false;
  }
}

export async function forgotPassword(email: string): Promise<boolean> {
  try {
    await api.post('/api/auth/forgot-password', { email });
    showToast("If that email is registered, we've sent a reset link.", 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to send reset email';
    showToast(message, 'error');
    return false;
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<boolean> {
  try {
    await api.post('/api/auth/reset-password', { token, newPassword });
    showToast('Password reset. You can now log in with your new password.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reset password';
    showToast(message, 'error');
    return false;
  }
}

export async function verifyEmail(token: string): Promise<boolean> {
  try {
    await api.post('/api/auth/verify-email', { token });
    showToast('Email verified. Your account is now fully active.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to verify this email link';
    showToast(message, 'error');
    return false;
  }
}

/** Verifies the six-digit OTP for the given email. Success means the account is fully active
 *  and the customer can now sign in (registration itself issues no session). */
export async function verifyEmailOtp(email: string, code: string): Promise<boolean> {
  try {
    await api.post('/api/auth/verify-email/otp', { email: email.toLowerCase(), code });
    showToast('Email verified! You can now sign in.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to verify this code';
    showToast(message, 'error');
    return false;
  }
}

/** Requests a replacement OTP. Works signed-in or signed-out; the backend answers with the same
 *  generic success either way (anti-enumeration) and enforces all cooldowns/rate limits. */
export async function resendVerificationOtp(email?: string): Promise<boolean> {
  try {
    await api.post('/api/auth/verify-email/resend', email ? { email: email.toLowerCase() } : {});
    showToast('If that email needs verification, a new code is on its way.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to resend the verification code';
    showToast(message, 'error');
    return false;
  }
}

/** Generic verification status - reports false for unknown emails, so it never enumerates. */
export async function getVerificationStatus(email: string): Promise<boolean> {
  const response = await api.post<{ emailVerified: boolean }>('/api/auth/verify-email/status', {
    email: email.toLowerCase(),
  });
  return response.emailVerified === true;
}

/** Re-sends the verification email to the signed-in user. Requires an active session. */
export async function resendVerificationEmail(): Promise<boolean> {
  try {
    await api.post('/api/auth/verify-email/resend');
    showToast('Verification email sent. Please check your inbox.', 'success');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to resend the verification email';
    showToast(message, 'error');
    return false;
  }
}

export async function deleteAccount(password: string): Promise<boolean> {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  try {
    await api.delete('/api/auth/account', { password });
    cancelProactiveRefresh();
    localStorage.removeItem(KEYS.user);
    // Best-effort drop of the pre-fix browser-wide cart blob; the server already deleted this
    // user's cart rows as part of account deletion.
    purgeLegacySharedCart();
    setAuthToken(null);
    showToast('Account deleted. Goodbye!', 'info');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to delete account';
    showToast(message, 'error');
    return false;
  }
}
