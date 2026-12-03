import { getDashboardData } from '../../services/dashboard.service.js';
import { getCurrentUser } from '../../services/auth.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { escapeHTML } from '../../utils/helpers.js';
import { renderIcon } from '../../components/icon.js';
import { applySavedTheme } from '../../components/theme-toggle.js';

applySavedTheme();

const icon = (name) => renderIcon(name);
const number = (value) => new Intl.NumberFormat('en-US').format(value);

function renderMetric({ iconName, label, value, caption, tone, symbol }) {
  return `<article class="metric-card"><div class="metric-top"><span class="metric-icon ${tone}">${icon(iconName)}</span><span class="metric-kicker">${label}</span><span class="metric-menu">${icon('more')}</span></div><div class="metric-value">${number(value)}<span>${symbol}</span></div><div class="metric-bottom"><span class="metric-note">${caption}</span></div></article>`;
}

function renderClassRows(classes) {
  return classes.map((item) => {
    const percent = Math.round((item.present / item.count) * 100);
    const color = ['teal', 'orange', 'blue', 'purple', 'pink', 'green'].includes(item.color) ? item.color : 'teal';
    return `<div class="class-row"><div class="class-name"><span class="class-dot ${color}"></span><span>${escapeHTML(item.name)}</span></div><div class="class-progress"><span class="progress-track"><i class="${color}" style="width:${Math.min(100, Math.max(0, percent))}%"></i></span><small>${number(item.present)} / ${number(item.count)}</small></div><span class="class-rate">${number(percent)}٪</span></div>`;
  }).join('');
}

function renderAttendanceRows(records) {
  if (!records.length) return '<tr><td colspan="3" class="empty-state">لا توجد نتائج مطابقة للبحث.</td></tr>';
  return records.map((record) => `<tr><td><div class="child-name"><span class="child-initial">${escapeHTML(record.name.slice(0, 1))}</span><strong>${escapeHTML(record.name)}</strong></div></td><td><span class="class-pill">${escapeHTML(record.className)}</span></td><td><span class="status-pill ${record.status === 'Present' ? 'present' : 'absent'}"><i></i>${record.status === 'Present' ? 'حاضر' : 'غائب'}</span></td></tr>`).join('');
}

function renderDashboard(data) {
  const metrics = [
    { iconName: 'child', label: 'إجمالي الأطفال', value: data.summary.children, caption: 'طفل مسجل في الحضانة', tone: 'teal', symbol: '' },
    { iconName: 'checkin', label: 'الحضور اليوم', value: data.summary.present, caption: `${number(data.summary.present)} من إجمالي الأطفال`, tone: 'green', symbol: '' },
    { iconName: 'absent', label: 'الغياب اليوم', value: data.summary.absent, caption: 'وفق سجلات حضور اليوم', tone: 'orange', symbol: '' },
    { iconName: 'room', label: 'الفصول النشطة', value: data.summary.classes, caption: 'فصول مسجلة بالنظام', tone: 'blue', symbol: '' },
  ];
  const recordedWeek = data.week.filter((day) => day.value !== null);
  const weeklyAverage = recordedWeek.length ? Math.round(recordedWeek.reduce((sum, day) => sum + day.value, 0) / recordedWeek.length) : null;
  const content = `<section class="welcome-banner"><div class="welcome-copy"><span class="eyebrow">لوحة متابعة الحضانة</span><h1>أهلًا ${escapeHTML(data.user.name)}، <span>صباح الخير!</span> <span class="wave">✦</span></h1><p>إليك ملخص سريع عن يوم الحضانة. نتمنى لكم يومًا مليئًا بالإنجاز.</p><a class="welcome-link" href="/pages/attendance.html">متابعة الحضور ${icon('arrowLeft')}</a></div><div class="welcome-art" aria-hidden="true"><span class="sun"></span><span class="cloud cloud-one"></span><span class="cloud cloud-two"></span><span class="hill hill-back"></span><span class="hill hill-front"></span><span class="art-flower flower-one">✿</span><span class="art-flower flower-two">✿</span></div></section>
    <section class="metrics-grid" aria-label="إحصائيات الحضانة">${metrics.map(renderMetric).join('')}</section>
    <section class="insights-grid"><article class="panel class-panel"><div class="panel-heading"><div><span class="section-eyebrow">نظرة عامة</span><h2>الحضور حسب الفصل</h2></div><a class="text-link" href="/pages/attendance.html">عرض التفاصيل ${icon('arrowLeft')}</a></div><div class="class-list">${renderClassRows(data.attendanceByClass)}</div><div class="class-panel-footer"><span class="online-dot"></span> تم تحديث البيانات اليوم <strong>${number(data.summary.present)} حاضر</strong></div></article>
      <article class="panel weekly-panel"><div class="panel-heading"><div><span class="section-eyebrow">معدل الحضور</span><h2>ملخص الأسبوع</h2></div></div><div class="weekly-total"><strong>${weeklyAverage === null ? '\u2014' : `${number(weeklyAverage)}%`}</strong><span>متوسط الحضور</span></div><div class="chart" role="img" aria-label="معدل الحضور خلال أيام الأسبوع">${data.week.map((day) => `<div class="chart-column"><span class="chart-value">${day.value === null ? '\u2014' : `${number(day.value)}%`}</span><i style="height:${Math.min(100, Math.max(0, day.value ?? 0))}%"></i><small>${escapeHTML(day.day)}</small></div>`).join('')}</div><div class="chart-baseline"></div></article></section>
    <section class="panel attendance-panel"><div class="panel-heading attendance-heading"><div><span class="section-eyebrow">سجلات اليوم</span><h2>آخر تحديثات الحضور</h2></div><div class="table-actions"><label class="search-box">${icon('search')}<input type="search" data-attendance-search placeholder="ابحث عن طفل أو فصل" aria-label="ابحث عن طفل أو فصل"></label><a class="outline-button" href="/pages/attendance.html">سجل الحضور ${icon('arrowLeft')}</a></div></div><div class="table-wrap"><table><thead><tr><th>اسم الطفل</th><th>الفصل</th><th>حالة الحضور</th></tr></thead><tbody data-attendance-rows>${renderAttendanceRows(data.attendance)}</tbody></table></div><div class="table-footer"><span>عرض ${number(data.attendance.length)} سجلات من بيانات اليوم</span><span class="table-legend"><i class="legend-present"></i> حاضر <i class="legend-absent"></i> غائب</span></div></section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} روضة براعم الأمل</span><span>معًا نصنع بداية جميلة</span></footer>`;
  return renderDashboardLayout({ ...data, content });
}

const app = document.querySelector('#app');
try {
  const [data, user] = await Promise.all([getDashboardData(), getCurrentUser()]);
  data.user = user;
  data.date = new Date(`${data.date}T12:00:00`);
  app.innerHTML = renderDashboard(data);
  initializeDashboardLayout();
  const search = document.querySelector('[data-attendance-search]');
  search?.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase('ar');
    const matches = data.attendance.filter(({ name, className }) => `${name} ${className}`.toLocaleLowerCase('ar').includes(query));
    document.querySelector('[data-attendance-rows]').innerHTML = renderAttendanceRows(matches);
  });
} catch (error) {
  console.error('Could not load dashboard data', error);
  app.innerHTML = '<main class="load-error"><h1>تعذر تحميل لوحة التحكم</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
}
