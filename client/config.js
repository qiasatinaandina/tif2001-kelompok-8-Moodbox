/* =========================================
   MOODBOX STUDIO
   Shared API Configuration
   ========================================= */

(() => {
  "use strict";

  const hostname = window.location.hostname;
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";

  const LOCAL_API_URL = "http://localhost:5000/api/v1";

  // Isi setelah URL backend produksi tersedia.
  const PRODUCTION_API_URL = "https://moodbox-server.vercel.app/api/v1";

  const API_BASE_URL = isLocal ? LOCAL_API_URL : PRODUCTION_API_URL;

  window.MOODBOX_API_BASE_URL = API_BASE_URL;
  window.MOODBOX_API_CONFIG_READY = Boolean(API_BASE_URL);

  if (!window.MOODBOX_API_CONFIG_READY) {
    console.error("Moodbox: URL API produksi belum dikonfigurasi. Hubungi tim backend.");
  }
})();
