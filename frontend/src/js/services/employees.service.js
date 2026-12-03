import { apiRequest } from './api-client.js';

export async function listEmployees() {
  const result = await apiRequest('/employees');
  return result.data?.employees ?? [];
}

export async function createEmployee({ name, roleTitle, email, hireDate, createAccount = false, initialPassword, permissions }) {
  const result = await apiRequest('/employees', {
    method: 'POST',
    body: {
      name: name.trim(),
      roleTitle: roleTitle.trim(),
      email: email.trim().toLowerCase(),
      hireDate,
      createAccount,
      permissions: { attendance: Boolean(permissions?.attendance), manageTeachers: Boolean(permissions?.manageTeachers) },
      ...(createAccount ? { password: initialPassword } : {}),
    },
  });
  return result.data?.employee;
}

export async function updateEmployee(id, updates) {
  const result = await apiRequest(`/employees/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      name: updates.name.trim(),
      roleTitle: updates.roleTitle.trim(),
      email: updates.email.trim().toLowerCase(),
      hireDate: updates.hireDate,
      createAccount: updates.createAccount === true,
      permissions: { attendance: Boolean(updates.permissions?.attendance), manageTeachers: Boolean(updates.permissions?.manageTeachers) },
      ...(updates.createAccount === true ? { password: updates.accountPassword } : {}),
    },
  });
  return result.data?.employee;
}

export async function deleteEmployee(id) {
  const result = await apiRequest(`/employees/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return result.data?.employee;
}

export async function reactivateEmployee(id) {
  const result = await apiRequest(`/employees/${encodeURIComponent(id)}/reactivate`, { method: 'POST' });
  return result.data?.employee;
}
