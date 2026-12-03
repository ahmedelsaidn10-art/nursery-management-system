import { renderSidebar } from '../components/sidebar.js';
import { renderTopbar } from '../components/topbar.js';
import { initializeThemeToggle } from '../components/theme-toggle.js';
import { logout } from '../services/auth.service.js';

export function renderDashboardLayout({ user, date, summary, activePage = 'dashboard', content }) {
  return `<div class="dashboard-shell">${renderSidebar(activePage, user.role)}<button class="sidebar-overlay" data-sidebar-close aria-label="إغلاق القائمة"></button><main class="main-area">${renderTopbar({ user, date, presentCount: summary?.present, activePage })}<div class="page-content">${content}</div></main></div>`;
}

export function initializeDashboardLayout({ onLogout = logout } = {}) {
  initializeThemeToggle();
  document.querySelectorAll('[data-sidebar-open]').forEach((button) => button.addEventListener('click', () => document.body.classList.add('sidebar-open')));
  document.querySelectorAll('[data-sidebar-close]').forEach((button) => button.addEventListener('click', () => document.body.classList.remove('sidebar-open')));
  document.querySelectorAll('[data-logout]').forEach((button) => button.addEventListener('click', onLogout));
  const notificationButton = document.querySelector('[data-notifications]');
  const notificationPanel = document.querySelector('[data-notification-panel]');
  notificationButton?.addEventListener('click', () => {
    const expanded = notificationButton.getAttribute('aria-expanded') === 'true';
    notificationButton.setAttribute('aria-expanded', String(!expanded));
    notificationPanel.hidden = expanded;
  });
}
