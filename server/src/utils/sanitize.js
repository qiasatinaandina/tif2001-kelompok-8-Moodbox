// Sanitasi teks bebas: rapikan spasi, buang karakter kontrol dan tanda < >
function cleanText(value, max = 255) {
  if (value === undefined || value === null) return '';
  const collapsed = String(value).replace(/\s+/g, ' ').replace(/[<>]/g, '');
  const noControl = Array.from(collapsed)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  return noControl.trim().slice(0, max);
}

// Sisakan angka dan satu tanda + di awal
function cleanPhone(value) {
  return String(value || '')
    .trim()
    .replace(/[^\d+]/g, '')
    .replace(/(?!^)\+/g, '');
}

function isValidPhone(phone) {
  return /^\+?\d{9,15}$/.test(phone);
}

function isValidEmail(email) {
  return email.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { cleanText, cleanPhone, isValidPhone, isValidEmail };
