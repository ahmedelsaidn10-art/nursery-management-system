import { apiRequest } from './api-client.js';

export async function listTeachers() {
  const result = await apiRequest('/teachers');
  return result.data?.teachers ?? [];
}

export async function getMyTeacherProfile() {
  const result = await apiRequest('/teachers/me');
  return result.data?.teacher;
}

export async function createTeacher({ name, email, hireDate, createAccount = false, password }) {
  const result = await apiRequest('/teachers', {
    method: 'POST',
    body: { name: name.trim(), email: email.trim().toLowerCase(), hireDate, createAccount,
      ...(createAccount ? { password } : {}) },
  });
  return result.data?.teacher;
}

export async function updateTeacher(id, { name, email, hireDate }) {
  const result = await apiRequest(`/teachers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { name: name.trim(), email: email.trim().toLowerCase(), hireDate },
  });
  return result.data?.teacher;
}

export async function deleteTeacher(id) {
  const result = await apiRequest(`/teachers/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return result.data?.teacher;
}

export async function saveTeacherAccount(id, { enabled, permissions, password }) {
  const result = await apiRequest(`/teachers/${encodeURIComponent(id)}/account`, {
    method: 'PATCH',
    body: { enabled, permissions, ...(password ? { password } : {}) },
  });
  return result.data?.teacher;
}

export async function deleteTeacherAccount(id) {
  const result = await apiRequest(`/teachers/${encodeURIComponent(id)}/account`, { method: 'DELETE' });
  return result.data?.teacher;
}
