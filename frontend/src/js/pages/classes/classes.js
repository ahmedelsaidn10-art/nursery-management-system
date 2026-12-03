import '../../../css/input.css';
import { getCurrentUser } from '../../services/auth.service.js';
import { createClass, deleteClass, listClasses, updateClass } from '../../services/classes.service.js';
import { listTeachers } from '../../services/teachers.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { applySavedTheme } from '../../components/theme-toggle.js';
import { canManageClasses, canViewPage, normalizeRole } from '../../utils/permissions.js';
import { USER_ROLES } from '../../utils/constants.js';
import { escapeHTML } from '../../utils/helpers.js';

applySavedTheme();
const app = document.querySelector('#app');
const icon = (name) => renderIcon(name);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const state = { user: null, role: null, classes: [], children: [], teachers: [], query: '', teacherId: 'all', occupancy: 'all', editingId: null, deletingId: null, focusReturn: null, toastTimer: null };
const teacherName = (id) => state.teachers.find((teacher) => String(teacher.id) === String(id))?.name
  ?? state.classes.find((item) => String(item.teacherId) === String(id))?.teacherName ?? 'N/A';
const enrolledCount = (id) => Number(state.classes.find((item) => String(item.id) === String(id))?.enrolledCount
  ?? state.children.filter((child) => String(child.classroomId) === String(id)).length);
const visibleClasses = () => {
  const query = state.query.trim().toLocaleLowerCase('ar');
  return state.classes.filter((item) => {
    const count = enrolledCount(item.id);
    if (state.teacherId !== 'all' && String(item.teacherId) !== state.teacherId) return false;
    if (state.occupancy === 'available' && count >= item.capacity) return false;
    if (state.occupancy === 'full' && count < item.capacity) return false;
    return `${item.name} ${item.stage} ${teacherName(item.teacherId)}`.toLocaleLowerCase('ar').includes(query);
  });
};

function yearLabel() {
  const now = new Date(); const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${number(start)} / ${number(start + 1)}`;
}

function card(item, index) {
  const count = enrolledCount(item.id); const percent = item.capacity ? Math.min(100, Math.round(count / item.capacity * 100)) : 0;
  const full = count >= item.capacity; const near = percent >= 80 && !full;
  const actions = canManageClasses(state.role)
    ? `<div class="class-card-actions"><button type="button" class="class-action edit" data-action="edit" data-id="${escapeHTML(item.id)}">${icon('edit')}<span>تعديل</span></button><button type="button" class="class-action delete" data-action="delete" data-id="${escapeHTML(item.id)}">${icon('trash')}<span>حذف</span></button></div>`
    : state.role === USER_ROLES.TEACHER ? `<div class="class-view-note">${icon('eye')}<span>الفصول المسندة إليك</span></div>` : '';
  return `<article class="class-card"><div class="class-card-top"><div class="class-identity"><span class="class-avatar">${icon('room')}</span><div><h3>${escapeHTML(item.name)}</h3><span class="class-stage">${escapeHTML(item.stage)}</span></div></div><span class="class-status ${full ? 'full' : 'open'}">${full ? 'مكتمل' : 'متاح'}</span></div><div class="class-teacher">${icon('userPlus')}<span>المعلمة المسؤولة: <strong>${escapeHTML(teacherName(item.teacherId))}</strong></span></div><div class="class-enrollment"><div class="class-enrollment-line"><span>عدد الأطفال</span><strong>${number(count)} / ${number(item.capacity)}</strong></div><div class="class-progress" role="progressbar" aria-label="نسبة إشغال ${escapeHTML(item.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span class="${full ? 'full' : near ? 'near' : ''}" style="width:${percent}%"></span></div><div class="class-vacancy">نسبة الإشغال <strong>${number(percent)}٪</strong> · المقاعد المتاحة <strong>${number(Math.max(0, item.capacity - count))}</strong></div></div>${actions}</article>`;
}

function renderCards() {
  const all = state.classes;
  const list = visibleClasses(); const totalCapacity = all.reduce((sum, item) => sum + item.capacity, 0);
  const totalEnrolled = all.reduce((sum, item) => sum + enrolledCount(item.id), 0);
  const available = all.reduce((sum, item) => sum + Math.max(0, item.capacity - enrolledCount(item.id)), 0);
  const pct = totalCapacity ? Math.round(totalEnrolled / totalCapacity * 100) : 0;
  document.querySelector('[data-class-total]').textContent = number(all.length);
  document.querySelector('[data-capacity-total]').textContent = number(totalCapacity);
  document.querySelector('[data-enrolled-total]').textContent = number(totalEnrolled);
  document.querySelector('[data-vacancies-total]').textContent = number(available);
  document.querySelector('[data-occupancy-total]').textContent = `${number(pct)}٪`;
  const occupancyBar = document.querySelector('[data-occupancy-bar]');
  if (occupancyBar) occupancyBar.style.width = `${pct}%`;
  document.querySelectorAll('[data-class-count]').forEach((node) => { node.textContent = number(all.length); });
  document.querySelector('[data-class-result]').textContent = number(list.length);
  document.querySelector('[data-class-grid]').innerHTML = list.map(card).join('');
  document.querySelector('[data-class-grid]').hidden = !list.length;
  document.querySelector('[data-class-empty]').hidden = Boolean(list.length);
}

function teacherOptions(selected = '') {
  return state.teachers.map((teacher) => {
    const available = teacher.accountStatus === 'active' || String(teacher.id) === String(selected);
    const accountLabel = teacher.accountStatus === 'inactive' ? ' (الحساب معطل)' : teacher.accountStatus !== 'active' ? ' (لا يوجد حساب دخول)' : '';
    return `<option value="${escapeHTML(teacher.id)}" ${String(teacher.id) === String(selected) ? 'selected' : ''} ${available ? '' : 'disabled'}>${escapeHTML(teacher.name + accountLabel)}</option>`;
  }).join('');
}

function modal(mode) {
  const edit = mode === 'edit';
  return `<div class="class-modal" data-${mode}-modal hidden><section class="class-dialog" role="dialog" aria-modal="true" aria-labelledby="${mode}-class-title"><header><div><span class="class-modal-eyebrow">بيانات الفصل</span><h2 id="${mode}-class-title">${edit ? 'تعديل بيانات الفصل' : 'إضافة فصل جديد'}</h2></div><button type="button" class="class-modal-close" data-close="${mode}" aria-label="إغلاق">${icon('close')}</button></header><form data-class-form="${mode}" novalidate>${edit ? '<input type="hidden" name="id">' : ''}<div class="class-form-grid"><label class="class-field full"><span>اسم الفصل <b>*</b></span><input name="name" required maxlength="100" placeholder="مثال: فصل النجوم"><small data-error="name"></small></label><label class="class-field"><span>المرحلة العمرية <b>*</b></span><input name="stage" required maxlength="80" placeholder="مثال: 3–4 سنوات"><small data-error="stage"></small></label><label class="class-field"><span>المعلمة المسؤولة <b>*</b></span><select name="teacherId" required><option value="">اختاري المعلمة</option>${teacherOptions()}</select><small data-error="teacherId"></small></label><label class="class-field full"><span>السعة القصوى للأطفال <b>*</b></span><input name="capacity" type="number" min="1" max="200" step="1" required placeholder="مثال: 20"><small data-error="capacity"></small></label><label class="class-field full"><span>وصف الفصل</span><textarea name="description" maxlength="300" placeholder="معلومات إضافية عن الفصل (اختياري)"></textarea><small data-error="description"></small></label></div><p class="class-enrollment-note" data-enrollment-note hidden></p><footer><button type="button" class="class-secondary" data-close="${mode}">إلغاء</button><button type="submit" class="classes-primary">${icon('check')}<span>${edit ? 'حفظ التعديلات' : 'حفظ الفصل'}</span></button></footer></form></section></div>`;
}

function deleteModal() {
  return `<div class="class-modal" data-delete-modal hidden><section class="class-dialog class-confirm" role="dialog" aria-modal="true" aria-labelledby="delete-class-title"><span class="class-avatar">${icon('trash')}</span><h2 id="delete-class-title">حذف الفصل؟</h2><p data-delete-copy></p><div class="class-confirm-actions"><button type="button" class="class-secondary" data-cancel-delete>إلغاء</button><button type="button" class="child-delete-button" data-confirm-delete>تأكيد الحذف</button></div></section></div>`;
}

function renderPage() {
  const manage = canManageClasses(state.role); const teacherMode = state.role === USER_ROLES.TEACHER;
  const filterTeachers = state.teachers.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');
  const notice = teacherMode ? `<div class="children-notice">${icon('lock')}<span>تظهر لك الفصول المسندة إليك فقط.</span></div>` : '';
  const content = `<div class="classes-page"><section class="classes-intro"><div><div class="classes-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>الفصول الدراسية</strong></div><div class="classes-title-row"><h1>إدارة الفصول الدراسية</h1><span class="classes-year">العام الدراسي ${yearLabel()}</span></div><p>${teacherMode ? 'استعرض بيانات الفصول المسندة إليك.' : 'تابع الفصول الدراسية والسعة الاستيعابية وتوزيع الأطفال.'}</p></div>${manage ? `<button type="button" class="classes-primary" data-open-add>${icon('plus')}<span>إضافة فصل جديد</span></button>` : ''}</section><section class="classes-stats" aria-label="ملخص الفصول"><article class="class-stat"><span class="class-stat-icon">${icon('room')}</span><div><span class="label">إجمالي الفصول</span><strong data-class-total>0</strong></div></article><article class="class-stat"><span class="class-stat-icon">${icon('badge')}</span><div><span class="label">السعة الإجمالية</span><strong data-capacity-total>0</strong></div></article><article class="class-stat"><span class="class-stat-icon">${icon('child')}</span><div><span class="label">الأطفال المسجلون</span><strong data-enrolled-total>0</strong></div></article><article class="class-stat class-occupancy-stat"><span class="class-stat-icon">${icon('chart')}</span><div><span class="label">الإشغال · المقاعد المتاحة</span><strong><span data-occupancy-total>0٪</span> · <span data-vacancies-total>0</span></strong><div class="class-stat-progress" role="progressbar" aria-label="نسبة إشغال جميع الفصول" aria-valuemin="0" aria-valuemax="100" data-occupancy-progress><span data-occupancy-bar></span></div></div></article></section><section class="classes-section"><div class="classes-section-heading"><div><span class="classes-eyebrow">سجلات الروضة</span><h2>قائمة الفصول <span class="classes-count" data-class-count>0</span></h2></div></div>${notice}<div class="classes-toolbar"><label class="classes-search">${icon('search')}<input type="search" data-search placeholder="ابحث باسم الفصل أو المعلمة" aria-label="البحث في الفصول"></label><label class="classes-filter"><span class="sr-only">المعلمة</span><select data-teacher-filter aria-label="تصفية حسب المعلمة"><option value="all">جميع المعلمات</option>${filterTeachers}</select>${icon('expand')}</label><label class="classes-filter"><span class="sr-only">حالة الإشغال</span><select data-occupancy-filter aria-label="تصفية حسب حالة الإشغال"><option value="all">كل حالات الإشغال</option><option value="available">به مقاعد متاحة</option><option value="full">مكتمل</option></select>${icon('expand')}</label><button class="classes-reset" type="button" data-reset>${icon('refresh')}<span>إعادة التعيين</span></button></div><div class="classes-result">${icon('badge')}<span>عرض <strong data-class-result>0</strong> من <strong data-class-count>0</strong> فصول</span></div><div class="classes-grid" data-class-grid></div><div class="classes-empty" data-class-empty hidden><h3>لا توجد فصول مطابقة</h3><p>جرّب تعديل كلمات البحث أو الفلاتر.</p><button class="class-secondary" type="button" data-reset>إعادة تعيين الفلاتر</button></div></section>${manage ? `${modal('add')}${modal('edit')}${deleteModal()}` : ''}<div class="classes-toast" data-toast role="status" aria-live="polite"><span>${icon('check')}</span><span data-toast-message></span></div></div>`;
  app.innerHTML = renderDashboardLayout({ user: state.user, date: new Date(), summary: {}, activePage: 'classes', content });
}

function toast(message, error = false) {
  const node = document.querySelector('[data-toast]'); node.querySelector('[data-toast-message]').textContent = message;
  node.classList.toggle('error', error); node.classList.add('visible'); clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => node.classList.remove('visible'), 3000);
}

function openForm(mode, item, trigger) {
  state.focusReturn = trigger; state.editingId = item?.id ?? null;
  const root = document.querySelector(`[data-${mode}-modal]`); const form = root.querySelector(`[data-class-form="${mode}"]`); form.reset();
  const teacherSelect = form.elements.namedItem('teacherId');
  teacherSelect.innerHTML = `<option value="">اختاري المعلمة</option>${teacherOptions(item?.teacherId ?? '')}`;
  if (mode === 'edit') form.elements.namedItem('id').value = item.id;
  for (const key of ['name', 'stage', 'teacherId', 'capacity', 'description']) form.elements.namedItem(key).value = item?.[key] ?? '';
  form.querySelectorAll('[data-error]').forEach((node) => { node.textContent = ''; }); form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
  const note = root.querySelector('[data-enrollment-note]');
  if (item) { const count = enrolledCount(item.id); note.hidden = !count; note.textContent = `الفصل به ${number(count)} أطفال حاليًا. لا يمكن تقليل السعة عن هذا العدد.`; }
  root.hidden = false; document.body.classList.add('modal-open'); form.elements.namedItem('name').focus();
}

function close(selector) {
  const node = document.querySelector(selector); if (!node || node.hidden) return; node.hidden = true;
  if (![...document.querySelectorAll('.class-modal')].some((item) => !item.hidden)) document.body.classList.remove('modal-open');
  if (state.focusReturn?.isConnected) state.focusReturn.focus();
}

function validate(form, values) {
  const checks = {
    name: ['اكتب اسم الفصل (حرفان على الأقل).', (value) => value.trim().length >= 2],
    stage: ['حدد المرحلة العمرية.', (value) => value.trim().length >= 2],
    teacherId: ['اختر المعلمة المسؤولة.', (value) => state.teachers.some((teacher) => String(teacher.id) === String(value))],
    capacity: ['أدخل سعة صحيحة أكبر من صفر.', (value) => Number.isInteger(Number(value)) && Number(value) > 0 && Number(value) <= 200],
  };
  let valid = true;
  for (const [key, [message, check]] of Object.entries(checks)) {
    const input = form.elements.namedItem(key); let okay = check(String(values[key] ?? ''));
    if (key === 'capacity' && okay && state.editingId) okay = Number(values.capacity) >= enrolledCount(state.editingId);
    form.querySelector(`[data-error="${key}"]`).textContent = okay ? '' : key === 'capacity' && Number(values.capacity) < enrolledCount(state.editingId) ? `لا يمكن أن تقل السعة عن عدد الأطفال الحالي (${number(enrolledCount(state.editingId))}).` : message;
    input.toggleAttribute('aria-invalid', !okay); valid &&= okay;
  }
  const duplicate = state.classes.some((item) => String(item.id) !== String(state.editingId) && item.name.trim().toLocaleLowerCase('ar') === values.name.trim().toLocaleLowerCase('ar'));
  form.querySelector('[data-error="name"]').textContent = duplicate ? 'يوجد فصل بهذا الاسم بالفعل.' : form.querySelector('[data-error="name"]').textContent;
  form.elements.namedItem('name').toggleAttribute('aria-invalid', duplicate || !valid);
  return valid && !duplicate;
}

function resetFilters() {
  state.query = ''; state.teacherId = 'all'; state.occupancy = 'all';
  document.querySelector('[data-search]').value = ''; document.querySelector('[data-teacher-filter]').value = 'all'; document.querySelector('[data-occupancy-filter]').value = 'all'; renderCards();
}

function initialize() {
  initializeDashboardLayout();
  document.querySelector('[data-search]').addEventListener('input', (event) => { state.query = event.target.value; renderCards(); });
  document.querySelector('[data-teacher-filter]').addEventListener('change', (event) => { state.teacherId = event.target.value; renderCards(); });
  document.querySelector('[data-occupancy-filter]').addEventListener('change', (event) => { state.occupancy = event.target.value; renderCards(); });
  document.querySelectorAll('[data-reset]').forEach((button) => button.addEventListener('click', resetFilters));
  document.querySelector('[data-class-grid]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]'); if (!button || !canManageClasses(state.role)) return;
    const item = state.classes.find((record) => String(record.id) === button.dataset.id); if (!item) return;
    if (button.dataset.action === 'edit') openForm('edit', item, button);
    else { state.deletingId = item.id; const count = enrolledCount(item.id); const copy = document.querySelector('[data-delete-copy]'); copy.textContent = count ? `لا يمكن حذف ${item.name} لوجود ${number(count)} أطفال مسجلين به. انقل الأطفال إلى فصل آخر أولًا.` : `لا يمكن حذف الفصل إذا كان مرتبطًا بأطفال أو بسجلات حضور. إذا لم توجد ارتباطات، سيتم حذف ${item.name}.`; document.querySelector('[data-confirm-delete]').disabled = count > 0; document.querySelector('[data-delete-modal]').hidden = false; document.body.classList.add('modal-open'); state.focusReturn = button; }
  });
  document.querySelector('[data-open-add]')?.addEventListener('click', (event) => openForm('add', null, event.currentTarget));
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => close(`[data-${button.dataset.close}-modal]`)));
  document.querySelector('[data-cancel-delete]')?.addEventListener('click', () => close('[data-delete-modal]'));
  document.querySelectorAll('.class-modal').forEach((node) => node.addEventListener('click', (event) => { if (event.target === node) close(`[data-${node.dataset.addModal !== undefined ? 'add' : node.dataset.editModal !== undefined ? 'edit' : 'delete'}-modal]`); }));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') document.querySelectorAll('.class-modal:not([hidden])').forEach((node) => close(`[data-${node.dataset.addModal !== undefined ? 'add' : node.dataset.editModal !== undefined ? 'edit' : 'delete'}-modal]`)); });
  document.querySelectorAll('[data-class-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (!canManageClasses(state.role)) return;
    const values = Object.fromEntries(new FormData(form)); values.capacity = Number(values.capacity); values.description ??= '';
    if (!validate(form, values)) return;
    try {
      if (form.dataset.classForm === 'edit') await updateClass(values.id, values); else await createClass(values);
      state.classes = await listClasses(); renderCards(); close(`[data-${form.dataset.classForm}-modal]`); toast(form.dataset.classForm === 'edit' ? 'تم تحديث بيانات الفصل.' : 'تمت إضافة الفصل بنجاح.');
    } catch (error) { toast(error.message || 'تعذر حفظ بيانات الفصل. حاول مرة أخرى.', true); }
  }));
  document.querySelector('[data-confirm-delete]')?.addEventListener('click', async () => {
    const item = state.classes.find((record) => String(record.id) === String(state.deletingId)); if (!item || enrolledCount(item.id) || !canManageClasses(state.role)) return;
    try { await deleteClass(item.id); state.classes = await listClasses(); renderCards(); close('[data-delete-modal]'); toast('تم حذف الفصل.'); } catch (error) { toast(error.message || 'تعذر حذف الفصل. حاول مرة أخرى.', true); }
  });
}

async function start() {
  try {
    state.user = await getCurrentUser(); state.role = normalizeRole(state.user?.role);
    if (!canViewPage(state.role, 'classes')) { app.innerHTML = '<main class="children-access-denied"><h1>لا تملك صلاحية عرض هذه الصفحة</h1><p>تواصل مع مدير النظام إذا كنت بحاجة إلى الوصول.</p></main>'; return; }
    state.classes = await listClasses();
    state.children = [];
    state.teachers = state.role === USER_ROLES.TEACHER ? [] : await listTeachers();
    renderPage(); initialize(); renderCards();
  } catch { app.innerHTML = '<main class="children-access-denied"><h1>تعذر تحميل الفصول</h1><p>أعد تحميل الصفحة وحاول مرة أخرى.</p></main>'; }
}

start();
