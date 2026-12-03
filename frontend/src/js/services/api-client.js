const apiBase = import.meta.env?.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';

export function getApiBaseUrl() {
  return apiBase;
}

export async function apiRequest(path, { body, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  let requestBody = body;

  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${apiBase}${path.startsWith('/') ? path : `/${path}`}`, {
      ...options,
      headers: requestHeaders,
      body: requestBody,
      credentials: 'include',
    });
  } catch {
    throw new Error('تعذر الاتصال بالباك إند. تأكد أن Flask يعمل على العنوان المضبوط في frontend/.env.');
  }
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || 'تعذر إكمال الطلب. حاول مرة أخرى.');
    error.status = response.status;
    error.payload = result;
    throw error;
  }

  return result;
}
