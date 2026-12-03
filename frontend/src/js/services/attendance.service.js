import { apiRequest } from './api-client.js';

export async function listAttendance(date) {
  const result = await apiRequest(`/attendance?date=${encodeURIComponent(date)}`);
  return result.data?.records ?? [];
}

export async function listAttendanceRange(startDate, endDate) {
  const params = new URLSearchParams({ startDate, endDate });
  const result = await apiRequest(`/attendance?${params}`);
  return result.data?.days ?? [];
}

export async function updateAttendance(date, childId, status) {
  const result = await apiRequest(`/attendance/${encodeURIComponent(childId)}`, {
    method: 'PUT',
    body: { date, status },
  });
  return result.data?.record;
}

export async function markAttendancePresent(date, childIds) {
  const result = await apiRequest('/attendance/bulk-present', {
    method: 'PUT',
    body: { date, childIds },
  });
  return result.data?.records ?? [];
}
