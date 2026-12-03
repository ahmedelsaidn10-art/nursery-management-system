import { apiRequest, getApiBaseUrl } from './api-client.js';

const SIGNED_OUT_KEY = 'nursery-session-ended';
const USER_KEY = 'nursery-session-user';
const LEGACY_TOKEN_KEY = 'nursery-session-token';

function storageFor(remember = false) {
  return remember ? localStorage : sessionStorage;
}

function clearSessionData() {
  for (const storage of [sessionStorage, localStorage]) {
    storage.removeItem(USER_KEY);
    storage.removeItem(LEGACY_TOKEN_KEY);
  }
}

export async function loginUser({ email, password, remember = false }) {
  if (!getApiBaseUrl()) {
    throw new Error('عنوان الـ API غير مضبوط. راجع VITE_API_BASE_URL في frontend/.env.');
  }

  const result = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password, remember },
  });
  let user = result.user ?? result.data?.user;
  if (!user) throw new Error('استجابة تسجيل الدخول غير مكتملة.');

  user = { ...user, email: user.email ?? email };

  clearSessionData();
  const storage = storageFor(remember);
  storage.setItem(USER_KEY, JSON.stringify(user));
  sessionStorage.removeItem(SIGNED_OUT_KEY);
  return user;
}

export async function registerAdmin({ name, email, password, bootstrapCode }) {
  if (!getApiBaseUrl()) {
    throw new Error('خدمة التسجيل غير متصلة بالخادم حاليًا. حاول مرة أخرى بعد إعداد الباك إند.');
  }

  return apiRequest('/auth/register-admin', {
    method: 'POST',
    body: { name, email, password, bootstrap_code: bootstrapCode },
  });
}

export async function getCurrentUser() {
  if (!getApiBaseUrl()) {
    window.location.replace('/pages/login.html');
    throw new Error('عنوان الـ API غير مضبوط. راجع VITE_API_BASE_URL في frontend/.env.');
  }

  try {
    const result = await apiRequest('/auth/me');
    const user = result.user ?? result.data?.user;
    if (!user) throw new Error('استجابة المستخدم الحالي غير مكتملة.');
    const storage = sessionStorage.getItem(USER_KEY) ? sessionStorage : localStorage;
    storage.setItem(USER_KEY, JSON.stringify(user));
    sessionStorage.removeItem(SIGNED_OUT_KEY);
    return user;
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      clearSessionData();
      sessionStorage.setItem(SIGNED_OUT_KEY, 'true');
      if (window.location.pathname !== '/pages/login.html') {
        window.location.replace('/pages/login.html');
      }
    }
    throw error;
  }
}

export function updateCurrentUser(updates, fallback = {}) {
  const storage = sessionStorage.getItem(USER_KEY) ? sessionStorage : localStorage;
  let current = {};
  try { current = JSON.parse(storage.getItem(USER_KEY) ?? '{}'); } catch { /* Keep the supplied session fallback. */ }
  const updated = { ...fallback, ...current, ...updates };
  storage.setItem(USER_KEY, JSON.stringify(updated));
  return updated;
}

export async function logout() {
  if (getApiBaseUrl()) {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local profile state even when the server cannot be reached.
    }
  }

  try {
    clearSessionData();
    sessionStorage.setItem(SIGNED_OUT_KEY, 'true');
  } catch {
    // Continue to the login route even if browser storage is restricted.
  }
  window.location.assign('/pages/login.html');
}

export function clearLocalAuthSession() {
  clearSessionData();
  sessionStorage.removeItem(SIGNED_OUT_KEY);
  localStorage.removeItem(SIGNED_OUT_KEY);
}
