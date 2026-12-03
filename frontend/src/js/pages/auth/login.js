import '../../../css/input.css';
import '../../../css/pages/auth.css';
import { renderAuthLayout } from '../../layouts/auth-layout.js';
import { loginUser } from '../../services/auth.service.js';
import { renderIcon } from '../../components/icon.js';

const app = document.querySelector('#app');
app.innerHTML = renderAuthLayout();

const form = document.querySelector('[data-login-form]');
const emailInput = form.elements.namedItem('email');
const passwordInput = form.elements.namedItem('password');
const alertBox = document.querySelector('[data-auth-alert]');
const submitButton = document.querySelector('[data-submit-login]');
const submitLabel = document.querySelector('[data-submit-label]');

function showError(message) {
  document.querySelector('[data-auth-error]').textContent = message;
  alertBox.hidden = false;
}

function clearErrors() {
  alertBox.hidden = true;
  document.querySelectorAll('[data-field-error]').forEach((field) => { field.textContent = ''; });
  form.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.removeAttribute('aria-invalid'));
}

document.querySelector('[data-dismiss-alert]').addEventListener('click', () => { alertBox.hidden = true; });

document.querySelector('[data-toggle-password]').addEventListener('click', (event) => {
  const button = event.currentTarget;
  const revealing = passwordInput.type === 'password';
  passwordInput.type = revealing ? 'text' : 'password';
  button.innerHTML = renderIcon(revealing ? 'eyeOff' : 'eye');
  button.setAttribute('aria-label', revealing ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  let valid = true;
  if (!email || !emailInput.validity.valid) {
    document.querySelector('[data-field-error="email"]').textContent = 'أدخل بريدًا إلكترونيًا صحيحًا.';
    emailInput.setAttribute('aria-invalid', 'true');
    valid = false;
  }
  if (!password.trim()) {
    document.querySelector('[data-field-error="password"]').textContent = 'أدخل كلمة المرور.';
    passwordInput.setAttribute('aria-invalid', 'true');
    valid = false;
  }
  if (!valid) return;

  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  submitLabel.textContent = 'جارٍ تسجيل الدخول…';
  try {
    await loginUser({ email, password, remember: form.elements.namedItem('remember').checked });
    window.location.assign('/pages/dashboard.html');
  } catch (error) {
    showError(error.message || 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.');
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
    submitLabel.textContent = 'تسجيل الدخول';
  }
});

emailInput.addEventListener('input', clearErrors);
passwordInput.addEventListener('input', clearErrors);
