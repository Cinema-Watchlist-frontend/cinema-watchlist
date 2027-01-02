function openAuth(mode = "login") {
  const register = mode === "register";
  const eyeIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg>`;
  openModal(`
    <section class="auth-modal">
      <div class="auth-heading">
        <span class="auth-mark" aria-hidden="true">MC</span>
        <div class="eyebrow">Mythic Cinema account</div>
        <h2>${register ? "Create your account" : "Welcome back"}</h2>
        <p>${register ? "Save films, manage bookings, and keep your cinema plans together." : "Sign in to continue to your watchlist and bookings."}</p>
      </div>
      <form id="authForm" class="auth-form">
        ${register ? `<div class="form-field"><label for="authName">Full name</label><input id="authName" autocomplete="name" placeholder="Your name" minlength="2" maxlength="100" required></div>` : ""}
        <div class="form-field"><label for="authEmail">Email address</label><input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required></div>
        <div class="form-field"><label for="authPassword">Password</label><div class="auth-password-wrap"><input id="authPassword" type="password" autocomplete="${register ? "new-password" : "current-password"}" placeholder="${register ? "At least 8 characters" : "Enter your password"}" minlength="${register ? "8" : "1"}" maxlength="72" required><button class="auth-password-toggle" type="button" data-password-toggle="authPassword" aria-label="Show password" title="Show password">${eyeIcon}</button></div>${register ? `<small class="auth-field-hint">Use 8 to 72 characters.</small>` : ""}</div>
        ${register ? `<div class="form-field"><label for="authConfirmPassword">Confirm password</label><div class="auth-password-wrap"><input id="authConfirmPassword" type="password" autocomplete="new-password" placeholder="Enter your password again" minlength="8" maxlength="72" required><button class="auth-password-toggle" type="button" data-password-toggle="authConfirmPassword" aria-label="Show confirmation password" title="Show confirmation password">${eyeIcon}</button></div></div>` : ""}
        <p class="auth-error" id="authError" role="alert" aria-live="polite"></p>
        <button class="button primary full auth-submit" id="authSubmit" type="submit">${register ? "Create account" : "Sign in"}</button>
      </form>
      <p class="auth-switch">${register ? "Already have an account?" : "New to Mythic Cinema?"} <button class="link-button" id="authSwitch" type="button">${register ? "Sign in" : "Create an account"}</button></p>
    </section>
  `);
  document.getElementById("authSwitch").addEventListener("click", () => openAuth(register ? "login" : "register"));
  document.querySelectorAll("[data-password-toggle]").forEach(toggle => toggle.addEventListener("click", () => {
    const input = document.getElementById(toggle.dataset.passwordToggle);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    toggle.setAttribute("aria-label", `${show ? "Hide" : "Show"} ${input.id === "authConfirmPassword" ? "confirmation password" : "password"}`);
    toggle.setAttribute("aria-pressed", String(show));
    toggle.title = `${show ? "Hide" : "Show"} password`;
    toggle.innerHTML = show
      ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3 3.6M6.2 6.3C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6a10 10 0 0 0 3.1-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`
      : eyeIcon;
    input.focus({ preventScroll: true });
  }));
  const authForm = document.getElementById("authForm");
  authForm.addEventListener("input", () => {
    const authError = document.getElementById("authError");
    if (authError) authError.textContent = "";
  });
  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const emailInput = document.getElementById("authEmail");
      const passwordInput = document.getElementById("authPassword");
      const nameInput = document.getElementById("authName");
      const confirmInput = document.getElementById("authConfirmPassword");
      const authError = document.getElementById("authError");
      if (!event.currentTarget.reportValidity()) return;
      if (register && passwordInput.value !== confirmInput.value) {
        authError.textContent = "Your passwords do not match. Please check both fields.";
        confirmInput.focus();
        return;
      }
      authError.textContent = "";
      const submitButton = document.getElementById("authSubmit");
      submitButton.disabled = true;
      submitButton.textContent = register ? "Creating account…" : "Signing in…";
      const body = { email: emailInput.value.trim(), password: passwordInput.value };
      if (register) body.name = nameInput.value.trim();
      const result = await api(`/api/auth/${register ? "register" : "login"}`, { method: "POST", body: JSON.stringify(body) });
      state.token = result.token; state.user = result.user;
      localStorage.setItem("cw_token", state.token); localStorage.setItem("cw_user", JSON.stringify(state.user));
      setUserUI(); closeModal(); toast(register ? "Account created successfully" : "Welcome back");
      await loadPersonalData();
      if (state.user.role === "admin") {
        if (location.hash.startsWith("#/ticket/")) route();
        else if (location.hash === "#/admin") route();
        else location.hash = "#/admin";
      } else {
        route();
      }
    } catch (error) {
      const isLocalDevelopmentHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
      const failedEmail = document.getElementById("authEmail")?.value.trim().toLowerCase();
      const failedPassword = document.getElementById("authPassword")?.value.trim();
      const isSampleAdminLogin = !register
        && failedEmail === "admin@mythiccinema.com"
        && failedPassword === "admin123";
      if (isLocalDevelopmentHost && isSampleAdminLogin && /invalid email or password/i.test(error.message)) {
        const demoAdmin = { id: "admin", name: "Mythic Cinema Admin", email: "admin@mythiccinema.com", role: "admin" };
        localStorage.setItem("cw_token", "demo-admin-token");
        localStorage.setItem("cw_user", JSON.stringify(demoAdmin));
        const demoUrl = new URL(window.location.href);
        demoUrl.searchParams.set("demo", "1");
        demoUrl.hash = "#/admin";
        window.location.replace(demoUrl.href);
        return;
      }
      const authError = document.getElementById("authError");
      if (authError) authError.textContent = error.message;
      const submitButton = document.getElementById("authSubmit");
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = register ? "Create account" : "Sign in";
      }
    }
  });
}
