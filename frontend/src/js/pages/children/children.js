import '../../../css/input.css';
import { getCurrentUser } from '../../services/auth.service.js';
import { addChildNote, createChild, deleteChild, listChildClassrooms, listChildNotes, listChildren, updateChild } from '../../services/children.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { canManageChildren, canViewPage, normalizeRole } from '../../utils/permissions.js';
import { escapeHTML } from '../../utils/helpers.js';
import { applySavedTheme } from '../../components/theme-toggle.js';

applySavedTheme();

const app = document.querySelector('#app');
const icon = (name, className = '') => renderIcon(name, className);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const state = { user: null, role: null, children: [], classrooms: [], notes: {}, query: '', classroomId: 'all', gender: 'all', editingId: null, deletingId: null, returnFocus: null, toastTimer: null };

function classroomFor(id) {
  return state.classrooms.find((classroom) => String(classroom.id) === String(id));
}

function classroomName(id) {
  return classroomFor(id)?.name ?? 'فصل غير محدد';
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function calculateAge(value) {
  const birth = new Date(`${value}T12:00:00`);
  if (Number.isNaN(birth.getTime()) || birth > new Date()) return '—';
  const today = new Date();
  let months = (today.getFullYear() - birth.getFullYear()) * 12 + today.getMonth() - birth.getMonth();
  if (today.getDate() < birth.getDate()) months -= 1;
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (years === 0) return `${number(Math.max(months, 0))} ${months === 1 ? 'شهر' : 'أشهر'}`;
  if (years === 1) return remainingMonths ? `سنة و${number(remainingMonths)} أشهر` : 'سنة واحدة';
  if (years === 2) return remainingMonths ? `سنتان و${number(remainingMonths)} أشهر` : 'سنتان';
  return remainingMonths ? `${number(years)} سنوات و${number(remainingMonths)} أشهر` : `${number(years)} سنوات`;
}

function schoolYear() {
  const now = new Date();
  const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${number(start)} / ${number(start + 1)}`;
}

function scopedChildren() {
  // The API already scopes teacher results to their assigned classrooms.
  return state.children;
}

function visibleChildren() {
  const query = state.query.trim().toLocaleLowerCase('ar');
  return scopedChildren().filter((child) => {
    if (state.classroomId !== 'all' && String(child.classroomId) !== String(state.classroomId)) return false;
    if (state.gender !== 'all' && child.gender !== state.gender) return false;
    return `${child.name} ${child.guardianName} ${classroomName(child.classroomId)}`.toLocaleLowerCase('ar').includes(query);
  });
}

function childCard(child, index) {
  const colors = ['teal', 'orange', 'blue', 'purple', 'pink'];
  const notes = state.notes[child.id] ?? [];
  const notesView = notes.length ? `<ul class="child-note-list">${notes.map((note) => `<li><p>${escapeHTML(note.text)}</p><small>${escapeHTML(note.author || 'مستخدم')} · ${escapeHTML(formatDate(note.createdAt?.slice(0, 10)))}</small></li>`).join('')}</ul>` : '<p class="child-notes-empty">لا توجد ملاحظات لهذا الطفل.</p>';
  const notesPanel = `<section class="child-notes"><h4>${icon('edit')} ملاحظات الطفل <span>${number(notes.length)}</span></h4>${notesView}${state.role === 'Teacher' ? `<form class="child-note-form" data-note-form="${escapeHTML(child.id)}"><label class="sr-only" for="note-${escapeHTML(child.id)}">إضافة ملاحظة</label><textarea id="note-${escapeHTML(child.id)}" name="note" maxlength="1000" placeholder="اكتب ملاحظة عن الطفل..." required></textarea><button type="submit">إضافة ملاحظة</button></form>` : ''}</section>`;
  const actions = canManageChildren(state.role)
    ? `<div class="child-card-actions"><button type="button" class="child-action edit" data-action="edit" data-id="${escapeHTML(child.id)}">${icon('edit')}<span>تعديل</span></button><button type="button" class="child-action delete" data-action="delete" data-id="${escapeHTML(child.id)}">${icon('trash')}<span>حذف</span></button></div>`
    : `<div class="child-view-note">${icon('eye')}<span>عرض حسب الفصل المسند</span></div>`;
  return `<article class="child-card"><div class="child-card-heading"><div class="child-identity"><span class="child-avatar ${colors[index % colors.length]}">${escapeHTML(child.name.slice(0, 1))}</span><div class="child-title"><h3>${escapeHTML(child.name)}</h3><span class="child-class-pill">${escapeHTML(classroomName(child.classroomId))}</span></div></div><span class="child-gender-pill ${child.gender === 'ذكر' ? 'boy' : 'girl'}">${child.gender === 'ذكر' ? 'ولد' : 'بنت'}</span></div><div class="child-details"><div class="child-detail">${icon('child')}<span>العمر: <strong>${escapeHTML(calculateAge(child.birthDate))}</strong></span></div><div class="child-detail">${icon('calendar')}<span>تاريخ الميلاد: <strong>${escapeHTML(formatDate(child.birthDate))}</strong></span></div><div class="child-detail">${icon('userPlus')}<span>ولي الأمر: <strong>${escapeHTML(child.guardianName)}</strong></span></div><div class="child-detail">${icon('clock')}<span>تاريخ الالتحاق: <strong>${escapeHTML(formatDate(child.joinDate))}</strong></span></div></div>${notesPanel}<footer class="child-card-footer">${actions}</footer></article>`;
}

function classroomOptions(selected = '') {
  return state.classrooms.map((classroom) => `<option value="${escapeHTML(classroom.id)}" ${String(classroom.id) === String(selected) ? 'selected' : ''}>${escapeHTML(classroom.name)}${classroom.ageRange ? ` (${escapeHTML(classroom.ageRange)})` : ''}</option>`).join('');
}

function renderCards() {
  const children = visibleChildren();
  const all = scopedChildren();
  const boys = all.filter((child) => child.gender === 'ذكر').length;
  const girls = all.filter((child) => child.gender === 'أنثى').length;
  const classCount = new Set(all.map((child) => child.classroomId)).size;
  document.querySelector('[data-total-count]').textContent = number(all.length);
  document.querySelector('[data-boys-count]').textContent = number(boys);
  document.querySelector('[data-girls-count]').textContent = number(girls);
  document.querySelector('[data-class-count]').textContent = number(classCount);
  document.querySelectorAll('[data-visible-count]').forEach((node) => { node.textContent = number(children.length); });
  document.querySelector('[data-overall-count]').textContent = number(all.length);
  const grid = document.querySelector('[data-child-grid]');
  const empty = document.querySelector('[data-child-empty]');
  grid.innerHTML = children.map(childCard).join('');
  grid.hidden = children.length === 0;
  empty.hidden = children.length !== 0;
}

function pageContent() {
  const canManage = canManageChildren(state.role);
  const teacher = state.role === 'Teacher';
  const availableClassrooms = state.classrooms;
  const classroomFilterOptions = availableClassrooms.map((classroom) => `<option value="${escapeHTML(classroom.id)}">${escapeHTML(classroom.name)}</option>`).join('');
  const teacherNotice = teacher ? `<div class="children-notice">${icon('lock')}<span>تُعرض هنا بيانات الأطفال في الفصول المسندة إليك فقط.</span></div>` : '';
  return `<div class="children-page">
    <section class="children-intro"><div><div class="children-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>الأطفال</strong></div><div class="children-title-row"><h1>إدارة الأطفال</h1><span class="school-year-pill">العام الدراسي ${schoolYear()}</span></div><p>${teacher ? 'استعرض بيانات الأطفال في الفصول المسندة إليك.' : 'عرض وإدارة سجلات الأطفال والفصول المرتبطين بها.'}</p></div>${canManage ? `<button class="children-primary-button" type="button" data-open-add>${icon('plus')}<span>إضافة طفل جديد</span></button>` : ''}</section>
    <section class="children-stats" aria-label="ملخص بيانات الأطفال"><article class="children-stat total"><span class="children-stat-icon">${icon('child')}</span><div><span>إجمالي الأطفال</span><strong data-total-count>0</strong></div></article><article class="children-stat boys"><span class="children-stat-icon">${icon('userPlus')}</span><div><span>البنين</span><strong data-boys-count>0</strong></div></article><article class="children-stat girls"><span class="children-stat-icon">${icon('userPlus')}</span><div><span>البنات</span><strong data-girls-count>0</strong></div></article><article class="children-stat classes"><span class="children-stat-icon">${icon('room')}</span><div><span>الفصول النشطة</span><strong data-class-count>0</strong></div></article></section>
    <section class="children-section"><div class="children-section-heading"><div><span class="section-eyebrow">سجلات الروضة</span><h2>قائمة الأطفال <span class="children-count-pill" data-visible-count>0</span></h2></div></div>${teacherNotice}
      <div class="children-toolbar"><label class="children-search">${icon('search')}<input data-search type="search" placeholder="ابحث باسم الطفل أو ولي الأمر" aria-label="البحث عن طفل"><button type="button" data-clear-search aria-label="مسح البحث" hidden>${icon('close')}</button></label><label class="children-filter"><span class="sr-only">تصفية حسب الفصل</span><select data-class-filter aria-label="تصفية حسب الفصل"><option value="all">${teacher ? 'كل فصولي' : 'جميع الفصول'}</option>${classroomFilterOptions}</select>${icon('expand')}</label><label class="children-filter"><span class="sr-only">تصفية حسب النوع</span><select data-gender-filter aria-label="تصفية حسب النوع"><option value="all">النوع: الكل</option><option value="ذكر">بنين</option><option value="أنثى">بنات</option></select>${icon('expand')}</label><button class="children-reset" type="button" data-reset aria-label="إعادة تعيين البحث والفلاتر">${icon('refresh')}<span>إعادة التعيين</span></button></div>
      <div class="children-result-line">${icon('badge')}<span>عرض <strong data-visible-count>0</strong> من <strong data-overall-count>0</strong> طفل</span></div>
      <div class="children-grid" data-child-grid></div><div class="children-empty" data-child-empty hidden><span>${icon('search')}</span><h3>لم يتم العثور على أطفال مطابقين</h3><p>جرّب تغيير كلمات البحث أو الفلاتر.</p><button type="button" data-empty-reset>عرض القائمة بالكامل</button></div>
    </section>
    ${canManage ? childFormModal('add') + childFormModal('edit') + deleteModal() : ''}
    <div class="children-toast" data-toast role="status" aria-live="polite"><span data-toast-icon>${icon('check')}</span><span data-toast-message></span></div>
  </div>`;
}

function childFormModal(mode) {
  const edit = mode === 'edit';
  const action = edit ? 'edit' : 'add';
  return `<div class="child-modal" data-${action}-modal hidden><section class="child-dialog" role="dialog" aria-modal="true" aria-labelledby="${action}-child-title"><header><div><span class="child-modal-eyebrow">بيانات السجل</span><h2 id="${action}-child-title">${edit ? 'تعديل بيانات الطفل' : 'إضافة طفل جديد'}</h2></div><button class="child-modal-close" type="button" data-close-modal="${action}" aria-label="إغلاق">${icon('close')}</button></header><form data-child-form="${action}" novalidate>${edit ? '<input type="hidden" name="id">' : ''}<div class="child-form-grid"><label class="child-field full"><span>الاسم الكامل <b>*</b></span><input name="name" required maxlength="120" placeholder="مثال: يوسف ماجد الحربي"><small data-error="name"></small></label><label class="child-field"><span>النوع <b>*</b></span><select name="gender" required><option value="">اختر النوع</option><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option></select><small data-error="gender"></small></label><label class="child-field"><span>تاريخ الميلاد <b>*</b></span><input name="birthDate" type="date" required max="${new Date().toISOString().slice(0, 10)}"><small data-error="birthDate"></small></label><label class="child-field"><span>الفصل <b>*</b></span><select name="classroomId" required><option value="">اختر الفصل</option>${classroomOptions()}</select><small data-error="classroomId"></small></label><label class="child-field"><span>تاريخ الالتحاق <b>*</b></span><input name="joinDate" type="date" required><small data-error="joinDate"></small></label><label class="child-field full"><span>اسم ولي الأمر <b>*</b></span><input name="guardianName" required maxlength="120" placeholder="اسم ولي الأمر"><small data-error="guardianName"></small></label></div><label class="child-field full"><span>\u0625\u0636\u0627\u0641\u0629 \u0645\u0644\u0627\u062d\u0638\u0629 \u0644\u0644\u0637\u0641\u0644 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)</span><textarea name="note" maxlength="1000" rows="3" placeholder="\u0627\u0643\u062a\u0628 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0629 \u0647\u0646\u0627..."></textarea><small data-error="note"></small></label><p class="child-privacy-note">نحفظ اسم ولي الأمر فقط ضمن سجل الطفل.</p><footer><button type="button" class="child-secondary-button" data-cancel-modal="${action}">إلغاء</button><button type="submit" class="children-primary-button" data-submit-child>${icon('check')}<span>${edit ? 'حفظ التعديلات' : 'حفظ الطفل'}</span></button></footer></form></section></div>`;
}

function deleteModal() {
  return `<div class="child-modal" data-delete-modal hidden><section class="child-dialog child-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-child-title"><span class="child-delete-icon">${icon('trash')}</span><h2 id="delete-child-title">حذف سجل الطفل؟</h2><p data-delete-copy></p><div><button type="button" class="child-secondary-button" data-cancel-delete>تراجع وإلغاء</button><button type="button" class="child-delete-button" data-confirm-delete>تأكيد الحذف</button></div></section></div>`;
}

function showToast(message, error = false) {
  const toast = document.querySelector('[data-toast]');
  toast.querySelector('[data-toast-message]').textContent = message;
  toast.classList.toggle('error', error);
  toast.classList.add('visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
}

function openForm(mode, child, trigger) {
  state.editingId = child?.id ?? null;
  state.returnFocus = trigger;
  const modal = document.querySelector(`[data-${mode}-modal]`);
  const form = modal.querySelector(`[data-child-form="${mode}"]`);
  form.reset();
  if (mode === 'edit') form.elements.namedItem('id').value = child.id;
  for (const key of ['name', 'gender', 'birthDate', 'classroomId', 'joinDate', 'guardianName']) form.elements.namedItem(key).value = child?.[key] ?? '';
  form.querySelectorAll('[data-error]').forEach((node) => { node.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
  modal.hidden = false;
  document.body.classList.add('modal-open');
  form.elements.namedItem('name').focus();
}

function closeModal(selector) {
  const modal = document.querySelector(selector);
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (![...document.querySelectorAll('.child-modal')].some((item) => !item.hidden)) document.body.classList.remove('modal-open');
  if (state.returnFocus?.isConnected) state.returnFocus.focus();
}

function validateForm(form, values) {
  const today = new Date().toISOString().slice(0, 10);
  const checks = {
    name: ['اكتب اسم الطفل بالكامل.', (value) => value.trim().length >= 2],
    gender: ['اختر النوع.', (value) => ['ذكر', 'أنثى'].includes(value)],
    birthDate: ['حدد تاريخ الميلاد صحيحًا.', (value) => Boolean(value) && value <= today],
    classroomId: ['اختر الفصل.', (value) => state.classrooms.some((item) => String(item.id) === String(value))],
    joinDate: ['حدد تاريخ الالتحاق صحيحًا.', (value) => Boolean(value) && value <= today && (!values.birthDate || value >= values.birthDate)],
    guardianName: ['اكتب اسم ولي الأمر.', (value) => value.trim().length >= 2],
  };
  let valid = true;
  for (const [key, [message, check]] of Object.entries(checks)) {
    const input = form.elements.namedItem(key);
    const okay = check(String(values[key] ?? ''));
    form.querySelector(`[data-error="${key}"]`).textContent = okay ? '' : message;
    input.toggleAttribute('aria-invalid', !okay);
    valid &&= okay;
  }
  const noteInput = form.elements.namedItem('note');
  if (noteInput) {
    const note = String(values.note ?? '').trim();
    const okay = !note || (note.length >= 2 && note.length <= 1000);
    form.querySelector('[data-error="note"]').textContent = okay ? '' : '\u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0629 \u064a\u062c\u0628 \u0623\u0646 \u062a\u0643\u0648\u0646 \u0645\u0646 2 \u0625\u0644\u0649 1000 \u062d\u0631\u0641.';
    noteInput.toggleAttribute('aria-invalid', !okay);
    valid &&= okay;
  }
  return valid;
}

function initializePage() {
  initializeDashboardLayout();
  const search = document.querySelector('[data-search]');
  const clearSearch = document.querySelector('[data-clear-search]');
  search.addEventListener('input', () => {
    state.query = search.value;
    clearSearch.hidden = !state.query;
    renderCards();
  });
  clearSearch.addEventListener('click', () => { search.value = ''; state.query = ''; clearSearch.hidden = true; renderCards(); search.focus(); });
  document.querySelector('[data-class-filter]').addEventListener('change', (event) => { state.classroomId = event.target.value; renderCards(); });
  document.querySelector('[data-gender-filter]').addEventListener('change', (event) => { state.gender = event.target.value; renderCards(); });
  document.querySelector('[data-reset]').addEventListener('click', resetFilters);
  document.querySelector('[data-empty-reset]').addEventListener('click', resetFilters);
  document.querySelector('[data-child-grid]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button || !canManageChildren(state.role)) return;
    const child = state.children.find((item) => String(item.id) === String(button.dataset.id));
    if (!child) return;
    if (button.dataset.action === 'edit') openForm('edit', child, button);
    if (button.dataset.action === 'delete') {
      state.deletingId = child.id;
      state.returnFocus = button;
      document.querySelector('[data-delete-copy]').textContent = `هل أنت متأكد من حذف سجل الطفل (${child.name})؟ سيتم حذف سجلات الحضور وملاحظاته المرتبطة أيضًا.`;
      document.querySelector('[data-delete-modal]').hidden = false;
      document.body.classList.add('modal-open');
    }
  });
  document.querySelector('[data-child-grid]').addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-note-form]');
    if (!form || state.role !== 'Teacher') return;
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await addChildNote(form.dataset.noteForm, { text: form.elements.note.value });
      state.notes = await listChildNotes();
      renderCards();
      showToast('تمت إضافة الملاحظة.');
    } catch (error) {
      console.error('Could not save child note', error);
      showToast('تعذر حفظ الملاحظة.', true);
    } finally { button.disabled = false; }
  });
  if (canManageChildren(state.role)) initializeManagement();
}

function resetFilters() {
  state.query = '';
  state.classroomId = 'all';
  state.gender = 'all';
  document.querySelector('[data-search]').value = '';
  document.querySelector('[data-clear-search]').hidden = true;
  document.querySelector('[data-class-filter]').value = 'all';
  document.querySelector('[data-gender-filter]').value = 'all';
  renderCards();
}

function initializeManagement() {
  document.querySelector('[data-open-add]').addEventListener('click', (event) => openForm('add', null, event.currentTarget));
  for (const mode of ['add', 'edit']) {
    const modal = document.querySelector(`[data-${mode}-modal]`);
    modal.querySelector(`[data-close-modal="${mode}"]`).addEventListener('click', () => closeModal(`[data-${mode}-modal]`));
    modal.querySelector(`[data-cancel-modal="${mode}"]`).addEventListener('click', () => closeModal(`[data-${mode}-modal]`));
    modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(`[data-${mode}-modal]`); });
    modal.querySelector(`[data-child-form="${mode}"]`).addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!canManageChildren(state.role)) return;
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form).entries());
      if (!validateForm(form, values)) return;
      const submit = form.querySelector('[data-submit-child]');
      submit.disabled = true;
      try {
        if (mode === 'edit') { await updateChild(values.id, values); showToast('تم تحديث بيانات الطفل.'); }
        else { await createChild(values); showToast('تمت إضافة الطفل.'); }
        state.children = await listChildren();
        state.notes = await listChildNotes();
        renderCards();
        closeModal(`[data-${mode}-modal]`);
      } catch (error) { console.error('Could not save child', error); showToast('تعذر حفظ بيانات الطفل.', true); }
      finally { submit.disabled = false; }
    });
  }
  const deleteModalElement = document.querySelector('[data-delete-modal]');
  deleteModalElement.querySelector('[data-cancel-delete]').addEventListener('click', () => closeModal('[data-delete-modal]'));
  deleteModalElement.addEventListener('click', (event) => { if (event.target === deleteModalElement) closeModal('[data-delete-modal]'); });
  deleteModalElement.querySelector('[data-confirm-delete]').addEventListener('click', async (event) => {
    if (!state.deletingId || !canManageChildren(state.role)) return;
    event.currentTarget.disabled = true;
    try { await deleteChild(state.deletingId); state.children = await listChildren(); renderCards(); closeModal('[data-delete-modal]'); showToast('تم حذف سجل الطفل.'); }
    catch (error) { console.error('Could not delete child', error); showToast('تعذر حذف سجل الطفل.', true); }
    finally { event.currentTarget.disabled = false; state.deletingId = null; }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') document.querySelectorAll('.child-modal:not([hidden])').forEach((modal) => closeModal(`[data-${modal.dataset.addModal !== undefined ? 'add' : modal.dataset.editModal !== undefined ? 'edit' : 'delete'}-modal]`));
  });
}

async function loadPage() {
  try {
    state.user = await getCurrentUser();
    state.role = normalizeRole(state.user.role);
    [state.children, state.classrooms, state.notes] = await Promise.all([listChildren(), listChildClassrooms(), listChildNotes()]);
    const today = new Date().toISOString().slice(0, 10);
    const allowed = canViewPage(state.role, 'children');
    const content = allowed ? pageContent() : `<section class="children-access-denied"><span>${icon('lock')}</span><h1>لا تملك صلاحية الوصول إلى هذه الصفحة</h1><p>تواصل مع مدير النظام لمعرفة صلاحيات حسابك.</p><a href="/pages/dashboard.html">العودة إلى لوحة التحكم ${icon('arrowLeft')}</a></section>`;
    app.innerHTML = renderDashboardLayout({ user: state.user, date: today, activePage: 'children', content });
    initializeDashboardLayout();
    if (!allowed) return;
    renderCards();
    initializePage();
  } catch (error) {
    console.error('Could not load children page', error);
    app.innerHTML = '<main class="load-error"><h1>تعذر تحميل صفحة الأطفال</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
  }
}

loadPage();
