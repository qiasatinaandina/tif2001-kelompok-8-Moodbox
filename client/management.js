(() => {
  "use strict";
  const API_BASE_URL = window.MOODBOX_API_BASE_URL;
  const TOKEN_KEY = "moodboxToken";
  const $ = (id) => document.getElementById(id);
  const tableBody = $("packageTableBody");
  const dialog = $("packageDialog");
  const form = $("packageForm");
  const token = localStorage.getItem(TOKEN_KEY);
  let packages = [];
  let currentPage = 1;
  let pageSize = 5;
  let searchTerm = "";
  let category = "all";
  let selectedFile = null;
  let toastTimer;
  let searchTimer;
  let categories = [];
  const rupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  }
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2400);
  }
  async function apiRequest(path, options = {}) {
    if (!window.MOODBOX_API_CONFIG_READY)
      throw new Error("URL API produksi belum dikonfigurasi. Hubungi tim backend.");
    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem("moodboxUser");
        window.location.href = "login.html";
      }
      throw new Error(
        result.message ||
          result.error ||
          `Permintaan gagal
(${response.status})`
      );
    }
    return result;
  }
  async function loadCategories() {
    try {
      const result = await apiRequest("/categories");
      categories = result.data || [];
      updateCategoryOptions();
      $("totalCategories").textContent = categories.length;
    } catch (error) {
      console.error("Gagal memuat kategori:", error);
    }
  }

  async function loadDashboardMetrics() {
    try {
      const result = await apiRequest("/dashboard/metrics");
      const metrics = result.data || {};
      $("totalPackages").textContent = metrics.total_packages ?? 0;
      $("totalCategories").textContent = metrics.total_categories ?? 0;
    } catch (error) {
      console.error("Gagal memuat statistik:", error);
    }
  }
  function updateCategoryOptions() {
    const filter = $("categoryFilter");
    const formSelect = $("packageCategory");
    const currentFilter = category;

    filter.innerHTML =
      '<option value="all">Semua kategori</option>' +
      categories
        .map((item) => `<option value="${item.id}">${escapeHTML(item.name)}</option>`)
        .join("");

    formSelect.innerHTML =
      '<option value="">Pilih kategori</option>' +
      categories
        .map((item) => `<option value="${item.id}">${escapeHTML(item.name)}</option>`)
        .join("");

    filter.value = currentFilter;
  }

  function updateStats(totalRows = packages.length) {
    $("visiblePackages").textContent = totalRows;
  }
  function renderRows() {
    if (!packages.length) {
      tableBody.innerHTML = "";
      $("emptyState").hidden = false;
      return;
    }
    $("emptyState").hidden = true;
    tableBody.innerHTML = packages
      .map((item) => {
        const image = item.image_url
          ? `<img
  src="${escapeHTML(item.image_url)}"
  alt=""
/>`
          : "M";
        const status = item.is_active ? "Aktif" : "Nonaktif";
        return `
<tr>
  <td>
    <div class="package-cell">
      <div class="package-thumb">${image}</div>
      <div>
        <strong>${escapeHTML(item.name)}</strong>
        <small>
          ${escapeHTML(item.description || "Tidak ada deskripsi")}  |  ${Number(item.duration_min)}
          menit  |  Maks. ${Number(item.max_pax)} orang
        </small>
      </div>
    </div>
  </td>
  <td>
    <span class="category-pill"> ${escapeHTML(item.category_name || "Tidak diketahui")} </span>
  </td>
  <td class="price">${rupiah(item.price)}</td>
  <td>
    <span class="status-pill">${status}</span>
  </td>
  <td class="actions">
    <button
      class="icon-btn"
      type="button"
      data-action="edit"
      data-id="${item.id}"
      aria-label="Edit ${escapeHTML(item.name)}"
      title="Edit"
    >
      Edit
    </button>
    <button
      class="icon-btn delete"
      type="button"
      data-action="delete"
      data-id="${item.id}"
      aria-label="Hapus ${escapeHTML(item.name)}"
      title="Hapus"
    >
      Hapus
    </button>
  </td>
</tr>
`;
      })
      .join("");
  }
  function makePageButton(label, page, disabled, active) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `page-btn${active ? " active" : ""}`;
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener("click", () => {
      currentPage = page;
      loadPackages();
    });
    return button;
  }

  function renderPagination(meta) {
    const nav = $("pagination");
    const totalPages = Math.max(1, Number(meta.totalPages) || 1);
    const totalRows = Number(meta.totalRows) || 0;
    nav.innerHTML = "";
    nav.append(makePageButton("<", currentPage - 1, currentPage <= 1, false));
    for (let page = 1; page <= totalPages; page++) {
      nav.append(makePageButton(String(page), page, false, page === currentPage));
    }
    nav.append(makePageButton(">", currentPage + 1, currentPage >= totalPages, false));
    const start = totalRows ? (currentPage - 1) * pageSize + 1 : 0;
    const end = Math.min(currentPage * pageSize, totalRows);
    $("paginationInfo").textContent = `Menampilkan ${start}-${end} dari
${totalRows} data`;
  }
  async function loadPackages() {
    tableBody.innerHTML = `
<tr>
  <td colspan="5">Memuat data paket...</td>
</tr>
`;
    $("emptyState").hidden = true;
    const params = new URLSearchParams({ page: String(currentPage), limit: String(pageSize) });
    if (searchTerm) {
      params.set("search", searchTerm);
    }
    if (category !== "all") {
      params.set("category", category);
    }
    try {
      const result = await apiRequest(`/packages?${params.toString()}`);
      packages = result.data || [];
      renderRows();
      renderPagination(result.meta || {});
      updateStats(result.meta?.totalRows ?? packages.length);
    } catch (error) {
      tableBody.innerHTML = `
<tr>
  <td colspan="5">Gagal memuat paket: ${escapeHTML(error.message)}</td>
</tr>
`;
      $("emptyState").hidden = true;
      showToast(error.message);
    }
  }
  function updateImagePreview() {
    const preview = $("imagePreview");
    const area = $("uploadArea");
    if (selectedFile) {
      preview.src = URL.createObjectURL(selectedFile);
      preview.hidden = false;
      area.querySelector(".upload-symbol").hidden = true;
      area.querySelector("strong").textContent = "Gambar dipilih";
      area.querySelector("small").textContent = "Klik untuk mengganti gambar";
      return;
    }
    preview.removeAttribute("src");
    preview.hidden = true;
    area.querySelector(".upload-symbol").hidden = false;
    area.querySelector("strong").textContent = "Pilih gambar untuk diunggah";
    area.querySelector("small").textContent = "JPG, PNG, WEBP  |  Maksimal 2 MB";
  }
  function openForm(item = null) {
    form.reset();
    $("formError").textContent = "";
    $("packageId").value = item ? item.id : "";
    $("dialogTitle").textContent = item ? "Edit Paket" : "Tambah Paket";
    $("savePackageBtn").textContent = item ? "Simpan Perubahan" : "Simpan Paket";
    $("packageName").value = item?.name || "";
    $("packageCategory").value = item ? String(item.category_id) : "";
    $("packagePrice").value = item?.price ?? "";
    $("packageDuration").value = item?.duration_min ?? "";
    $("packageMaxPax").value = item?.max_pax ?? "";
    $("packageDescription").value = item?.description || "";
    selectedFile = null;
    if (item?.image_url) {
      $("imagePreview").src = item.image_url;
      $("imagePreview").hidden = false;
      $("uploadArea").querySelector(".upload-symbol").hidden = true;
      $("uploadArea").querySelector("strong").textContent = "Gambar saat ini";
      $("uploadArea").querySelector("small").textContent = "Klik untuk mengganti gambar";
    } else {
      updateImagePreview();
    }
    dialog.showModal();
    $("packageName").focus();
  }
  $("packageImageInput").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];

    if (!allowed.includes(file.type)) {
      $("formError").textContent = "Format gambar harus JPG, PNG, atau WEBP.";
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      $("formError").textContent = "Ukuran gambar maksimal 2 MB.";
      event.target.value = "";
      return;
    }

    selectedFile = file;
    $("formError").textContent = "";
    updateImagePreview();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = $("packageId").value;
    const name = $("packageName").value.trim();
    const categoryId = $("packageCategory").value;
    const price = Number($("packagePrice").value);
    const duration = Number($("packageDuration").value);
    const maxPax = Number($("packageMaxPax").value);
    const description = $("packageDescription").value.trim();

    if (
      !name ||
      !categoryId ||
      !Number.isInteger(price) ||
      price < 0 ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      !Number.isInteger(maxPax) ||
      maxPax < 1
    ) {
      $("formError").textContent = "Periksa nama, kategori, harga, durasi, dan kapasitas.";
      return;
    }

    const formData = new FormData();
    formData.append("name", name);
    formData.append("category_id", categoryId);
    formData.append("price", String(price));
    formData.append("duration_min", String(duration));
    formData.append("max_pax", String(maxPax));
    formData.append("description", description);
    formData.append("is_active", "true");

    if (selectedFile) {
      formData.append("image", selectedFile);
    }

    const saveButton = $("savePackageBtn");
    saveButton.disabled = true;
    try {
      const path = id ? `/packages/${id}` : "/packages";
      await apiRequest(path, { method: id ? "PUT" : "POST", body: formData });
      dialog.close();
      currentPage = 1;
      showToast(id ? "Paket berhasil diperbarui." : "Paket berhasil ditambahkan.");
      await loadPackages();
    } catch (error) {
      $("formError").textContent = error.message;
    } finally {
      saveButton.disabled = false;
    }
  });
  tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = Number(button.dataset.id);
    const item = packages.find((entry) => entry.id === id);
    if (!item) return;
    if (button.dataset.action === "edit") {
      openForm(item);
      return;
    }
    if (
      button.dataset.action === "delete" &&
      window.confirm(`Hapus paket "${item.name}" dari database?`)
    ) {
      try {
        await apiRequest(`/packages/${id}`, { method: "DELETE" });
        showToast("Paket berhasil dihapus.");
        await loadPackages();
      } catch (error) {
        showToast(error.message);
      }
    }
  });
  $("searchInput").addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchTerm = event.target.value.trim();
      currentPage = 1;
      loadPackages();
    }, 300);
  });
  $("categoryFilter").addEventListener("change", (event) => {
    category = event.target.value;
    currentPage = 1;
    loadPackages();
  });
  $("pageSize").addEventListener("change", (event) => {
    pageSize = Number(event.target.value);
    currentPage = 1;
    loadPackages();
  });
  $("addPackageBtn").addEventListener("click", () => openForm());
  $("closeDialogBtn").addEventListener("click", () => dialog.close());
  $("cancelDialogBtn").addEventListener("click", () => dialog.close());
  $("resetFiltersBtn").addEventListener("click", () => {
    $("searchInput").value = "";
    category = "all";
    searchTerm = "";
    $("categoryFilter").value = "all";
    currentPage = 1;
    loadPackages();
  });
  $("searchInput").addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      $("searchInput").focus();
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  if (!token) {
    window.location.href = "login.html";
    return;
  }

  async function initializeManagement() {
    await Promise.all([loadCategories(), loadDashboardMetrics()]);
    await loadPackages();
  }

  initializeManagement();
})();
