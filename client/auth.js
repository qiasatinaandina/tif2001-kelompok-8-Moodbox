/* =========================================
   MOODBOX STUDIO
   Frontend Login & Register - API Integration
   ========================================= */

const API_BASE_URL = "http://localhost:5000/api/v1";

document.addEventListener("DOMContentLoaded", () => {
  // Tampilkan/sembunyikan kata sandi
  document.querySelectorAll("[data-toggle-password]").forEach((button) => {
    button.addEventListener("click", () => {
      const inputId = button.dataset.togglePassword;
      const passwordInput = document.getElementById(inputId);

      if (!passwordInput) return;

      const isPassword = passwordInput.type === "password";

      passwordInput.type = isPassword ? "text" : "password";
      button.textContent = isPassword ? "Sembunyikan" : "Lihat";
      button.setAttribute("aria-pressed", String(isPassword));
      button.setAttribute(
        "aria-label",
        isPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
      );
    });
  });

  const loginForm = document.getElementById("loginForm");
  if (loginForm) setupLoginForm(loginForm);

  const registerForm = document.getElementById("registerForm");
  if (registerForm) setupRegisterForm(registerForm);

  const forgotPassword = document.getElementById("forgotPassword");
  if (forgotPassword) {
    forgotPassword.addEventListener("click", (event) => {
      event.preventDefault();
      showNotice("loginNotice", "Fitur pemulihan kata sandi belum tersedia.", "error");
    });
  }

  document.querySelectorAll('a[href="#"]').forEach((link) => {
    if (link.id === "forgotPassword" || link.closest(".terms-option")) return;

    link.addEventListener("click", (event) => event.preventDefault());
  });
});

/* =========================================
   LOGIN
   ========================================= */

function setupLoginForm(form) {
  const emailInput = document.getElementById("loginEmail");
  const passwordInput = document.getElementById("loginPassword");
  const rememberMe = document.getElementById("rememberMe");
  const submitButton = form.querySelector('[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    let isValid = true;

    if (!email) {
      setError("loginEmail", "loginEmailError", "Email wajib diisi.");
      isValid = false;
    } else if (!isValidEmail(email)) {
      setError(
        "loginEmail",
        "loginEmailError",
        "Masukkan alamat email yang valid. Login dengan nomor WhatsApp belum tersedia."
      );
      isValid = false;
    }

    if (!password) {
      setError("loginPassword", "loginPasswordError", "Kata sandi wajib diisi.");
      isValid = false;
    }

    if (!isValid) {
      showNotice("loginNotice", "Periksa kembali data yang kamu masukkan.", "error");
      return;
    }

    setLoading(submitButton, true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Login gagal. Periksa email dan kata sandi.");
      }

      if (!result.token || !result.user) {
        throw new Error("Respons login dari server tidak lengkap.");
      }

      // Hapus sesi lama sebelum menyimpan sesi baru.
      localStorage.removeItem("moodboxToken");
      sessionStorage.removeItem("moodboxToken");
      localStorage.removeItem("moodboxUser");
      sessionStorage.removeItem("moodboxUser");

      const storage = rememberMe?.checked ? localStorage : sessionStorage;

      storage.setItem("moodboxToken", result.token);
      storage.setItem("moodboxUser", JSON.stringify(result.user));

      showNotice("loginNotice", "Login berhasil. Mengalihkan halaman...", "success");

      window.setTimeout(() => {
        window.location.href = result.user.role === "admin" ? "management.html" : "index.html";
      }, 700);
    } catch (error) {
      showNotice(
        "loginNotice",
        error.message.includes("Failed to fetch")
          ? "Tidak dapat terhubung ke server. Pastikan backend berjalan di port 5000."
          : error.message,
        "error"
      );
    } finally {
      setLoading(submitButton, false);
    }
  });
}

/* =========================================
   REGISTER
   ========================================= */

function setupRegisterForm(form) {
  const nameInput = document.getElementById("registerName");
  const emailInput = document.getElementById("registerEmail");
  const passwordInput = document.getElementById("registerPassword");
  const confirmInput = document.getElementById("confirmPassword");
  const termsCheckbox = document.getElementById("agreeTerms");
  const submitButton = form.querySelector('[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmInput.value;
    let isValid = true;

    if (!name || !isValidName(name)) {
      setError("registerName", "registerNameError", "Nama minimal 2 karakter.");
      isValid = false;
    }

    if (!email || !isValidEmail(email)) {
      setError("registerEmail", "registerEmailError", "Masukkan alamat email yang valid.");
      isValid = false;
    }

    if (!password || !isValidPassword(password)) {
      setError("registerPassword", "registerPasswordError", "Kata sandi minimal 8 karakter.");
      isValid = false;
    }

    if (!confirmPassword || !passwordsMatch(password, confirmPassword)) {
      setError("confirmPassword", "confirmPasswordError", "Konfirmasi kata sandi tidak sama.");
      isValid = false;
    }

    if (!isTermsAccepted(termsCheckbox.checked)) {
      setError("agreeTerms", "agreeTermsError", "Kamu harus menyetujui syarat dan ketentuan.");
      isValid = false;
    }

    if (!isValid) {
      showNotice("registerNotice", "Masih ada data yang perlu diperbaiki.", "error");
      return;
    }

    setLoading(submitButton, true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Registrasi gagal.");
      }

      showNotice(
        "registerNotice",
        "Registrasi berhasil! Silakan masuk menggunakan akun yang baru dibuat.",
        "success"
      );

      form.reset();
    } catch (error) {
      showNotice(
        "registerNotice",
        error.message.includes("Failed to fetch")
          ? "Tidak dapat terhubung ke server. Pastikan backend berjalan."
          : error.message,
        "error"
      );
    } finally {
      setLoading(submitButton, false);
    }
  });
}

/* =========================================
   HELPER
   ========================================= */

function isValidEmail(value) {
  return window.MoodboxValidation.isValidEmail(value);
}

function isValidName(value) {
  return window.MoodboxValidation.isValidName(value);
}

function isValidPassword(value) {
  return window.MoodboxValidation.isValidPassword(value);
}

function passwordsMatch(password, confirmation) {
  return window.MoodboxValidation.passwordsMatch(password, confirmation);
}

function isTermsAccepted(accepted) {
  return window.MoodboxValidation.isTermsAccepted(accepted);
}

function setError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);

  if (input) input.setAttribute("aria-invalid", "true");
  if (error) error.textContent = message;
}

function clearErrors(form) {
  form.querySelectorAll(".error-message").forEach((element) => {
    element.textContent = "";
  });

  form.querySelectorAll('[aria-invalid="true"]').forEach((input) => {
    input.removeAttribute("aria-invalid");
  });

  const notice = form.querySelector(".auth-notice");

  if (notice) {
    notice.textContent = "";
    notice.className = "auth-notice";
  }
}

function showNotice(elementId, message, type) {
  const element = document.getElementById(elementId);
  if (!element) return;

  element.textContent = message;
  element.className = `auth-notice ${type}`;
}

function setLoading(button, loading) {
  if (!button) return;

  button.disabled = loading;
  button.dataset.originalText ??= button.textContent;
  button.textContent = loading ? "Memproses..." : button.dataset.originalText;
}
