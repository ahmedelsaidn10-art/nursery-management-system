import { renderIcon } from './icon.js';
import { canViewPage } from '../utils/permissions.js';

const links = [
  ['dashboard', 'dashboard', 'لوحة التحكم', '/pages/dashboard.html'],
  ['children', 'child', 'الأطفال', '/pages/children.html'],
  ['classes', 'room', 'الفصول', '/pages/classes.html'],
  ['attendance', 'attendance', 'الحضور والغياب', '/pages/attendance.html'],
  ['teachers', 'school', 'المدرسون', '/pages/teachers.html'],
  ['employees', 'badge', 'الموظفون', '/pages/employees.html'],
  ['reports', 'chart', 'التقارير', '/pages/reports.html'],
];

export function renderSidebar(activePage = 'dashboard', role = 'Admin') {
  const visibleLinks = links.filter(([id]) => canViewPage(role, id)).map(([id, iconName, label, href]) =>
    id === 'teachers' && role === 'Teacher' ? [id, 'user', 'بياناتي', href] : [id, iconName, label, href]);
  return `<aside class="sidebar" id="app-sidebar" aria-label="القائمة الرئيسية">
    <div class="brand">
      <a class="brand-link" href="/pages/dashboard.html" aria-label="روضة براعم الأمل - الرئيسية"><span class="brand-mark">${renderIcon('flower')}</span>
      <span class="brand-copy"><strong>براعم الأمل</strong><small>نظام إدارة الحضانة</small></span></a>
      <button class="sidebar-close icon-button" type="button" data-sidebar-close aria-label="إغلاق القائمة">${renderIcon('close')}</button>
    </div>
    <div class="sidebar-label">القائمة الرئيسية</div>
    <nav class="nav-list">${visibleLinks.map(([id, iconName, label, href]) => `<a class="nav-link ${id === activePage ? 'is-active' : ''}" href="${href}" ${id === activePage ? 'aria-current="page"' : ''}>${renderIcon(iconName)}<span>${label}</span></a>`).join('')}</nav>
    <div class="sidebar-spacer"></div>
    <div class="sidebar-bottom">
      ${canViewPage(role, 'profile') ? `<a class="nav-link" href="/pages/profile.html">${renderIcon('user')}<span>الملف الشخصي</span></a>` : ''}
      <button class="nav-link sidebar-logout" type="button" data-logout>${renderIcon('logout')}<span>تسجيل الخروج</span></button>
    </div>
  </aside>`;
}
