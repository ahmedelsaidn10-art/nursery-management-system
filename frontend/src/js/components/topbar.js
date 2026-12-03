import { escapeHTML } from '../utils/helpers.js';
import { renderIcon } from './icon.js';

const pageTitles = {
  dashboard: 'لوحة التحكم',
  children: 'الأطفال',
  classes: 'الفصول الدراسية',
  attendance: 'الحضور والغياب',
  teachers: 'المدرسون',
  employees: 'الموظفون',
  reports: 'التقارير والإحصائيات',
  profile: 'الملف الشخصي',
};

export function renderTopbar({ user, date, presentCount = 0, activePage = 'dashboard' }) {
  const dateValue = date instanceof Date ? date : new Date(`${date}T12:00:00`);
  const formattedDate = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(dateValue);
  const pageTitle = pageTitles[activePage] ?? pageTitles.dashboard;
  return `<header class="topbar">
    <div class="topbar-start"><button class="icon-button menu-toggle" type="button" data-sidebar-open aria-label="فتح القائمة">${renderIcon('menu')}</button><div class="breadcrumb"><span>الرئيسية</span>${renderIcon('chevronLeft')}<strong>${pageTitle}</strong></div></div>
    <div class="topbar-actions"><div class="topbar-date">${renderIcon('calendar')}<span>${formattedDate}</span></div>
      <div class="notification-wrap"><button class="icon-button notification-button" type="button" data-notifications aria-label="الإشعارات" aria-expanded="false">${renderIcon('bell')}${presentCount ? '<i></i>' : ''}</button><div class="notification-popover" data-notification-panel hidden><strong>ملخص اليوم</strong>${presentCount ? `<p>تم تسجيل حضور ${new Intl.NumberFormat('en-US').format(presentCount)} طفلًا حتى الآن.</p><a href="/pages/attendance.html">مراجعة سجل الحضور</a>` : '<p>لا توجد إشعارات جديدة.</p>'}</div></div>
      <button class="icon-button theme-button" type="button" data-theme-toggle aria-label="تغيير المظهر">${renderIcon('moon')}</button>
      <a class="user-chip" href="/pages/profile.html"><span class="user-avatar">${escapeHTML(user.name.slice(0, 1))}</span><span class="user-chip-copy"><strong>${escapeHTML(user.name)}</strong><small>${escapeHTML(user.displayRole ?? user.role)}</small></span>${renderIcon('chevronDown', 'user-chevron')}</a>
    </div>
  </header>`;
}
