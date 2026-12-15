/* =========================================
   MOODBOX STUDIO
   Frontend Login & Register - API Integration
   ========================================= */

const API_BASE_URL = window.MOODBOX_API_BASE_URL;

document.addEventListener("DOMContentLoaded", () => {
  // Tampilkan/sembunyikan kata sandi
  document.querySelectorAll("[data-toggle-password]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.togglePassword);
      if (!input) return;

      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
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
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);

    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let isValid = true;

    // Backend saat ini menerima email, belum nomor WhatsApp.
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

    const submitButton = form.querySelector('button[type="submit"]');
    setLoading(submitButton, true, "Memproses login...");

    try {
      if (!window.MOODBOX_API_CONFIG_READY)
        throw new Error("URL API produksi belum dikonfigurasi. Hubungi tim backend.");
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Login gagal. Periksa kembali akun kamu.");
      }

      if (!result.token || !result.user) {
        throw new Error("Respons login dari server tidak lengkap.");
      }

      // Simpan sesi agar dapat digunakan halaman management.
      localStorage.setItem("moodboxToken", result.token);
      localStorage.setItem("moodboxUser", JSON.stringify(result.user));

      showNotice("loginNotice", "Login berhasil. Mengalihkan halaman...", "success");

      const role = String(result.user.role || "").toLowerCase();

      window.location.href = role === "admin" ? "management.html" : "index.html";
    } catch (error) {
      showNotice(
        "loginNotice",
        error.message === "Failed to fetch"
          ? "Tidak dapat terhubung ke server. Pastikan backend Moodbox berjalan."
          : error.message,
        "error"
      );
    } finally {
      setLoading(submitButton, false, "Masuk ke Akun Studio ←");
    }
  });
}

/* =========================================
   REGISTER
   ========================================= */

function setupRegisterForm(form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const terms = document.getElementById("agreeTerms");

    let isValid = true;

    if (!window.MoodboxValidation.isValidName(name)) {
      setError("registerName", "registerNameError", "Nama minimal 2 karakter.");
      isValid = false;
    }

    if (!email) {
      setError("registerEmail", "registerEmailError", "Email wajib diisi.");
      isValid = false;
    } else if (!isValidEmail(email)) {
      setError("registerEmail", "registerEmailError", "Format email tidak valid.");
      isValid = false;
    }

    if (!window.MoodboxValidation.isValidPassword(password)) {
      setError("registerPassword", "registerPasswordError", "Kata sandi minimal 8 karakter.");
      isValid = false;
    }

    if (!confirmPassword || !window.MoodboxValidation.passwordsMatch(password, confirmPassword)) {
      setError("confirmPassword", "confirmPasswordError", "Konfirmasi kata sandi tidak sama.");
      isValid = false;
    }

    if (!window.MoodboxValidation.isTermsAccepted(terms.checked)) {
      setError("agreeTerms", "agreeTermsError", "Kamu harus menyetujui syarat dan ketentuan.");
      isValid = false;
    }

    if (!isValid) {
      showNotice("registerNotice", "Periksa kembali data yang kamu masukkan.", "error");
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    setLoading(submitButton, true, "Membuat akun...");

    try {
      if (!window.MOODBOX_API_CONFIG_READY)
        throw new Error("URL API produksi belum dikonfigurasi. Hubungi tim backend.");
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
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
        error.message === "Failed to fetch"
          ? "Tidak dapat terhubung ke server. Pastikan backend Moodbox berjalan."
          : error.message,
        "error"
      );
    } finally {
      setLoading(submitButton, false, "Buat Akun ←");
    }
  });
}

/* =========================================
   HELPER VALIDASI DAN TAMPILAN
   ========================================= */

function isValidEmail(value) {
  return window.MoodboxValidation.isValidEmail(value);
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

function setLoading(button, loading, label) {
  if (!button) return;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || label;
    delete button.dataset.originalText;
  }
}
