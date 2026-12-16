(function (global) {
  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isValidEmailOrPhone(value) {
    if (isValidEmail(value)) return true;

    const normalized = value.replace(/[\s()-]/g, "");
    return /^(?:\+62|62|0)8\d{7,12}$/.test(normalized);
  }

  function isValidName(value) {
    return value.trim().length >= 2;
  }

  function isValidPassword(value) {
    return value.length >= 8;
  }

  function passwordsMatch(password, confirmation) {
    return password === confirmation;
  }

  function isTermsAccepted(accepted) {
    return accepted === true;
  }

  const validation = {
    isValidEmail,
    isValidEmailOrPhone,
    isValidName,
    isValidPassword,
    passwordsMatch,
    isTermsAccepted,
  };

  global.MoodboxValidation = validation;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = validation;
  }
})(typeof window !== "undefined" ? window : globalThis);
