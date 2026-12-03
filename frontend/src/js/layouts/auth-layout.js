import { renderIcon } from '../components/icon.js';

const icon = (name, className = '') => renderIcon(name, className);

export function renderAuthLayout() {
  return `<main class="auth-screen"><div class="auth-glow auth-glow-top"></div><div class="auth-glow auth-glow-bottom"></div>
    <section class="auth-card" aria-label="تسجيل الدخول">
      <div class="auth-form-panel">
        <div class="auth-form-main">
          <header class="auth-brand-row"><a class="auth-brand" href="/" aria-label="روضة براعم الأمل"><span class="auth-brand-mark">${icon('childCare')}</span><span><strong>نظام إدارة الحضانة</strong><small>المنظومة الإدارية الموحدة</small></span></a><span class="auth-admin-chip"><i></i> لوحة الإدارة</span></header>
          <div class="auth-welcome"><h1>مرحبًا بعودتك!</h1><p>سجّل الدخول للمتابعة إلى لوحة التحكم الإدارية.</p></div>
          <div class="auth-alert" data-auth-alert role="alert" aria-live="assertive" hidden><span class="auth-alert-icon">${icon('info')}</span><div><strong>تعذر تسجيل الدخول</strong><p data-auth-error></p></div><button type="button" data-dismiss-alert aria-label="إغلاق التنبيه">${icon('close')}</button></div>
          <form class="auth-form" data-login-form novalidate>
            <label class="auth-field"><span>البريد الإلكتروني الإداري <b>*</b></span><span class="auth-input-wrap">${icon('mail')}<input name="email" type="email" dir="ltr" autocomplete="username" placeholder="admin@rawda-system.sa" required></span><small data-field-error="email"></small></label>
            <label class="auth-field"><span>كلمة المرور <b>*</b></span><span class="auth-input-wrap">${icon('key')}<input name="password" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••••" required><button type="button" class="auth-password-toggle" data-toggle-password aria-label="إظهار كلمة المرور">${icon('eye')}</button></span><small data-field-error="password"></small></label>
            <label class="auth-remember"><input name="remember" type="checkbox" checked><span>تذكرني على هذا الجهاز</span></label>
            <button class="auth-submit" type="submit" data-submit-login><span data-submit-label>تسجيل الدخول</span>${icon('arrowLeft')}</button>
          </form>
        </div>
        <footer class="auth-policy">${icon('lock')}<p>نظام داخلي محمي ومخصص فقط للإدارة وطاقم العمل المعتمد.</p></footer>
      </div>
      <aside class="auth-showcase">
        <div class="auth-showcase-glow one"></div><div class="auth-showcase-glow two"></div>
        <div class="auth-feature-chips"><span>${icon('attendance')} متابعة الحضور اليومي</span><span>${icon('checkin')} سجلات معتمدة</span><span>${icon('chart')} تقارير دقيقة</span></div>
        <div class="auth-showcase-art"><div class="auth-illustration" aria-hidden="true"><img src="/images/illustrations/login-nursery.svg" alt=""></div><div class="auth-live-card"><span class="auth-live-icon">${icon('attendance')}</span><span><strong>\u062d\u0636\u0648\u0631 \u0627\u0644\u0641\u0635\u0648\u0644 \u0627\u0644\u0646\u0634\u0637\u0629</strong><small>\u0645\u062a\u0627\u0628\u0639\u0629 \u064a\u0648\u0645\u064a\u0629 \u0644\u0633\u062c\u0644\u0627\u062a \u0627\u0644\u062d\u0636\u0648\u0631</small></span><b>\u0645\u0628\u0627\u0634\u0631</b></div></div>
        <div class="auth-showcase-copy"><h2>إدارة أسهل لحضانة أكثر تنظيمًا</h2><p>منظومة متكاملة لمتابعة حضور الأطفال وسجلاتهم وإدارة الأنشطة اليومية بكفاءة وسلاسة.</p></div>
      </aside>
    </section>
  </main>`;
}
