import { renderIcon } from './icon.js';

const THEME_STORAGE_KEY = 'nursery-theme';
let listenerAttached = false;

function reflectTheme(isDark) {
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.dataset.theme = isDark ? 'dark' : 'light';
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.innerHTML = renderIcon(isDark ? 'sun' : 'moon');
    button.setAttribute('aria-label', isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن');
    button.setAttribute('title', isDark ? 'الوضع الفاتح' : 'الوضع الداكن');
  });
}

export function applySavedTheme() {
  let savedTheme = 'light';
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) ?? 'light';
  } catch {
    // Storage can be unavailable in restricted browser contexts; the in-memory toggle still works.
  }
  reflectTheme(savedTheme === 'dark');
}

export function initializeThemeToggle() {
  applySavedTheme();
  if (listenerAttached) return;
  listenerAttached = true;
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme-toggle]');
    if (!button) return;
    const isDark = !document.documentElement.classList.contains('dark');
    reflectTheme(isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Theme has already changed for this page even if the preference cannot be persisted.
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) reflectTheme(event.newValue === 'dark');
  });
}
