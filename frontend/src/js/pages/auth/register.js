import '../../../css/input.css';
import '../../../css/pages/register.css';
import { renderIcon } from '../../components/icon.js';
import { registerAdmin } from '../../services/auth.service.js';

const icon = (name) => renderIcon(name);
const app = document.querySelector('#app');

app.innerHTML = `
  <main class="register-screen">
    <div class="register-orb register-orb-one"></div>
    <div class="register-orb register-orb-two"></div>
    <section class="register-shell" aria-labelledby="register-title">
      <aside class="register-aside">
        <a class="register-brand" href="/" aria-label="نظام إدارة الحضانة">
          <span class="register-brand-icon">${icon('childCare')}</span>
          <span><strong>روضة براعم الأمل</strong><small>نظام إدارة الحضانة</small></span>
        </a>
        <div class="register-aside-content">
          <span class="register-eyebrow">إعداد آمن للنظام</span>
          <h2>بداية منظمة<br>لإدارة أفضل.</h2>
          <p>أنشئ حساب المدير الأول لتجهيز النظام وإدارة بيانات الحضانة وفريق العمل من مكان واحد.</p>
          <div class="register-security-note">
            <span>${icon('lock')}</span>
            <p><strong>تسجيل لمرة واحدة</strong><small>بعد إنشاء حساب المدير، يُغلق التسجيل.</small></p>
          </div>
        </div>
        <div class="register-aside-footer"><span></span> مساحة إعداد المدير</div>
        <div class="register-decoration decoration-one"></div>
        <div class="register-decoration decoration-two"></div>
      </aside>

      <div class="register-main">
        <a class="register-back" href="/pages/login.html">${icon('arrowLeft')} <span>العودة لتسجيل الدخول</span></a>
        <div class="register-form-wrap">
          <div class="register-heading">
            <span class="register-heading-icon">${icon('userPlus')}</span>
            <span class="register-step">إعداد أول مرة <b>01 / 01</b></span>
            <h1 id="register-title">إنشاء حساب المدير</h1>
            <p>أدخل بيانات المدير وكود التفعيل لإعداد الحساب الأول.</p>
          </div>

          <div class="register-alert" data-register-alert role="alert" aria-live="assertive" hidden>
            <span class="register-alert-icon">${icon('info')}</span>
            <p data-register-error></p>
            <button type="button" data-dismiss-alert aria-label="إغلاق التنبيه">${icon('close')}</button>
          </div>

          <form class="register-form" data-register-form novalidate>
            <label class="register-field">
              <span>الاسم بالكامل <b>*</b></span>
              <span class="register-input-wrap">${icon('user')}<input name="name" type="text" autocomplete="name" maxlength="120" placeholder="اكتب اسم المدير" required></span>
              <small data-field-error="name"></small>
            </label>
            <label class="register-field">
              <span>البريد الإلكتروني <b>*</b></span>
              <span class="register-input-wrap">${icon('mail')}<input name="email" type="email" dir="ltr" autocomplete="email" maxlength="254" placeholder="manager@example.com" required></span>
              <small data-field-error="email"></small>
            </label>
            <div class="register-field-row">
              <label class="register-field">
                <span>كلمة المرور <b>*</b></span>
                <span class="register-input-wrap">${icon('key')}<input name="password" type="password" dir="ltr" autocomplete="new-password" minlength="8" placeholder="8 أحرف على الأقل" required><button class="register-password-toggle" type="button" data-toggle-password="password" aria-label="إظهار كلمة المرور">${icon('eye')}</button></span>
                <small data-field-error="password"></small>
              </label>
              <label class="register-field">
                <span>تأكيد كلمة المرور <b>*</b></span>
                <span class="register-input-wrap">${icon('lock')}<input name="confirmPassword" type="password" dir="ltr" autocomplete="new-password" minlength="8" placeholder="أعد كتابة كلمة المرور" required><button class="register-password-toggle" type="button" data-toggle-password="confirmPassword" aria-label="إظهار تأكيد كلمة المرور">${icon('eye')}</button></span>
                <small data-field-error="confirmPassword"></small>
              </label>
            </div>
            <label class="register-field">
              <span>كود التفعيل السري <b>*</b></span>
              <span class="register-input-wrap">${icon('lock')}<input name="bootstrapCode" type="password" dir="ltr" autocomplete="off" maxlength="256" placeholder="أدخل كود التفعيل الذي استلمته" required><button class="register-password-toggle" type="button" data-toggle-password="bootstrapCode" aria-label="إظهار كود التفعيل">${icon('eye')}</button></span>
              <small class="register-field-hint">الكود للتحقق من صلاحية إنشاء حساب المدير الأول.</small>
              <small data-field-error="bootstrapCode"></small>
            </label>
            <button class="register-submit" type="submit" data-submit-register>
              <span data-submit-label>إنشاء حساب المدير</span>${icon('arrowLeft')}
            </button>
          </form>
          <p class="register-privacy">${icon('lock')} بياناتك تُرسل بشكل آمن إلى الخادم ولا تُحفظ كلمة المرور في المتصفح.</p>
        </div>
        <footer class="register-footer">© ${new Date().getFullYear()} روضة براعم الأمل</footer>
      </div>
    </section>
  </main>`;

const form = app.querySelector('[data-register-form]');
const fields = ['name', 'email', 'password', 'confirmPassword', 'bootstrapCode'];
const inputs = Object.fromEntries(fields.map((name) => [name, form.elements.namedItem(name)]));
const alertBox = app.querySelector('[data-register-alert]');
const submitButton = app.querySelector('[data-submit-register]');
const submitLabel = app.querySelector('[data-submit-label]');

function setFieldError(name, message) {
  app.querySelector(`[data-field-error="${name}"]`).textContent = message;
  inputs[name].setAttribute('aria-invalid', 'true');
}

function clearErrors() {
  alertBox.hidden = true;
  fields.forEach((name) => {
    app.querySelector(`[data-field-error="${name}"]`).textContent = '';
    inputs[name].removeAttribute('aria-invalid');
  });
}

app.querySelector('[data-dismiss-alert]').addEventListener('click', () => { alertBox.hidden = true; });

app.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = inputs[button.dataset.togglePassword];
    const revealing = input.type === 'password';
    input.type = revealing ? 'text' : 'password';
    button.innerHTML = icon(revealing ? 'eyeOff' : 'eye');
    button.setAttribute('aria-label', revealing ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();
  const name = inputs.name.value.trim();
  const email = inputs.email.value.trim();
  const password = inputs.password.value;
  const confirmPassword = inputs.confirmPassword.value;
  const bootstrapCode = inputs.bootstrapCode.value;
  let valid = true;

  if (name.length < 2) { setFieldError('name', 'اكتب الاسم بالكامل.'); valid = false; }
  if (!email || !inputs.email.validity.valid) { setFieldError('email', 'أدخل بريدًا إلكترونيًا صحيحًا.'); valid = false; }
  if (password.length < 8) { setFieldError('password', 'كلمة المرور لازم تكون 8 أحرف على الأقل.'); valid = false; }
  if (confirmPassword !== password || !confirmPassword) { setFieldError('confirmPassword', 'تأكيد كلمة المرور غير مطابق.'); valid = false; }
  if (!bootstrapCode.trim()) { setFieldError('bootstrapCode', 'أدخل كود التفعيل السري.'); valid = false; }
  if (!valid) return;

  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  submitLabel.textContent = 'جارٍ إنشاء الحساب…';
  try {
    await registerAdmin({ name, email, password, bootstrapCode });
    window.location.assign('/pages/login.html');
  } catch (error) {
    app.querySelector('[data-register-error]').textContent = error.message || 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.';
    alertBox.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
    submitLabel.textContent = 'إنشاء حساب المدير';
  }
});

fields.forEach((name) => inputs[name].addEventListener('input', clearErrors));
