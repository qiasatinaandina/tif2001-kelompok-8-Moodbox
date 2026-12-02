(() => {
  "use strict";

  const API = "http://localhost:5000/api/v1";

  const $ = (id) => document.getElementById(id);

  const elements = {
    table: $("packageTableBody"),
    dialog: $("packageDialog"),
    form: $("packageForm"),
    search: $("searchInput"),
    categoryFilter: $("categoryFilter"),
    categoryInput: $("packageCategory"),
    pageSize: $("pageSize"),
    pagination: $("pagination"),
    paginationInfo: $("paginationInfo"),
    emptyState: $("emptyState"),
    formError: $("formError"),
    imageInput: $("packageImageInput"),
    imagePreview: $("imagePreview"),
    uploadArea: $("uploadArea"),
    toast: $("toast"),
  };

  let packages = [];
  let categories = [];
  let currentPage = 1;
  let totalPages = 1;
  let totalRows = 0;
  let selectedFile = null;
  let editingPackage = null;
  let toastTimer;
  let searchTimer;
  let previewUrl = null;

  function getToken() {
    return localStorage.getItem("moodboxToken") || sessionStorage.getItem("moodboxToken");
  }

  async function apiFetch(path, options = {}) {
    const token = getToken();

    if (!token) {
      throw new Error("Token login tidak ditemukan. Silakan login kembali.");
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    };

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers,
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error(result.message || "Akses ditolak. Periksa akun admin.");
      }

      throw new Error(result.message || "Terjadi kesalahan pada server.");
    }

    return result;
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elements.toast.classList.remove("show");
    }, 3000);
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };

      return entities[char];
    });
  }

  function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  async function loadCategories() {
    const result = await apiFetch("/categories");

    categories = result.data || [];

    const options = categories
      .map((category) => `<option value="${category.id}">${escapeHTML(category.name)}</option>`)
      .join("");

    elements.categoryFilter.innerHTML = '<option value="all">Semua kategori</option>' + options;

    elements.categoryInput.innerHTML = '<option value="">Pilih kategori</option>' + options;

    $("totalCategories").textContent = categories.length;
  }

  async function loadDashboard() {
    const result = await apiFetch("/dashboard/metrics");
    const data = result.data;

    $("totalPackages").textContent = data.total_packages ?? 0;
  }

  async function loadPackages() {
    elements.table.innerHTML =
      '<tr><td colspan="5" style="text-align:center">Memuat data...</td></tr>';

    const params = new URLSearchParams({
      page: currentPage,
      limit: elements.pageSize.value,
    });

    const search = elements.search.value.trim();
    const category = elements.categoryFilter.value;

    if (search) params.set("search", search);
    if (category !== "all") params.set("category", category);

    try {
      const result = await apiFetch(`/packages?${params.toString()}`);

      packages = result.data || [];

      totalRows = result.meta?.totalRows ?? packages.length;
      totalPages = result.meta?.totalPages ?? 1;
      currentPage = result.meta?.currentPage ?? currentPage;

      $("visiblePackages").textContent = totalRows;

      renderPackages();
      renderPagination();
    } catch (error) {
      elements.table.innerHTML = "";
      elements.emptyState.hidden = false;
      elements.paginationInfo.textContent = "Gagal memuat data";
      showToast(error.message);
    }
  }

  function renderPackages() {
    elements.table.innerHTML = "";

    elements.emptyState.hidden = packages.length > 0;

    if (!packages.length) {
      elements.paginationInfo.textContent = "Tidak ada data paket";
      return;
    }

    packages.forEach((item) => {
      const row = document.createElement("tr");

      const image = item.image_url
        ? `<img src="${escapeHTML(item.image_url)}" alt="Foto ${escapeHTML(item.name)}">`
        : "▧";

      row.innerHTML = `
        <td>
          <div class="package-cell">
            <div class="package-thumb">${image}</div>
            <div>
              <strong>${escapeHTML(item.name)}</strong>
              <small>${escapeHTML(item.description || "Paket Moodbox")}</small>
            </div>
          </div>
        </td>
        <td><span class="category-pill">${escapeHTML(item.category_name || "-")}</span></td>
        <td class="price">${formatRupiah(item.price)}</td>
        <td>
          <span class="status-pill" style="${
            item.is_active ? "" : "color:#c65c66;background:#fff0f0"
          }">
            ${item.is_active ? "Aktif" : "Nonaktif"}
          </span>
        </td>
        <td class="actions">
          <button class="icon-btn" type="button" data-action="edit" data-id="${item.id}" aria-label="Edit">✎</button>
          <button class="icon-btn delete" type="button" data-action="delete" data-id="${item.id}" aria-label="Hapus">×</button>
        </td>
      `;

      elements.table.appendChild(row);
    });

    const start = (currentPage - 1) * Number(elements.pageSize.value) + 1;
    const end = start + packages.length - 1;

    elements.paginationInfo.textContent = `Menampilkan ${start}-${end} dari ${totalRows} paket`;
  }

  function renderPagination() {
    elements.pagination.innerHTML = "";

    if (totalPages <= 1) return;

    for (let page = 1; page <= totalPages; page++) {
      const button = document.createElement("button");

      button.type = "button";
      button.className = `page-btn ${page === currentPage ? "active" : ""}`;
      button.textContent = page;
      button.disabled = page === currentPage;
      button.dataset.page = page;

      elements.pagination.appendChild(button);
    }
  }

  function resetPreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }

    selectedFile = null;
    elements.imageInput.value = "";
    elements.imagePreview.src = "";
    elements.imagePreview.hidden = true;

    const uploadText = elements.uploadArea.querySelectorAll("span, strong, small");
    uploadText.forEach((element) => {
      element.hidden = false;
    });
  }

  function showPreview(source) {
    elements.imagePreview.src = source;
    elements.imagePreview.hidden = false;

    elements.uploadArea.querySelectorAll("span, strong, small").forEach((element) => {
      element.hidden = true;
    });
  }

  function openForm(item = null) {
    editingPackage = item;
    elements.form.reset();
    elements.formError.textContent = "";
    resetPreview();

    $("dialogTitle").textContent = item ? "Edit Paket" : "Tambah Paket";
    $("packageId").value = item?.id || "";
    $("packageName").value = item?.name || "";
    $("packageCategory").value = item?.category_id || "";
    $("packagePrice").value = item?.price ?? "";
    $("packageDescription").value = item?.description || "";
    $("packageDuration").value = item?.duration_min ?? "";
    $("packageMaxPax").value = item?.max_pax ?? "";

    if (item?.image_url) {
      showPreview(item.image_url);
    }

    elements.dialog.showModal();
  }

  function closeForm() {
    elements.dialog.close();
    resetPreview();
    editingPackage = null;
  }

  async function savePackage(event) {
    event.preventDefault();
    elements.formError.textContent = "";

    const name = $("packageName").value.trim();
    const categoryId = $("packageCategory").value;
    const price = $("packagePrice").value;
    const duration = $("packageDuration").value;
    const maxPax = $("packageMaxPax").value;

    if (!name || !price || !duration || !maxPax || !categoryId) {
      elements.formError.textContent = "Lengkapi semua kolom wajib.";
      return;
    }

    const formData = new FormData();

    formData.append("name", name);
    formData.append("category_id", categoryId);
    formData.append("price", price);
    formData.append("duration_min", duration);
    formData.append("max_pax", maxPax);
    formData.append("description", $("packageDescription").value.trim());

    formData.append("is_active", String(editingPackage ? editingPackage.is_active : true));

    if (selectedFile) {
      formData.append("image", selectedFile);
    }

    const saveButton = $("savePackageBtn");
    saveButton.disabled = true;
    saveButton.textContent = "Menyimpan...";

    try {
      const id = $("packageId").value;
      const path = id ? `/packages/${id}` : "/packages";
      const method = id ? "PUT" : "POST";

      await apiFetch(path, {
        method,
        body: formData,
      });

      closeForm();
      showToast(id ? "Paket berhasil diperbarui." : "Paket berhasil ditambahkan.");

      await Promise.all([loadPackages(), loadDashboard()]);
    } catch (error) {
      elements.formError.textContent = error.message;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Simpan Paket";
    }
  }

  async function deletePackage(id) {
    const item = packages.find((pkg) => String(pkg.id) === String(id));

    if (!item) return;

    if (!confirm(`Yakin ingin menghapus paket "${item.name}"?`)) return;

    try {
      await apiFetch(`/packages/${id}`, {
        method: "DELETE",
      });

      if (packages.length === 1 && currentPage > 1) {
        currentPage--;
      }

      showToast("Paket berhasil dihapus.");

      await Promise.all([loadPackages(), loadDashboard()]);
    } catch (error) {
      showToast(error.message);
    }
  }

  elements.table.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const item = packages.find((pkg) => String(pkg.id) === button.dataset.id);

    if (button.dataset.action === "edit" && item) {
      openForm(item);
    }

    if (button.dataset.action === "delete") {
      deletePackage(button.dataset.id);
    }
  });

  elements.pagination.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button) return;

    currentPage = Number(button.dataset.page);
    loadPackages();
  });

  elements.search.addEventListener("input", () => {
    clearTimeout(searchTimer);

    searchTimer = setTimeout(() => {
      currentPage = 1;
      loadPackages();
    }, 300);
  });

  elements.categoryFilter.addEventListener("change", () => {
    currentPage = 1;
    loadPackages();
  });

  elements.pageSize.addEventListener("change", () => {
    currentPage = 1;
    loadPackages();
  });

  elements.imageInput.addEventListener("change", () => {
    const file = elements.imageInput.files[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      elements.formError.textContent = "Format gambar harus JPG, PNG, atau WEBP.";
      elements.imageInput.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      elements.formError.textContent = "Ukuran gambar maksimal 2 MB.";
      elements.imageInput.value = "";
      return;
    }

    elements.formError.textContent = "";
    resetPreview();

    selectedFile = file;
    previewUrl = URL.createObjectURL(file);
    showPreview(previewUrl);
  });

  $("addPackageBtn").addEventListener("click", () => openForm());
  $("closeDialogBtn").addEventListener("click", closeForm);
  $("cancelDialogBtn").addEventListener("click", closeForm);
  elements.form.addEventListener("submit", savePackage);

  $("resetFiltersBtn").addEventListener("click", () => {
    elements.search.value = "";
    elements.categoryFilter.value = "all";
    currentPage = 1;
    loadPackages();
  });

  async function init() {
    try {
      if (!getToken()) {
        throw new Error("Silakan login sebagai admin terlebih dahulu.");
      }

      await loadCategories();
      await Promise.all([loadPackages(), loadDashboard()]);
    } catch (error) {
      showToast(error.message);
      elements.table.innerHTML = `
        <tr><td colspan="5" style="text-align:center">${escapeHTML(error.message)}</td></tr>
      `;
    }
  }

  init();
})();
