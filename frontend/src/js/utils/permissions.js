import { USER_ROLES } from './constants.js';

const pageAccess = {
  [USER_ROLES.ADMIN]: ['dashboard', 'employees', 'teachers', 'children', 'classes', 'attendance', 'reports', 'profile'],
  [USER_ROLES.EMPLOYEE]: ['dashboard', 'employees', 'teachers', 'children', 'classes', 'attendance', 'profile'],
  [USER_ROLES.TEACHER]: ['dashboard', 'teachers', 'children', 'classes', 'attendance', 'profile'],
};

export function normalizeRole(role) {
  if (Object.values(USER_ROLES).includes(role)) return role;
  if (typeof role !== 'string') return null;
  const normalized = role.toLowerCase();
  if (normalized === 'admin' || /مدير/.test(role)) return USER_ROLES.ADMIN;
  if (normalized === 'teacher' || /معلم|معلمة/.test(role)) return USER_ROLES.TEACHER;
  if (normalized === 'employee' || /موظف/.test(role)) return USER_ROLES.EMPLOYEE;
  return null;
}

export function canViewPage(role, page) {
  return (pageAccess[normalizeRole(role)] ?? []).includes(page);
}

export function canManageEmployees(role) {
  return normalizeRole(role) === USER_ROLES.ADMIN;
}

export function canManageTeachers(role, granted = false) {
  const normalized = normalizeRole(role);
  return normalized === USER_ROLES.ADMIN || (normalized === USER_ROLES.EMPLOYEE && granted === true);
}

export function canManageTeacherAccounts(role) {
  return normalizeRole(role) === USER_ROLES.ADMIN;
}

export function canManageChildren(role) {
  const normalized = normalizeRole(role);
  return normalized === USER_ROLES.ADMIN || normalized === USER_ROLES.EMPLOYEE;
}

export function canManageClasses(role) {
  return normalizeRole(role) === USER_ROLES.ADMIN;
}
