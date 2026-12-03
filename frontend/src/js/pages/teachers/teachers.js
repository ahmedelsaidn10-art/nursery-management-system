import { getCurrentUser } from '../../services/auth.service.js';
import { createTeacher, deleteTeacher, deleteTeacherAccount, getMyTeacherProfile, listTeachers, saveTeacherAccount, updateTeacher } from '../../services/teachers.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { canManageTeacherAccounts, canManageTeachers, canViewPage, normalizeRole } from '../../utils/permissions.js';
import { escapeHTML } from '../../utils/helpers.js';
import { applySavedTheme } from '../../components/theme-toggle.js';

applySavedTheme();

const app = document.querySelector('#app');
const icon = (name, className = '') => renderIcon(name, className);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const colors = ['teal', 'orange', 'blue', 'purple', 'pink', 'teal'];
const state = { user: null, role: null, teachers: [], query: '', filter: 'all', sort: 'newest', editingId: null, deletingId: null, accountId: null, returnFocus: null, toastTimer: null };

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'long', year: 'numeric' }).format(date);
}

function teacherCard(teacher, index) {
  const hasAccount = teacher.accountStatus === 'active';
  const accountLabel = teacher.accountStatus === 'active' ? 'حساب مفعل' : teacher.accountStatus === 'inactive' ? 'الحساب معطل' : 'لا يوجد حساب';
  const management = canManageTeachers(state.role, state.user?.canManageTeachers) ? `<div class="teacher-actions"><button type="button" class="teacher-action edit" data-action="edit" data-id="${escapeHTML(teacher.id)}">${icon('edit')}<span>تعديل</span></button><button type="button" class="teacher-action delete" data-action="delete" data-id="${escapeHTML(teacher.id)}">${icon('trash')}<span>حذف</span></button></div>` : '';
  const accountButton = canManageTeacherAccounts(state.role) ? `<button type="button" class="teacher-account-action" data-action="account" data-id="${escapeHTML(teacher.id)}">${icon('key')}<span>إدارة الحساب والصلاحيات</span></button>` : '';
  return `<article class="teacher-card"><div class="teacher-card-heading"><div class="teacher-identity"><span class="teacher-avatar ${colors[index % colors.length]}" aria-hidden="true">${escapeHTML((teacher.name || '?').trim().charAt(0))}</span><div class="teacher-title"><h3>${escapeHTML(teacher.name)}</h3></div></div><span class="teacher-status-dot ${hasAccount ? 'active' : ''}" title="${escapeHTML(accountLabel)}"></span></div><div class="teacher-details"><div class="teacher-detail">${icon('mail')}<a dir="ltr" href="mailto:${escapeHTML(teacher.email)}">${escapeHTML(teacher.email)}</a></div><div class="teacher-detail">${icon('calendar')}<span>تاريخ التعيين: <strong>${escapeHTML(formatDate(teacher.hireDate))}</strong></span></div><div class="teacher-account-status"><span>حالة الدخول</span><span class="teacher-badge ${hasAccount ? 'active' : ''}"><i></i>${escapeHTML(accountLabel)}</span></div></div><div class="teacher-card-footer">${management}${accountButton}</div></article>`;
}

function getVisibleTeachers() {
  const query = state.query.trim().toLocaleLowerCase('ar');
  const result = state.teachers.filter((teacher) => {
    const matches = `${teacher.name} ${teacher.email} ${teacher.classroom}`.toLocaleLowerCase('ar').includes(query);
    const filterMatches = state.filter === 'active' ? teacher.accountStatus === 'active' : state.filter === 'none' ? teacher.accountStatus !== 'active' : true;
    return matches && filterMatches;
  });
  result.sort((a, b) => state.sort === 'name' ? a.name.localeCompare(b.name, 'ar') : state.sort === 'oldest' ? a.hireDate.localeCompare(b.hireDate) : b.hireDate.localeCompare(a.hireDate));
  return result;
}

function renderCards() {
  const teachers = getVisibleTeachers();
  document.querySelector('[data-total-count]').textContent = number(state.teachers.length);
  document.querySelector('[data-result-count]').textContent = number(teachers.length);
  const grid = document.querySelector('[data-teacher-grid]');
  const empty = document.querySelector('[data-teacher-empty]');
  grid.innerHTML = teachers.map(teacherCard).join('');
  grid.hidden = teachers.length === 0;
  empty.hidden = teachers.length !== 0;
}

function renderMyTeacherProfile(teacher) {
  const rooms = teacher.classrooms ?? [];
  const classroomCards = rooms.length ? rooms.map((room) => `<article class="teacher-own-class"><span>${icon('school')}</span><div><h3>${escapeHTML(room.name)}</h3><p>${escapeHTML(room.stage)}</p><small>\u0627\u0644\u0633\u0639\u0629: ${number(room.capacity)}</small></div></article>`).join('') : '<p class="teacher-notice">\u0644\u0627 \u062a\u0648\u062c\u062f \u0641\u0635\u0648\u0644 \u0645\u0633\u0646\u062f\u0629 \u0625\u0644\u064a\u0643 \u062d\u0627\u0644\u064a\u064b\u0627.</p>';
  document.querySelector('[data-my-teacher]').innerHTML = `<section class="teachers-intro"><div><div class="teachers-breadcrumb">\u0645\u0633\u0627\u062d\u0629 \u0627\u0644\u0645\u062f\u0631\u0633 ${icon('chevronLeft')} <strong>\u0628\u064a\u0627\u0646\u0627\u062a\u064a</strong></div><h1>\u0628\u064a\u0627\u0646\u0627\u062a\u064a \u0648\u0641\u0635\u0648\u0644\u064a</h1><p>\u062a\u0638\u0647\u0631 \u0647\u0646\u0627 \u0628\u064a\u0627\u0646\u0627\u062a \u062d\u0633\u0627\u0628\u0643 \u0648\u0627\u0644\u0641\u0635\u0648\u0644 \u0627\u0644\u0645\u0633\u0646\u062f\u0629 \u0625\u0644\u064a\u0643 \u0641\u0642\u0637.</p></div></section><section class="teacher-own-profile"><span class="teacher-avatar teacher-profile-initial teal" aria-hidden="true">${escapeHTML((teacher.name || '?').trim().charAt(0))}</span><div><span class="section-eyebrow">\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0648\u0638\u064a\u0641\u064a</span><h2>${escapeHTML(teacher.name)}</h2><a dir="ltr" href="mailto:${escapeHTML(teacher.email)}">${escapeHTML(teacher.email)}</a><p>\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u062a\u0639\u064a\u064a\u0646: <strong>${escapeHTML(formatDate(teacher.hireDate))}</strong></p></div></section><section class="teachers-section"><div class="teachers-section-heading"><div><span class="section-eyebrow">\u0627\u0644\u062a\u0648\u0632\u064a\u0639 \u0627\u0644\u062d\u0627\u0644\u064a</span><h2>\u0627\u0644\u0641\u0635\u0648\u0644 \u0627\u0644\u0645\u0633\u0646\u062f\u0629 \u0625\u0644\u064a\u0643 <span class="teacher-result-count">${number(rooms.length)}</span></h2></div></div><div class="teacher-own-classes">${classroomCards}</div></section>`;
}
function pageContent() {
  const manager = canManageTeachers(state.role, state.user?.canManageTeachers);
  const accountManager = canManageTeacherAccounts(state.role);
  return `<div class="teachers-page">
    <section class="teachers-intro"><div><div class="teachers-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>المدرسون</strong></div><h1>إدارة المدرسين</h1><p>إدارة بيانات المدرسين ومتابعة حسابات الدخول الخاصة بهم.</p></div><div class="teachers-date">${icon('calendar')}<span>${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</span></div></section>
    <section class="teacher-summary"><span class="teacher-summary-icon">${icon('school')}</span><div><span>إجمالي المدرسين</span><strong data-total-count>0</strong></div><small>سجلات فريق التدريس</small></section>
    <section class="teachers-section"><div class="teachers-section-heading"><div><span class="section-eyebrow">فريق التدريس</span><h2>جميع المدرسين <span class="teacher-result-count" data-result-count>0</span></h2></div>${manager ? `<button class="teacher-primary-button" type="button" data-open-add>${icon('plus')}<span>إضافة مدرس جديد</span></button>` : ''}</div>
      <div class="teacher-toolbar"><label class="teacher-search">${icon('search')}<input data-search type="search" placeholder="ابحث بالاسم أو البريد الإلكتروني أو الفصل" aria-label="البحث عن مدرس"></label><label class="teacher-sort-wrap"><span class="sr-only">ترتيب المدرسين</span><select data-sort aria-label="ترتيب المدرسين"><option value="newest">الأحدث تعيينًا</option><option value="oldest">الأقدم تعيينًا</option><option value="name">الاسم: أ إلى ي</option></select>${icon('expand')}</label><button class="teacher-reset" type="button" data-reset aria-label="إعادة تعيين البحث والفرز">${icon('refresh')}</button></div>
      <div class="teacher-filter-row" role="group" aria-label="تصفية المدرسين حسب حالة الحساب"><button type="button" class="teacher-filter is-active" data-filter="all">الكل</button><button type="button" class="teacher-filter" data-filter="active">لديهم حساب</button><button type="button" class="teacher-filter" data-filter="none">بدون حساب</button></div>
      ${state.role === 'Employee' && !state.user?.canManageTeachers ? `<div class="teacher-notice">${icon('info')}<span>\u064a\u0645\u0643\u0646\u0643 \u0627\u0633\u062a\u0639\u0631\u0627\u0636 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646 \u0641\u0642\u0637. \u0644\u0645 \u064a\u0645\u0646\u062d\u0643 \u0627\u0644\u0645\u062f\u064a\u0631 \u0635\u0644\u0627\u062d\u064a\u0629 \u0625\u062f\u0627\u0631\u0629 \u0633\u062c\u0644\u0627\u062a\u0647\u0645.</span></div>` : ''}
      <div class="teachers-grid" data-teacher-grid></div><div class="teachers-empty" data-teacher-empty hidden><span>${icon('search')}</span><h3>لا توجد نتائج مطابقة</h3><p>جرّب تغيير كلمات البحث أو الفلتر.</p><button type="button" data-clear-search>عرض كل المدرسين</button></div>
    </section>
    ${manager ? teacherFormModal(accountManager) + deleteModal() : ''}${accountManager ? accountModal() : ''}
    <div class="teacher-toast" data-toast role="status" aria-live="polite"><span data-toast-icon>${icon('check')}</span><span data-toast-message></span></div>
  </div>`;
}

function teacherFormModal(allowAccountCreation) {
  return `<div class="teacher-modal" data-teacher-modal hidden><section class="teacher-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-modal-title"><header><div><span class="teacher-modal-eyebrow">بيانات الفريق</span><h2 id="teacher-modal-title">إضافة مدرس جديد</h2></div><button class="teacher-modal-close" type="button" data-close-teacher aria-label="إغلاق">${icon('close')}</button></header><form data-teacher-form novalidate><input type="hidden" name="id"><div class="teacher-form-grid"><label class="teacher-field"><span>الاسم الكامل <b>*</b></span><input name="name" required maxlength="120" placeholder="اكتب اسم المدرس"><small data-error="name"></small></label><label class="teacher-field"><span>البريد الإلكتروني <b>*</b></span><input name="email" type="email" dir="ltr" required maxlength="160" placeholder="name@rawda-system.sa"><small data-error="email"></small></label><label class="teacher-field"><span>تاريخ التعيين <b>*</b></span><input name="hireDate" type="date" required><small data-error="hireDate"></small></label></div>${allowAccountCreation ? `<label class="account-enable teacher-create-account"><input type="checkbox" name="createAccount" data-create-account><span><strong>إنشاء حساب دخول للمدرس الآن</strong><small>يمكنك تركه بدون حساب وإنشاؤه لاحقًا.</small></span></label><label class="teacher-field teacher-create-password" data-create-password hidden><span>كلمة المرور الأولية <b>*</b></span><input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="8 أحرف على الأقل"><small data-error="password">سيتم حفظ كلمة المرور كهاش في الخادم.</small></label>` : ''}<p class="teacher-form-note">إسناد المدرس إلى الفصول يتم من صفحة إدارة الفصول.</p><footer><button type="button" class="teacher-secondary-button" data-cancel-teacher>إلغاء</button><button type="submit" class="teacher-primary-button" data-submit-teacher>${icon('check')}<span>حفظ المدرس</span></button></footer></form></section></div>`;
}

function accountModal() {
  return `<div class="teacher-modal" data-account-modal hidden><section class="teacher-dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-modal-title"><header><div><span class="teacher-modal-eyebrow">إدارة الوصول</span><h2 id="account-modal-title">حساب المدرس والصلاحيات</h2></div><button class="teacher-modal-close" type="button" data-close-account aria-label="إغلاق">${icon('close')}</button></header><form data-account-form><div class="account-teacher-name" data-account-teacher></div><label class="account-enable"><input type="checkbox" name="enabled"><span><strong>تفعيل حساب دخول للمدرس</strong><small>يمكن إيقاف الحساب لاحقًا مع الاحتفاظ ببيانات المدرس.</small></span></label><div class="account-credentials" data-account-credentials><label class="teacher-field"><span>البريد الإلكتروني لتسجيل الدخول</span><input name="email" type="email" dir="ltr" readonly autocomplete="username"><small>يُستخدم البريد المسجل في بيانات المدرس.</small></label><label class="teacher-field"><span>كلمة مرور الحساب</span><input name="password" type="password" autocomplete="new-password" minlength="8" placeholder="8 أحرف على الأقل"><small>مطلوبة لإنشاء الحساب، والخادم يحفظها كهاش.</small></label></div><fieldset class="permission-list"><legend>الصلاحيات الممنوحة</legend><label><input type="checkbox" name="attendance"><span><strong>تسجيل الحضور والغياب</strong><small>للفصول المسندة إلى المدرس.</small></span></label></fieldset><footer class="account-footer"><button type="button" class="teacher-danger-text" data-delete-account>تعطيل حساب الدخول</button><span class="footer-spacer"></span><button type="button" class="teacher-secondary-button" data-cancel-account>إلغاء</button><button type="submit" class="teacher-primary-button">${icon('check')}<span>حفظ الصلاحيات</span></button></footer></form></section></div>`;
}

function deleteModal() {
  return `<div class="teacher-modal" data-delete-modal hidden><section class="teacher-dialog teacher-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-teacher-title"><span class="delete-icon">${icon('trash')}</span><h2 id="delete-teacher-title">حذف سجل المدرس؟</h2><p data-delete-copy></p><div><button type="button" class="teacher-secondary-button" data-cancel-delete>تراجع وإلغاء</button><button type="button" class="teacher-delete-button" data-confirm-delete>تأكيد الحذف</button></div></section></div>`;
}

function showToast(message, error = false) {
  const toast = document.querySelector('[data-toast]');
  toast.querySelector('[data-toast-message]').textContent = message;
  toast.classList.toggle('error', error);
  toast.classList.add('visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
}

function requestErrorMessage(error, fallback) {
  const labels = { name: 'الاسم', email: 'البريد الإلكتروني', hireDate: 'تاريخ التعيين', password: 'كلمة المرور' };
  const details = Object.entries(error.payload?.errors ?? {})
    .map(([field, message]) => `${labels[field] ?? field}: ${message}`)
    .join(' · ');
  return details || error.message || fallback;
}

function openTeacherModal(mode, teacher, trigger) {
  state.editingId = teacher?.id ?? null;
  state.returnFocus = trigger;
  const modal = document.querySelector('[data-teacher-modal]');
  const form = modal.querySelector('[data-teacher-form]');
  form.reset();
  form.elements.namedItem('id').value = teacher?.id ?? '';
  for (const key of ['name', 'email', 'hireDate']) form.elements.namedItem(key).value = teacher?.[key] ?? '';
  const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  form.elements.namedItem('hireDate').max = localToday;
  const accountToggle = form.elements.namedItem('createAccount');
  const passwordInput = form.elements.namedItem('password');
  if (accountToggle) { accountToggle.checked = false; accountToggle.disabled = mode === 'edit'; }
  if (passwordInput) { passwordInput.value = ''; passwordInput.required = false; }
  const passwordField = form.querySelector('[data-create-password]');
  if (passwordField) passwordField.hidden = true;
  form.querySelector('.teacher-create-account')?.toggleAttribute('hidden', mode === 'edit');
  form.querySelectorAll('[data-error]').forEach((node) => { node.textContent = ''; });
  modal.querySelector('#teacher-modal-title').textContent = mode === 'edit' ? 'تعديل بيانات المدرس' : 'إضافة مدرس جديد';
  modal.querySelector('[data-submit-teacher] span').textContent = mode === 'edit' ? 'حفظ التعديلات' : 'حفظ المدرس';
  modal.hidden = false;
  document.body.classList.add('modal-open');
  form.elements.namedItem('name').focus();
}

function closeModal(selector) {
  const modal = document.querySelector(selector);
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (![...document.querySelectorAll('.teacher-modal')].some((item) => !item.hidden)) document.body.classList.remove('modal-open');
  if (state.returnFocus?.isConnected) state.returnFocus.focus();
}

function validateTeacherForm(form, values) {
  let valid = true;
  const rules = { name: ['اكتب اسم المدرس بالكامل.', (v) => v.trim().length >= 2], email: ['اكتب بريدًا إلكترونيًا صحيحًا.', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)], hireDate: ['حدد تاريخ التعيين.', (v) => Boolean(v)] };
  if (form.elements.namedItem('createAccount')?.checked) {
    rules.password = ['أدخل كلمة مرور من 8 أحرف على الأقل.', (v) => v.length >= 8 && v.length <= 128];
  }
  for (const [name, [message, check]] of Object.entries(rules)) {
    const input = form.elements.namedItem(name);
    const error = form.querySelector(`[data-error="${name}"]`);
    const okay = check(String(values[name] ?? ''));
    error.textContent = okay ? '' : message;
    input.toggleAttribute('aria-invalid', !okay);
    valid &&= okay;
  }
  return valid;
}

function initializePage() {
  initializeDashboardLayout();
  const search = document.querySelector('[data-search]');
  search.addEventListener('input', () => { state.query = search.value; renderCards(); });
  document.querySelector('[data-sort]').addEventListener('change', (event) => { state.sort = event.target.value; renderCards(); });
  document.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('is-active', item === button));
    renderCards();
  }));
  document.querySelector('[data-reset]').addEventListener('click', () => {
    state.query = ''; state.filter = 'all'; state.sort = 'newest'; search.value = ''; document.querySelector('[data-sort]').value = state.sort;
    document.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('is-active', item.dataset.filter === 'all'));
    renderCards(); search.focus();
  });
  document.querySelector('[data-clear-search]').addEventListener('click', () => { state.query = ''; state.filter = 'all'; search.value = ''; document.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('is-active', item.dataset.filter === 'all')); renderCards(); search.focus(); });
  document.querySelector('[data-teacher-grid]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const teacher = state.teachers.find((item) => String(item.id) === button.dataset.id);
    if (!teacher) return;
    if (button.dataset.action === 'edit' && canManageTeachers(state.role, state.user?.canManageTeachers)) openTeacherModal('edit', teacher, button);
    if (button.dataset.action === 'delete' && canManageTeachers(state.role, state.user?.canManageTeachers)) {
      state.deletingId = teacher.id; state.returnFocus = button;
      document.querySelector('[data-delete-copy]').textContent = `هل أنت متأكد من حذف سجل المدرس (${teacher.name})؟ قد تتأثر ارتباطات الفصول، وسيتطلب الباك إند معالجة السجلات المرتبطة.`;
      document.querySelector('[data-delete-modal]').hidden = false; document.body.classList.add('modal-open');
    }
    if (button.dataset.action === 'account' && canManageTeacherAccounts(state.role)) openAccountModal(teacher, button);
  });
  if (canManageTeachers(state.role, state.user?.canManageTeachers)) initializeTeacherControls();
  if (canManageTeacherAccounts(state.role)) initializeAccountControls();
}

function initializeTeacherControls() {
  const modal = document.querySelector('[data-teacher-modal]');
  const form = modal.querySelector('[data-teacher-form]');
  document.querySelector('[data-open-add]').addEventListener('click', (event) => openTeacherModal('add', null, event.currentTarget));
  modal.querySelector('[data-close-teacher]').addEventListener('click', () => closeModal('[data-teacher-modal]'));
  modal.querySelector('[data-cancel-teacher]').addEventListener('click', () => closeModal('[data-teacher-modal]'));
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal('[data-teacher-modal]'); });
  const accountToggle = form.elements.namedItem('createAccount');
  accountToggle?.addEventListener('change', (event) => {
    const enabled = event.target.checked;
    form.querySelector('[data-create-password]').hidden = !enabled;
    form.elements.namedItem('password').required = enabled;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!canManageTeachers(state.role, state.user?.canManageTeachers)) return;
    const values = Object.fromEntries(new FormData(form).entries());
    if (!validateTeacherForm(form, values)) return;
    const submit = form.querySelector('[data-submit-teacher]'); submit.disabled = true;
    try {
      if (values.id) { await updateTeacher(values.id, values); showToast('تم تحديث بيانات المدرس.'); }
      else { await createTeacher({ ...values, createAccount: Boolean(form.elements.namedItem('createAccount')?.checked) }); showToast('تمت إضافة المدرس.'); }
      state.teachers = await listTeachers(); renderCards(); closeModal('[data-teacher-modal]');
    } catch (error) { console.error('Could not save teacher', error); showToast(requestErrorMessage(error, 'تعذر حفظ بيانات المدرس. حاول مرة أخرى.'), true); }
    finally { submit.disabled = false; }
  });
  const deleteModalElement = document.querySelector('[data-delete-modal]');
  deleteModalElement.querySelector('[data-cancel-delete]').addEventListener('click', () => closeModal('[data-delete-modal]'));
  deleteModalElement.addEventListener('click', (event) => { if (event.target === deleteModalElement) closeModal('[data-delete-modal]'); });
  deleteModalElement.querySelector('[data-confirm-delete]').addEventListener('click', async (event) => {
    if (!state.deletingId || !canManageTeachers(state.role, state.user?.canManageTeachers)) return;
    event.currentTarget.disabled = true;
    try { await deleteTeacher(state.deletingId); state.teachers = await listTeachers(); renderCards(); closeModal('[data-delete-modal]'); showToast('تم حذف سجل المدرس.'); }
    catch (error) { console.error('Could not delete teacher', error); showToast(error.message || 'تعذر حذف المدرس.', true); }
    finally { event.currentTarget.disabled = false; state.deletingId = null; }
  });
}

function openAccountModal(teacher, trigger) {
  state.accountId = teacher.id; state.returnFocus = trigger;
  const modal = document.querySelector('[data-account-modal]'); const form = modal.querySelector('[data-account-form]');
  form.reset();
  modal.querySelector('[data-account-teacher]').textContent = teacher.name;
  form.elements.namedItem('enabled').checked = teacher.accountStatus === 'active';
  const passwordInput = form.elements.namedItem('password');
  passwordInput.value = '';
  passwordInput.required = false;
  passwordInput.hidden = teacher.hasAccount;
  form.elements.namedItem('email').value = teacher.email;
  form.elements.namedItem('attendance').checked = Boolean(teacher.permissions?.attendance);
  modal.querySelector('[data-account-credentials]').hidden = !form.elements.namedItem('enabled').checked;
  modal.querySelector('[data-delete-account]').hidden = !teacher.hasAccount;
  modal.hidden = false; document.body.classList.add('modal-open'); form.elements.namedItem('enabled').focus();
}

function initializeAccountControls() {
  const modal = document.querySelector('[data-account-modal]'); const form = modal.querySelector('[data-account-form]');
  const close = () => closeModal('[data-account-modal]');
  modal.querySelector('[data-close-account]').addEventListener('click', close);
  modal.querySelector('[data-cancel-account]').addEventListener('click', close);
  modal.addEventListener('click', (event) => { if (event.target === modal) close(); });
  form.elements.namedItem('enabled').addEventListener('change', (event) => {
    modal.querySelector('[data-account-credentials]').hidden = !event.target.checked;
    const isNewAccount = !state.teachers.find((item) => item.id === state.accountId)?.hasAccount;
    form.elements.namedItem('password').required = event.target.checked && isNewAccount;
    form.elements.namedItem('password').hidden = !isNewAccount;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!canManageTeacherAccounts(state.role) || !state.accountId) return;
    const enabled = form.elements.namedItem('enabled').checked;
    try {
      await saveTeacherAccount(state.accountId, { enabled, password: form.elements.namedItem('password').value, permissions: { attendance: form.elements.namedItem('attendance').checked } });
      state.teachers = await listTeachers(); renderCards(); close(); showToast('تم حفظ حساب المدرس وصلاحياته.');
    } catch (error) { console.error('Could not save teacher account', error); showToast(requestErrorMessage(error, 'تعذر حفظ إعدادات الحساب.'), true); }
  });
  modal.querySelector('[data-delete-account]').addEventListener('click', async () => {
    if (!canManageTeacherAccounts(state.role) || !state.accountId) return;
    const teacher = state.teachers.find((item) => item.id === state.accountId);
    if (!teacher || !teacher.hasAccount || teacher.accountStatus !== 'active') { showToast('لا يوجد حساب دخول لتعطيله.', true); return; }
    try { await deleteTeacherAccount(state.accountId); state.teachers = await listTeachers(); renderCards(); close(); showToast('تم تعطيل حساب الدخول مع الاحتفاظ ببيانات المدرس.'); }
    catch (error) { console.error('Could not disable teacher account', error); showToast(error.message || 'تعذر تعطيل حساب الدخول.', true); }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.teacher-modal:not([hidden])').forEach((modal) => closeModal(`[data-${modal.dataset.teacherModal !== undefined ? 'teacher' : modal.dataset.accountModal !== undefined ? 'account' : 'delete'}-modal]`));
});

async function loadPage() {
  try {
    state.user = await getCurrentUser(); state.role = normalizeRole(state.user.role);
    const today = new Date().toISOString().slice(0, 10);
    const allowed = canViewPage(state.role, 'teachers');
    const content = allowed ? (state.role === 'Teacher' ? '<div class="teachers-page" data-my-teacher></div>' : pageContent()) : `<section class="teachers-access-denied"><span>${icon('lock')}</span><h1>لا تملك صلاحية الوصول إلى هذه الصفحة</h1><p>الصفحة متاحة للمدير والموظف.</p><a href="/pages/dashboard.html">العودة إلى لوحة التحكم ${icon('arrowLeft')}</a></section>`;
    app.innerHTML = renderDashboardLayout({ user: state.user, date: today, activePage: 'teachers', content });
    initializeDashboardLayout();
    if (!allowed) return;
    if (state.role === 'Teacher') {
      renderMyTeacherProfile(await getMyTeacherProfile());
      return;
    }
    state.teachers = await listTeachers(); renderCards(); initializePage();
  } catch (error) {
    console.error('Could not load teachers page', error);
    app.innerHTML = '<main class="load-error"><h1>تعذر تحميل صفحة المدرسين</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
  }
}

loadPage();
