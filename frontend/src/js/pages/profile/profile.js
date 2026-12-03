import { clearLocalAuthSession, getCurrentUser, logout, updateCurrentUser } from '../../services/auth.service.js';
import { deleteMyAdminAccount, getMyProfile, updateMyProfile } from '../../services/profile.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { escapeHTML } from '../../utils/helpers.js';
import { applySavedTheme } from '../../components/theme-toggle.js';

applySavedTheme();

const app = document.querySelector('#app');
const icon = (name) => renderIcon(name);
const roleNames = { Admin: 'مدير النظام', Employee: 'موظف إداري', Teacher: 'مدرس' };
const formatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'long', year: 'numeric' });

function dateLabel(value) {
  if (!value) return 'غير متاح';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'غير متاح' : formatter.format(date);
}

function detailCard({ iconName, label, value, note = '' }) {
  return `<article class="profile-detail-card"><span class="profile-detail-icon">${icon(iconName)}</span><div class="profile-detail-copy"><span class="profile-detail-label">${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong>${note ? `<small>${escapeHTML(note)}</small>` : ''}</div></article>`;
}

function renderProfile(user) {
  const role = roleNames[user.role] ?? user.role;
  const name = user.name || 'مستخدم';
  const details = [
    { iconName: 'user', label: 'الاسم بالكامل', value: name, note: 'الاسم المسجل في الحساب' },
    { iconName: 'mail', label: 'البريد الإلكتروني', value: user.email, note: 'يُستخدم لتسجيل الدخول' },
    { iconName: 'key', label: 'نوع الحساب', value: role, note: 'الصلاحيات مرتبطة بدور الحساب' },
    { iconName: 'checkin', label: 'حالة الحساب', value: user.isActive ? 'نشط' : 'غير نشط' },
    { iconName: 'calendar', label: 'تاريخ إنشاء الحساب', value: dateLabel(user.createdAt) },
  ];

  return `<section class="profile-page">
    <section class="profile-intro"><div><div class="profile-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>الملف الشخصي</strong></div><span class="profile-eyebrow">حساب المستخدم</span><h1>الملف الشخصي</h1><p>بيانات الحساب المحفوظة في قاعدة البيانات.</p></div><span class="profile-readonly-badge">${icon('edit')} ${user.role === 'Admin' ? 'يمكنك تعديل بياناتك كمدير' : 'عرض فقط'}</span></section>
    <section class="profile-hero"><div class="profile-hero-main"><span class="profile-avatar">${escapeHTML(name.slice(0, 1))}</span><div class="profile-identity"><span class="profile-verified">${icon('checkin')} بيانات الحساب</span><h2>${escapeHTML(name)}</h2><p>${escapeHTML(role)} <span>·</span> روضة براعم الأمل</p><span class="profile-email" dir="ltr">${escapeHTML(user.email)}</span></div></div><div class="profile-status"><span class="profile-status-icon">${icon(user.isActive ? 'check' : 'close')}</span><div><span>حالة الحساب</span><strong>${user.isActive ? 'نشط' : 'غير نشط'}</strong><small>${icon('checkin')} من قاعدة البيانات</small></div></div></section>
    <section class="profile-details-section"><div class="profile-section-heading"><div><span class="profile-eyebrow">بيانات الحساب</span><h2>البيانات المسجلة</h2></div><span class="profile-section-note">${icon('lock')} كلمة المرور لا تُعرض</span></div><div class="profile-details-grid">${details.map(detailCard).join('')}</div></section>
    ${user.role === 'Admin' ? `<form class="profile-editor" data-profile-form><div class="profile-section-heading"><div><span class="profile-eyebrow">إدارة الملف</span><h2>تعديل بيانات المدير</h2></div><span class="profile-section-note">تأكيد كلمة المرور مطلوب لحفظ التغييرات</span></div><div class="profile-editor-grid"><label>الاسم الكامل<input name="name" required minlength="2" maxlength="120" value="${escapeHTML(name)}"></label><label>البريد الإلكتروني<input name="email" type="email" required maxlength="254" dir="ltr" value="${escapeHTML(user.email)}"></label><label>كلمة المرور الحالية<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>كلمة المرور الجديدة <small>(اختياري)</small><input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128"></label><label>تأكيد كلمة المرور الجديدة<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128"></label></div><div class="profile-editor-footer"><span data-profile-message role="status" aria-live="polite"></span><button type="submit">${icon('check')} حفظ البيانات</button></div></form>` : ''}
    ${user.role === 'Admin' ? `<section class="profile-danger-zone"><div><span class="profile-danger-eyebrow">إجراء نهائي</span><h2>حذف حساب المدير</h2><p>سيُحذف الحساب نهائيًا، وتظل سجلات الحضور والملاحظات محفوظة بدون ربطها بهذا الحساب. بعدها سيفتح تسجيل مدير جديد باستخدام كود التفعيل.</p></div><button type="button" data-open-delete-account>${icon('trash')} حذف الحساب نهائيًا</button></section><div class="profile-logout-modal" data-delete-account-modal hidden><section class="profile-logout-dialog profile-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-delete-title"><span class="profile-logout-icon">${icon('trash')}</span><h2 id="profile-delete-title">تأكيد حذف حساب المدير</h2><p>لن يمكن تسجيل الدخول بهذا الحساب بعد الحذف. ستبقى سجلات الحضانة محفوظة، ويمكن إنشاء حساب مدير جديد بكود التفعيل.</p><form class="profile-delete-form" data-delete-account-form><label>كلمة المرور الحالية<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>اكتب «حذف حسابي» للتأكيد<input name="confirmation" autocomplete="off" required></label><span class="profile-delete-message" data-delete-message role="status" aria-live="polite"></span><div><button class="profile-logout-confirm" type="submit">${icon('trash')} حذف نهائيًا</button><button class="profile-logout-cancel" type="button" data-cancel-delete-account>إلغاء</button></div></form></section></div>` : ''}
    <section class="profile-last-login"><span class="profile-last-login-icon">${icon('calendar')}</span><div><strong>آخر دخول مسجل</strong><span>تُعرض هذه المعلومة عند توفرها من النظام.</span></div><span class="profile-last-login-value">غير متاح</span></section>
    <div class="profile-logout-modal" data-logout-modal hidden><section class="profile-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-logout-title"><span class="profile-logout-icon">${icon('logout')}</span><h2 id="profile-logout-title">تأكيد تسجيل الخروج</h2><p>هل تريد تسجيل الخروج من حسابك الحالي وإنهاء الجلسة؟</p><div><button class="profile-logout-confirm" type="button" data-confirm-logout>${icon('logout')} نعم، تسجيل الخروج</button><button class="profile-logout-cancel" type="button" data-cancel-logout>إلغاء</button></div></section></div>
  </section>`;
}

function renderPage(user) {
  app.innerHTML = renderDashboardLayout({
    user,
    date: new Date(),
    activePage: 'profile',
    content: renderProfile(user),
  });
  initializeProfilePage();
}

function initializeProfilePage() {
  const modal = document.querySelector('[data-logout-modal]');
  const closeModal = () => {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  };

  initializeDashboardLayout({ onLogout: () => { modal.hidden = false; document.body.classList.add('modal-open'); modal.querySelector('[data-confirm-logout]').focus(); } });
  document.querySelector('[data-profile-form]')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = form.querySelector('[data-profile-message]');
    const submit = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form).entries());

    if (values.newPassword && values.newPassword !== values.confirmPassword) {
      message.textContent = 'تأكيد كلمة المرور الجديدة غير مطابق.';
      form.elements.confirmPassword.focus();
      return;
    }
    if (values.newPassword && values.newPassword.length < 8) {
      message.textContent = 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.';
      form.elements.newPassword.focus();
      return;
    }

    submit.disabled = true;
    message.textContent = 'جارٍ حفظ التغييرات…';
    try {
      const updated = await updateMyProfile({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      currentUser = updateCurrentUser(updated, currentUser);
      renderPage(currentUser);
    } catch (error) {
      message.textContent = error.message || 'تعذر حفظ بيانات الملف الشخصي.';
    } finally {
      submit.disabled = false;
    }
  });

  const deleteModal = document.querySelector('[data-delete-account-modal]');
  const deleteForm = document.querySelector('[data-delete-account-form]');
  const closeDeleteModal = () => {
    if (!deleteModal) return;
    deleteModal.hidden = true;
    document.body.classList.remove('modal-open');
    deleteForm?.reset();
    const message = deleteForm?.querySelector('[data-delete-message]');
    if (message) message.textContent = '';
  };

  document.querySelector('[data-open-delete-account]')?.addEventListener('click', () => {
    deleteModal.hidden = false;
    document.body.classList.add('modal-open');
    deleteForm.elements.currentPassword.focus();
  });
  document.querySelector('[data-cancel-delete-account]')?.addEventListener('click', closeDeleteModal);
  deleteModal?.addEventListener('click', (event) => {
    if (event.target === deleteModal) closeDeleteModal();
  });
  deleteForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(deleteForm).entries());
    const message = deleteForm.querySelector('[data-delete-message]');
    const submit = deleteForm.querySelector('button[type="submit"]');
    if (values.confirmation.trim() !== 'حذف حسابي') {
      message.textContent = 'اكتب «حذف حسابي» كما هي لتأكيد الحذف.';
      deleteForm.elements.confirmation.focus();
      return;
    }

    submit.disabled = true;
    message.textContent = 'جارٍ حذف الحساب...';
    try {
      await deleteMyAdminAccount({ currentPassword: values.currentPassword });
      clearLocalAuthSession();
      window.location.replace('/pages/register.html');
    } catch (error) {
      message.textContent = error.message || 'تعذر حذف حساب المدير.';
      submit.disabled = false;
    }
  });

  document.querySelector('[data-cancel-logout]').addEventListener('click', closeModal);
  document.querySelector('[data-confirm-logout]').addEventListener('click', logout);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !modal.hidden) closeModal(); }, { once: true });
}

let currentUser;

try {
  await getCurrentUser();
  currentUser = await getMyProfile();
  renderPage(currentUser);
} catch (error) {
  console.error('Could not load profile page', error);
  app.innerHTML = '<main class="load-error"><h1>تعذر تحميل الملف الشخصي</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
}
