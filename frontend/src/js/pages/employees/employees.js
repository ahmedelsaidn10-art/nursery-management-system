import { getCurrentUser } from '../../services/auth.service.js';
import { createEmployee, deleteEmployee, listEmployees, reactivateEmployee, updateEmployee } from '../../services/employees.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { canManageEmployees, canViewPage, normalizeRole } from '../../utils/permissions.js';
import { escapeHTML } from '../../utils/helpers.js';
import { applySavedTheme } from '../../components/theme-toggle.js';

applySavedTheme();

const app = document.querySelector('#app');
const icon = (name, className = '') => renderIcon(name, className);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const colors = ['teal', 'blue', 'pink', 'amber', 'purple', 'orange'];
const statusText = { active: 'حساب نشط', no_account: 'بدون حساب دخول', inactive: 'الحساب معطل' };
const state = { user: null, role: null, employees: [], query: '', sort: 'name-asc', editingId: null, deletingId: null, createAccount: false, createAccountForExisting: false, hasLoginAccount: false, returnFocus: null };

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function accountBadge(employee) {
  const active = employee.accountStatus === 'active';
  return `<span class="employee-status ${active ? 'active' : 'pending'}">${icon(active ? 'check' : 'info')}<span>${statusText[employee.accountStatus] ?? statusText.no_account}</span></span>`;
}

function cardTemplate(employee) {
  const color = colors.includes(employee.color) ? employee.color : 'teal';
  const actions = canManageEmployees(state.role) ? `<div class="employee-card-actions"><button type="button" class="employee-action edit" data-action="edit" data-id="${escapeHTML(employee.id)}">${icon('edit')}<span>تعديل</span></button>${employee.isActive ? `<button type="button" class="employee-action delete" data-action="delete" data-id="${escapeHTML(employee.id)}">${icon('trash')}<span>تعطيل</span></button>` : `<button type="button" class="employee-action edit" data-action="reactivate" data-id="${escapeHTML(employee.id)}">${icon('check')}<span>إعادة تفعيل</span></button>`}</div>` : '';
  return `<article class="employee-card"><div class="employee-card-heading"><div class="employee-identity"><span class="employee-avatar ${color}" aria-hidden="true">${escapeHTML((employee.name || '?').trim().charAt(0))}</span><div class="employee-title"><h3>${escapeHTML(employee.name)}</h3><p>${escapeHTML(employee.roleTitle)}</p></div></div><span class="employee-more" aria-hidden="true">${icon('more')}</span></div><div class="employee-details"><div class="employee-detail">${icon('mail')}<a dir="ltr" href="mailto:${escapeHTML(employee.email)}">${escapeHTML(employee.email)}</a></div><div class="employee-detail">${icon('calendar')}<span>تاريخ التعيين: ${escapeHTML(formatDate(employee.hireDate))}</span></div></div><div class="employee-card-footer">${accountBadge(employee)}${actions}</div></article>`;
}

function filteredEmployees() {
  const query = state.query.trim().toLocaleLowerCase('ar');
  const result = state.employees.filter((employee) => `${employee.name} ${employee.email} ${employee.roleTitle}`.toLocaleLowerCase('ar').includes(query));
  if (state.sort === 'name-asc') result.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  if (state.sort === 'date-desc') result.sort((a, b) => b.hireDate.localeCompare(a.hireDate));
  if (state.sort === 'date-asc') result.sort((a, b) => a.hireDate.localeCompare(b.hireDate));
  return result;
}

function renderEmployeeCards() {
  const employees = filteredEmployees();
  const activeCount = state.employees.filter((employee) => employee.accountStatus === 'active').length;
  const pendingCount = state.employees.filter((employee) => employee.accountStatus === 'no_account').length;
  document.querySelector('[data-total-count]').textContent = number(state.employees.length);
  document.querySelector('[data-active-count]').textContent = number(activeCount);
  document.querySelector('[data-pending-count]').textContent = number(pendingCount);
  document.querySelector('[data-result-count]').textContent = number(employees.length);
  const grid = document.querySelector('[data-employee-grid]');
  const emptyState = document.querySelector('[data-employee-empty]');
  grid.innerHTML = employees.map(cardTemplate).join('');
  grid.hidden = employees.length === 0;
  emptyState.hidden = employees.length !== 0;
}

function pageContent() {
  const managementEnabled = canManageEmployees(state.role);
  const viewOnlyNotice = state.role === 'Employee' ? `<div class="employee-notice">${icon('info')}<span>تتصفح بيانات الموظفين بوضع العرض فقط. لا تتوفر لك صلاحية الإضافة أو التعديل أو الحذف.</span></div>` : '';
  return `<div class="employees-page">
    <section class="employees-intro"><div><div class="employees-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>الموظفون</strong></div><h1>إدارة الموظفين</h1><p>عرض وإدارة السجلات المهنية وبيانات حسابات فريق الروضة.</p></div><div class="employees-date">${icon('calendar')}<span>${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</span></div></section>
    <section class="employee-stats" aria-label="ملخص حسابات الموظفين"><article class="employee-stat total">${icon('badge')}<span>إجمالي الموظفين</span><strong data-total-count>0</strong></article><article class="employee-stat active">${icon('checkin')}<span>حسابات نشطة</span><strong data-active-count>0</strong></article><article class="employee-stat pending">${icon('clock')}<span>بدون حساب دخول</span><strong data-pending-count>0</strong></article></section>
    <section class="employees-section"><div class="employees-section-heading"><div><span class="section-eyebrow">فريق الروضة</span><h2>جميع الموظفين <span class="employees-result-count" data-result-count>0</span></h2></div>${managementEnabled ? `<button class="employee-primary-button" type="button" data-open-add>${icon('plus')}<span>إضافة موظف جديد</span></button>` : ''}</div>
      ${viewOnlyNotice}
      <div class="employee-toolbar"><label class="employee-search">${icon('search')}<input data-search type="search" placeholder="ابحث باسم الموظف أو البريد أو المسمى الوظيفي" aria-label="البحث عن موظف"></label><label class="employee-sort-label"><span class="sr-only">ترتيب الموظفين</span><select data-sort aria-label="ترتيب الموظفين"><option value="name-asc">الاسم: أ إلى ي</option><option value="date-desc">الأحدث تعيينًا</option><option value="date-asc">الأقدم تعيينًا</option></select>${icon('expand')}</label><button class="employee-reset-button" type="button" data-reset aria-label="إعادة تعيين البحث والترتيب" title="إعادة تعيين البحث والترتيب">${icon('refresh')}</button></div>
      <div class="employees-grid" data-employee-grid></div><div class="employees-empty" data-employee-empty hidden><span class="empty-icon">${icon('search')}</span><h3>لا توجد نتائج مطابقة</h3><p>جرّب البحث باسم موظف أو بريد مختلف.</p><button type="button" data-clear-search>مسح البحث وعرض الكل</button></div>
    </section>
    ${managementEnabled ? modalTemplate() : ''}
    ${managementEnabled ? deleteDialogTemplate() : ''}
    <div class="employee-toast" data-toast role="status" aria-live="polite"><span data-toast-icon>${icon('check')}</span><span data-toast-text></span></div>
  </div>`;
}

function modalTemplate() {
  return `<div class="employee-modal" data-employee-modal hidden><section class="employee-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="employee-modal-title"><header class="employee-modal-header"><div><span class="modal-eyebrow">بيانات الفريق</span><h2 id="employee-modal-title">إضافة موظف جديد</h2></div><button class="modal-close" type="button" data-close-modal aria-label="إغلاق">${icon('close')}</button></header><form class="employee-form" data-employee-form novalidate><input type="hidden" name="id"><div class="employee-form-grid"><label class="employee-field"><span>الاسم الكامل <b>*</b></span><input name="name" autocomplete="name" required maxlength="120" placeholder="مثال: منيرة العبدالله"><small data-error="name"></small></label><label class="employee-field"><span>المسمى الوظيفي <b>*</b></span><input name="roleTitle" required maxlength="120" placeholder="مثال: منسقة أنشطة"><small data-error="roleTitle"></small></label><label class="employee-field"><span>البريد الإلكتروني <b>*</b></span><input name="email" type="email" dir="ltr" autocomplete="email" required maxlength="254" placeholder="name@rawda-system.sa"><small data-error="email"></small></label><label class="employee-field"><span>تاريخ التعيين <b>*</b></span><input name="hireDate" type="date" required><small data-error="hireDate"></small></label></div><div class="create-account-box" data-create-account-box><label class="create-account-toggle"><input type="checkbox" name="createAccount"><span class="custom-check">${icon('check')}</span><span><strong>إنشاء حساب دخول للموظف</strong><small>يُنشئ المدير حسابًا للموظف عند الحاجة.</small></span></label><div class="credential-fields" data-credential-fields hidden><label class="employee-field"><span>كلمة المرور المؤقتة <b>*</b></span><span class="password-input-wrap"><input name="password" type="password" autocomplete="new-password" minlength="8" placeholder="8 أحرف على الأقل"><button type="button" data-toggle-password="password" aria-label="إظهار كلمة المرور">${icon('eye')}</button></span><small data-error="password"></small></label><label class="employee-field"><span>تأكيد كلمة المرور <b>*</b></span><input name="passwordConfirm" type="password" autocomplete="new-password" placeholder="أعد كتابة كلمة المرور"><small data-error="passwordConfirm"></small></label><label class="create-account-toggle attendance-permission-toggle"><input type="checkbox" name="attendancePermissionNew"><span class="custom-check">${icon('check')}</span><span><strong>\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u0627\u0644\u063a\u064a\u0627\u0628</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u062a\u0639\u062f\u064a\u0644\u0647 \u0644\u0644\u064a\u0648\u0645 \u0627\u0644\u062d\u0627\u0644\u064a.</small></span></label><label class="create-account-toggle attendance-permission-toggle teacher-management-permission-toggle"><input type="checkbox" name="manageTeachersPermissionNew"><span class="custom-check">${icon('check')}</span><span><strong>\u0625\u062f\u0627\u0631\u0629 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646 \u0648\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a\u0647\u0645.</small></span></label></div></div><div class="edit-account-box" data-edit-account hidden><div class="edit-account-copy"><span>${icon('lock')} حالة حساب الدخول</span><strong data-edit-account-status></strong></div><label class="create-account-toggle attendance-permission-toggle" data-current-attendance-permission hidden><input type="checkbox" name="attendancePermission"><span class="custom-check">${icon('check')}</span><span><strong>\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u0627\u0644\u063a\u064a\u0627\u0628</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u062a\u0639\u062f\u064a\u0644\u0647 \u0644\u0644\u064a\u0648\u0645 \u0627\u0644\u062d\u0627\u0644\u064a.</small></span></label><label class="create-account-toggle attendance-permission-toggle teacher-management-permission-toggle" data-current-teacher-management-permission hidden><input type="checkbox" name="manageTeachersPermission"><span class="custom-check">${icon('check')}</span><span><strong>\u0625\u062f\u0627\u0631\u0629 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646 \u0648\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a\u0647\u0645.</small></span></label><div data-edit-account-setup hidden><label class="create-account-toggle"><input type="checkbox" name="createAccountExisting"><span class="custom-check">${icon('check')}</span><span><strong>إنشاء حساب دخول الآن</strong><small>سيستخدم الموظف البريد الإلكتروني الظاهر بالأعلى.</small></span></label><div class="credential-fields" data-edit-credential-fields hidden><label class="employee-field"><span>كلمة المرور <b>*</b></span><input name="accountPassword" type="password" autocomplete="new-password" minlength="8" placeholder="8 أحرف على الأقل"><small data-error="accountPassword"></small></label><label class="employee-field"><span>تأكيد كلمة المرور <b>*</b></span><input name="accountPasswordConfirm" type="password" autocomplete="new-password" placeholder="أعد كتابة كلمة المرور"><small data-error="accountPasswordConfirm"></small></label><label class="create-account-toggle attendance-permission-toggle"><input type="checkbox" name="attendancePermissionExistingNew"><span class="custom-check">${icon('check')}</span><span><strong>\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u0627\u0644\u063a\u064a\u0627\u0628</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u062a\u0639\u062f\u064a\u0644\u0647 \u0644\u0644\u064a\u0648\u0645 \u0627\u0644\u062d\u0627\u0644\u064a.</small></span></label><label class="create-account-toggle attendance-permission-toggle teacher-management-permission-toggle"><input type="checkbox" name="manageTeachersPermissionExistingNew"><span class="custom-check">${icon('check')}</span><span><strong>\u0625\u062f\u0627\u0631\u0629 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646</strong><small>\u0627\u0644\u0633\u0645\u0627\u062d \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u062f\u0631\u0633\u064a\u0646 \u0648\u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a\u0647\u0645.</small></span></label></div></div></div><div class="employee-form-footer"><span class="required-note"><b>*</b> الحقول المطلوبة</span><div><button type="button" class="employee-secondary-button" data-cancel-modal>إلغاء</button><button type="submit" class="employee-primary-button" data-submit-label>${icon('check')}<span>حفظ الموظف</span></button></div></div></form></section></div>`;
}

function deleteDialogTemplate() {
  return `<div class="employee-modal" data-delete-modal hidden><section class="delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title"><span class="delete-warning-icon">${icon('info')}</span><h2 id="delete-title">تأكيد تعطيل الموظف</h2><p data-delete-message>سيتم إيقاف حساب الدخول مع الاحتفاظ بسجل الموظف وبياناته.</p><div class="delete-dialog-actions"><button type="button" class="employee-secondary-button" data-cancel-delete>إلغاء</button><button type="button" class="delete-confirm-button" data-confirm-delete>${icon('info')} تأكيد التعطيل</button></div></section></div>`;
}

function showToast(message, isError = false) {
  const toast = document.querySelector('[data-toast]');
  toast.classList.toggle('is-error', isError);
  document.querySelector('[data-toast-icon]').innerHTML = icon(isError ? 'info' : 'check');
  document.querySelector('[data-toast-text]').textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove('is-visible'), 3500);
}

function setFieldError(form, fieldName, message = '') {
  const error = form.querySelector(`[data-error="${fieldName}"]`);
  const input = form.elements.namedItem(fieldName);
  if (error) error.textContent = message;
  input?.setAttribute('aria-invalid', String(Boolean(message)));
}

function validateForm(form, values) {
  let valid = true;
  const errors = {};
  if (values.name.trim().length < 2) errors.name = 'اكتب الاسم الكامل للموظف.';
  if (values.roleTitle.trim().length < 2) errors.roleTitle = 'اكتب المسمى الوظيفي.';
  const emailInput = form.elements.namedItem('email');
  if (!values.email.trim()) errors.email = 'البريد الإلكتروني مطلوب.';
  else if (!emailInput.validity.valid) errors.email = 'اكتب بريدًا إلكترونيًا صحيحًا.';
  if (!values.hireDate) errors.hireDate = 'اختر تاريخ التعيين.';
  else if (values.hireDate > new Date().toISOString().slice(0, 10)) errors.hireDate = 'تاريخ التعيين لا يمكن أن يكون في المستقبل.';
  const duplicate = state.employees.some((employee) => employee.email.toLowerCase() === values.email.trim().toLowerCase() && String(employee.id) !== values.id);
  if (duplicate) errors.email = 'هذا البريد مسجل لموظف آخر.';
  if (state.createAccount && !values.id) {
    if (values.password.length < 8) errors.password = 'كلمة المرور يجب ألا تقل عن 8 أحرف.';
    if (!values.passwordConfirm || values.password !== values.passwordConfirm) errors.passwordConfirm = 'كلمتا المرور غير متطابقتين.';
  }
  if (state.createAccountForExisting && values.id) {
    if (values.accountPassword.length < 8) errors.accountPassword = 'Password must be at least 8 characters.';
    if (!values.accountPasswordConfirm || values.accountPassword !== values.accountPasswordConfirm) errors.accountPasswordConfirm = 'Passwords do not match.';
  }
  ['name', 'roleTitle', 'email', 'hireDate', 'password', 'passwordConfirm', 'accountPassword', 'accountPasswordConfirm'].forEach((field) => {
    setFieldError(form, field, errors[field] ?? '');
    if (errors[field]) valid = false;
  });
  return valid;
}

function openEmployeeModal(mode, employee = null, trigger = null) {
  state.editingId = employee?.id ?? null;
  state.returnFocus = trigger ?? document.activeElement;
  state.createAccount = false;
  state.createAccountForExisting = false;
  state.hasLoginAccount = Boolean(employee?.hasAccount);
  const modal = document.querySelector('[data-employee-modal]');
  const form = modal.querySelector('[data-employee-form]');
  form.reset();
  form.elements.namedItem('id').value = employee?.id ?? '';
  form.elements.namedItem('name').value = employee?.name ?? '';
  form.elements.namedItem('roleTitle').value = employee?.roleTitle ?? '';
  form.elements.namedItem('email').value = employee?.email ?? '';
  form.elements.namedItem('hireDate').value = employee?.hireDate ?? '';
  form.querySelectorAll('[data-error]').forEach((field) => { field.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
  modal.querySelector('#employee-modal-title').textContent = mode === 'edit' ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد';
  modal.querySelector('[data-submit-label] span').textContent = mode === 'edit' ? 'حفظ التعديلات' : 'حفظ الموظف';
  modal.querySelector('[data-create-account-box]').hidden = mode === 'edit';
  const editBox = modal.querySelector('[data-edit-account]');
  editBox.hidden = mode !== 'edit';
  if (employee) {
    modal.querySelector('[data-edit-account-status]').textContent = statusText[employee.accountStatus] ?? statusText.no_account;
    const currentPermission = modal.querySelector('[data-current-attendance-permission]');
    currentPermission.hidden = !state.hasLoginAccount;
    form.elements.namedItem('attendancePermission').checked = Boolean(employee.permissions?.attendance);
    modal.querySelector('[data-current-teacher-management-permission]').hidden = !state.hasLoginAccount;
    form.elements.namedItem('manageTeachersPermission').checked = Boolean(employee.permissions?.manageTeachers);
    const canCreateAccount = employee.isActive && employee.accountStatus === 'no_account';
    modal.querySelector('[data-edit-account-setup]').hidden = !canCreateAccount;
  }
  modal.querySelector('[data-edit-credential-fields]').hidden = true;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  modal.querySelector('[name="name"]').focus();
}

function closeModal() {
  const modal = document.querySelector('[data-employee-modal]');
  if (!modal || modal.hidden) return;
  modal.querySelector('[data-employee-form]').reset();
  modal.querySelector('[data-credential-fields]').hidden = true;
  state.createAccount = false;
  state.createAccountForExisting = false;
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  if (state.returnFocus?.isConnected) state.returnFocus.focus();
  else document.querySelector('[data-open-add]')?.focus();
}

function openDeleteModal(employee, trigger) {
  state.deletingId = employee.id;
  state.returnFocus = trigger;
  document.querySelector('[data-delete-message]').textContent = `سيتم تعطيل (${employee.name}) وإيقاف حساب دخوله إن وجد، مع الاحتفاظ بسجل الموظف.`;
  const modal = document.querySelector('[data-delete-modal]');
  modal.hidden = false;
  document.body.classList.add('modal-open');
  modal.querySelector('[data-cancel-delete]').focus();
}

function closeDeleteModal() {
  const modal = document.querySelector('[data-delete-modal]');
  modal.hidden = true;
  state.deletingId = null;
  document.body.classList.remove('modal-open');
  if (state.returnFocus?.isConnected) state.returnFocus.focus();
  else document.querySelector('[data-open-add]')?.focus();
}

function initializePage() {
  initializeDashboardLayout();
  const search = document.querySelector('[data-search]');
  search.addEventListener('input', () => { state.query = search.value; renderEmployeeCards(); });
  document.querySelector('[data-sort]').addEventListener('change', (event) => { state.sort = event.target.value; renderEmployeeCards(); });
  document.querySelector('[data-reset]').addEventListener('click', () => {
    state.query = '';
    state.sort = 'name-asc';
    search.value = '';
    document.querySelector('[data-sort]').value = state.sort;
    renderEmployeeCards();
    search.focus();
  });
  document.querySelector('[data-clear-search]').addEventListener('click', () => {
    state.query = '';
    search.value = '';
    renderEmployeeCards();
    search.focus();
  });
  document.querySelector('[data-employee-grid]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const employee = state.employees.find((item) => String(item.id) === button.dataset.id);
    if (!employee || !canManageEmployees(state.role)) return;
    if (button.dataset.action === 'edit') openEmployeeModal('edit', employee, button);
    if (button.dataset.action === 'delete') openDeleteModal(employee, button);
    if (button.dataset.action === 'reactivate') {
      button.disabled = true;
      reactivateEmployee(employee.id).then(async () => {
        state.employees = await listEmployees();
        renderEmployeeCards();
        showToast('تمت إعادة تفعيل الموظف وحساب دخوله إن وجد.');
      }).catch((error) => {
        showToast(error.message || 'تعذر إعادة تفعيل الموظف.', true);
        console.error('Could not reactivate employee', error);
      }).finally(() => { button.disabled = false; });
    }
  });
  if (canManageEmployees(state.role)) initializeManagementControls();
}

function initializeManagementControls() {
  const modal = document.querySelector('[data-employee-modal]');
  const form = modal.querySelector('[data-employee-form]');
  document.querySelector('[data-open-add]').addEventListener('click', (event) => openEmployeeModal('add', null, event.currentTarget));
  modal.querySelector('[data-close-modal]').addEventListener('click', closeModal);
  modal.querySelector('[data-cancel-modal]').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  form.elements.namedItem('createAccount').addEventListener('change', (event) => {
    state.createAccount = event.target.checked;
    modal.querySelector('[data-credential-fields]').hidden = !state.createAccount;
    form.elements.namedItem('password').required = state.createAccount;
    form.elements.namedItem('passwordConfirm').required = state.createAccount;
  });
  form.elements.namedItem('createAccountExisting').addEventListener('change', (event) => {
    state.createAccountForExisting = event.target.checked;
    modal.querySelector('[data-edit-credential-fields]').hidden = !state.createAccountForExisting;
    form.elements.namedItem('accountPassword').required = state.createAccountForExisting;
    form.elements.namedItem('accountPasswordConfirm').required = state.createAccountForExisting;
  });
  modal.querySelectorAll('[data-toggle-password]').forEach((button) => button.addEventListener('click', () => {
    const input = form.elements.namedItem(button.dataset.togglePassword);
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    button.innerHTML = icon(reveal ? 'eyeOff' : 'eye');
    button.setAttribute('aria-label', reveal ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!canManageEmployees(state.role)) return;
    const values = Object.fromEntries(new FormData(form).entries());
    values.createAccount = values.id ? state.createAccountForExisting : state.createAccount;
    const permissionSuffix = values.id ? 'ExistingNew' : 'New';
    const attendancePermission = state.hasLoginAccount
      ? form.elements.namedItem('attendancePermission').checked
      : Boolean(values.createAccount && form.elements.namedItem(`attendancePermission${permissionSuffix}`).checked);
    const manageTeachersPermission = state.hasLoginAccount
      ? form.elements.namedItem('manageTeachersPermission').checked
      : Boolean(values.createAccount && form.elements.namedItem(`manageTeachersPermission${permissionSuffix}`).checked);
    values.permissions = { attendance: attendancePermission, manageTeachers: manageTeachersPermission };
    if (!validateForm(form, values)) return;
    const submit = form.querySelector('[data-submit-label]');
    submit.disabled = true;
    try {
      if (values.id) {
        await updateEmployee(values.id, values);
        showToast(state.createAccountForExisting ? 'تم حفظ بيانات الموظف وإنشاء حساب الدخول.' : 'تم حفظ تعديلات الموظف.');
      } else {
        await createEmployee({ ...values, initialPassword: values.password });
      showToast(state.createAccount ? 'تمت إضافة الموظف وإنشاء حساب الدخول.' : 'تمت إضافة الموظف.');
      }
      state.employees = await listEmployees();
      renderEmployeeCards();
      closeModal();
    } catch (error) {
      const fieldErrors = error.payload?.errors ?? {};
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (form.elements.namedItem(field)) setFieldError(form, field, message);
      }
      showToast(error.message || 'تعذر حفظ بيانات الموظف. حاول مرة أخرى.', true);
      console.error('Could not save employee', error);
    } finally {
      submit.disabled = false;
    }
  });
  const deleteModal = document.querySelector('[data-delete-modal]');
  deleteModal.querySelector('[data-cancel-delete]').addEventListener('click', closeDeleteModal);
  deleteModal.addEventListener('click', (event) => { if (event.target === deleteModal) closeDeleteModal(); });
  deleteModal.querySelector('[data-confirm-delete]').addEventListener('click', async (event) => {
    if (!canManageEmployees(state.role) || !state.deletingId) return;
    event.currentTarget.disabled = true;
    try {
      await deleteEmployee(state.deletingId);
      state.employees = await listEmployees();
      renderEmployeeCards();
      closeDeleteModal();
      showToast('تم تعطيل الموظف وإيقاف حساب دخوله إن وجد.');
    } catch (error) {
      showToast('تعذر تعطيل الموظف. حاول مرة أخرى.', true);
      console.error('Could not deactivate employee', error);
    } finally {
      event.currentTarget.disabled = false;
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeModal();
    if (!document.querySelector('[data-delete-modal]').hidden) closeDeleteModal();
  });
}

async function loadPage() {
  try {
    state.user = await getCurrentUser();
    state.role = normalizeRole(state.user.role);
    const today = new Date().toISOString().slice(0, 10);
    const content = canViewPage(state.role, 'employees')
      ? pageContent()
      : `<div class="employees-page"><section class="access-denied"><span>${icon('lock')}</span><h1>لا تملك صلاحية الوصول إلى هذه الصفحة</h1><p>إدارة بيانات الموظفين متاحة لمدير النظام فقط.</p><a href="/pages/dashboard.html">العودة إلى لوحة التحكم ${icon('arrowLeft')}</a></section></div>`;
    app.innerHTML = renderDashboardLayout({ user: state.user, date: today, activePage: 'employees', content });
    initializeDashboardLayout();
    if (!canViewPage(state.role, 'employees')) return;
    state.employees = await listEmployees();
    renderEmployeeCards();
    initializePage();
  } catch (error) {
    console.error('Could not load employees page', error);
    app.innerHTML = '<main class="load-error"><h1>تعذر تحميل صفحة الموظفين</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
  }
}

loadPage();
