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
  // ===== RESERVASI WALK-IN =====
  const walkInDialog = $("walkInDialog");
  const walkInForm = $("walkInForm");

  function getLocalDateValue(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function setWalkInDateRange() {
    const today = new Date();
    const maximum = new Date(today);
    maximum.setDate(maximum.getDate() + 30);

    $("walkInDate").min = getLocalDateValue(today);
    $("walkInDate").max = getLocalDateValue(maximum);
    $("walkInDate").value = getLocalDateValue(today);
  }

  async function loadWalkInOptions() {
    const packageSelect = $("walkInPackage");
    const roomSelect = $("walkInRoom");

    packageSelect.innerHTML = '<option value="">Memuat paket...</option>';
    roomSelect.innerHTML = '<option value="">Memuat ruangan...</option>';

    const [roomResult, firstPackageResult] = await Promise.all([
      apiRequest("/rooms"),
      apiRequest("/packages?page=1&limit=50"),
    ]);

    const allPackages = [...(firstPackageResult.data || [])];
    const totalPages = Number(firstPackageResult.meta?.totalPages) || 1;

    for (let page = 2; page <= totalPages; page += 1) {
      const result = await apiRequest(`/packages?page=${page}&limit=50`);
      allPackages.push(...(result.data || []));
    }

    packageSelect.innerHTML =
      '<option value="">Pilih paket</option>' +
      allPackages
        .filter((item) => item.is_active)
        .map(
          (item) =>
            `<option value="${Number(item.id)}">${escapeHTML(item.name)} — ${rupiah(item.price)}</option>`
        )
        .join("");

    roomSelect.innerHTML =
      '<option value="">Pilih ruangan</option>' +
      (roomResult.data || [])
        .map(
          (room) =>
            `<option value="${Number(room.id)}">${escapeHTML(room.name)}</option>`
        )
        .join("");

    if (!allPackages.length) {
      packageSelect.innerHTML = '<option value="">Belum ada paket aktif</option>';
    }

    if (!(roomResult.data || []).length) {
      roomSelect.innerHTML = '<option value="">Belum ada ruangan aktif</option>';
    }
  }

  async function refreshWalkInSlots() {
    const roomId = $("walkInRoom").value;
    const date = $("walkInDate").value;
    const timeSelect = $("walkInTime");

    timeSelect.innerHTML = '<option value="">Memuat jadwal...</option>';

    if (!roomId || !date) {
      timeSelect.innerHTML = '<option value="">Pilih tanggal dan ruangan</option>';
      return;
    }

    try {
      const result = await apiRequest(
        `/rooms/${encodeURIComponent(roomId)}/slots?date=${encodeURIComponent(date)}`
      );

      const slots = result.data?.slots || [];

      timeSelect.innerHTML =
        '<option value="">Pilih jam reservasi</option>' +
        slots
          .map((slot) => {
            const booked = slot.status === "booked";
            const past = slot.status === "past";
            const label = booked
              ? `${slot.time} — Sudah dipesan`
              : past
                ? `${slot.time} — Waktu lewat (Walk-In)`
                : `${slot.time} — Tersedia`;

            return `<option value="${escapeHTML(slot.time)}" ${booked ? "disabled" : ""}>${escapeHTML(label)}</option>`;
          })
          .join("");

    } catch (error) {
      timeSelect.innerHTML = '<option value="">Gagal memuat jadwal</option>';
      $("walkInFormError").textContent = error.message;
    }
  }

  async function openWalkInDialog() {
    let currentUser;

    try {
      currentUser = JSON.parse(localStorage.getItem("moodboxUser") || "null");
    } catch {
      currentUser = null;
    }

    if (currentUser?.role !== "admin") {
      showToast("Reservasi Walk-In hanya tersedia untuk akun admin.");
      return;
    }

    walkInForm.reset();
    $("walkInFormError").textContent = "";
    $("saveWalkInBtn").disabled = false;
    $("saveWalkInBtn").textContent = "Simpan Reservasi";
    setWalkInDateRange();

    try {
      await loadWalkInOptions();
      walkInDialog.showModal();
    } catch (error) {
      showToast(`Gagal memuat pilihan reservasi: ${error.message}`);
    }
  }

  $("walkInBtn").addEventListener("click", openWalkInDialog);
  $("closeWalkInBtn").addEventListener("click", () => walkInDialog.close());
  $("cancelWalkInBtn").addEventListener("click", () => walkInDialog.close());

  $("walkInRoom").addEventListener("change", refreshWalkInSlots);
  $("walkInDate").addEventListener("change", refreshWalkInSlots);

  walkInForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const saveButton = $("saveWalkInBtn");
    const errorLabel = $("walkInFormError");

    errorLabel.textContent = "";

    const payload = {
      customer_name: $("walkInCustomerName").value.trim(),
      customer_phone: $("walkInCustomerPhone").value.trim(),
      customer_email: $("walkInCustomerEmail").value.trim(),
      package_id: Number($("walkInPackage").value),
      room_id: Number($("walkInRoom").value),
      date: $("walkInDate").value,
      time: $("walkInTime").value,
      notes: $("walkInNotes").value.trim(),
      source: "walkin",
    };

    if (
      !payload.customer_name ||
      !payload.customer_phone ||
      !payload.package_id ||
      !payload.room_id ||
      !payload.date ||
      !payload.time
    ) {
      errorLabel.textContent = "Lengkapi semua kolom wajib terlebih dahulu.";
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Menyimpan...";

    try {
      const result = await apiRequest("/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const booking = result.data || {};
      walkInDialog.close();

      showToast(
        `Walk-In berhasil disimpan. Kode booking: ${booking.code || "tersimpan"}`
      );
    } catch (error) {
      errorLabel.textContent = error.message;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Simpan Reservasi";
    }
  });

  walkInDialog.addEventListener("click", (event) => {
    if (event.target === walkInDialog) walkInDialog.close();
  });
  // ===== SIMULASI BLOKIR SLOT FRONTEND =====
  const blockSlotDialog = $("blockSlotDialog");
  const blockSlotForm = $("blockSlotForm");
  const BLOCK_SLOT_STORAGE_KEY = "moodboxBlockedSlotsDemo";

  function getBlockedSlots() {
    try {
      const stored = JSON.parse(localStorage.getItem(BLOCK_SLOT_STORAGE_KEY) || "[]");
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  }

  function saveBlockedSlots(items) {
    localStorage.setItem(BLOCK_SLOT_STORAGE_KEY, JSON.stringify(items));
  }

  function renderBlockedSlots() {
    const items = getBlockedSlots();
    $("blockSlotCount").textContent = `${items.length} slot`;
    const list = $("blockSlotList");

    if (!items.length) {
      list.innerHTML = '<p class="block-slot-empty">Belum ada slot yang diblokir.</p>';
      return;
    }

    list.innerHTML = items
      .slice()
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .map((item) => `
        <article class="block-slot-item">
          <div class="block-slot-item-info">
            <strong>${escapeHTML(item.roomName)}</strong>
            <span>${escapeHTML(item.date)} · ${escapeHTML(item.time)}</span>
            <small>${escapeHTML(item.reason)}</small>
          </div>
          <button class="block-slot-remove" type="button"
            data-block-id="${escapeHTML(item.id)}">Batalkan</button>
        </article>
      `)
      .join("");
  }

  async function loadBlockRooms() {
    const select = $("blockRoom");
    select.innerHTML = '<option value="">Memuat ruangan...</option>';

    try {
      const result = await apiRequest("/rooms");
      const rooms = result.data || [];

      select.innerHTML = '<option value="">Pilih ruangan</option>';
      rooms.forEach((room) => {
        const option = document.createElement("option");
        option.value = room.id;
        option.textContent = room.name;
        select.appendChild(option);
      });

      if (!rooms.length) {
        select.innerHTML = '<option value="">Tidak ada ruangan aktif</option>';
      }
    } catch (error) {
      select.innerHTML = '<option value="">Gagal memuat ruangan</option>';
      $("blockSlotError").textContent = error.message || "Gagal memuat daftar ruangan.";
    }
  }

  async function loadBlockTimes() {
    const roomId = $("blockRoom").value;
    const date = $("blockDate").value;
    const select = $("blockTime");

    select.innerHTML = '<option value="">Memuat jam...</option>';

    if (!roomId || !date) {
      select.innerHTML = '<option value="">Pilih ruangan dan tanggal</option>';
      return;
    }

    try {
      const result = await apiRequest(
        `/rooms/${encodeURIComponent(roomId)}/slots?date=${encodeURIComponent(date)}`
      );
      const slots = result.data?.slots || [];
      const blocked = getBlockedSlots();

      select.innerHTML = '<option value="">Pilih jam</option>';

      slots.forEach((slot) => {
        const isBooked = slot.status === "booked";
        const isPast = slot.status === "past";
        const isBlocked = blocked.some(
          (item) =>
            String(item.roomId) === String(roomId) &&
            item.date === date &&
            item.time === slot.time
        );

        const option = document.createElement("option");
        option.value = slot.time;
        option.disabled = isBooked || isPast || isBlocked;

        let label = slot.time;
        if (isBooked) label += " — Sudah dipesan";
        else if (isPast) label += " — Waktu lewat";
        else if (isBlocked) label += " — Diblokir (simulasi)";

        option.textContent = label;
        select.appendChild(option);
      });

      if (!slots.length) {
        select.innerHTML = '<option value="">Tidak ada slot tersedia</option>';
      }
    } catch (error) {
      select.innerHTML = '<option value="">Gagal memuat jam</option>';
      $("blockSlotError").textContent =
        error.message || "Gagal memuat ketersediaan slot.";
    }
  }

  async function openBlockSlotDialog() {
    blockSlotForm.reset();
    $("blockSlotError").textContent = "";

    const dateInput = $("blockDate");
    const today = new Date();
    const maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + 30);

    const toLocalDate = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    dateInput.min = toLocalDate(today);
    dateInput.max = toLocalDate(maxDate);
    dateInput.value = toLocalDate(today);

    renderBlockedSlots();
    blockSlotDialog.showModal();
    await loadBlockRooms();
  }

  $("blockSlotBtn").addEventListener("click", openBlockSlotDialog);
  $("closeBlockSlotBtn").addEventListener("click", () => blockSlotDialog.close());
  $("cancelBlockSlotBtn").addEventListener("click", () => blockSlotDialog.close());

  $("blockRoom").addEventListener("change", loadBlockTimes);
  $("blockDate").addEventListener("change", loadBlockTimes);

  blockSlotForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const roomId = $("blockRoom").value;
    const roomName = $("blockRoom").selectedOptions[0]?.textContent || "";
    const date = $("blockDate").value;
    const time = $("blockTime").value;
    const reason = $("blockReason").value.trim();
    const errorLabel = $("blockSlotError");

    errorLabel.textContent = "";

    if (!roomId || !date || !time || !reason) {
      errorLabel.textContent = "Lengkapi ruangan, tanggal, jam, dan alasan blokir.";
      return;
    }

    const items = getBlockedSlots();
    const duplicate = items.some(
      (item) =>
        String(item.roomId) === String(roomId) &&
        item.date === date &&
        item.time === time
    );

    if (duplicate) {
      errorLabel.textContent = "Slot tersebut sudah diblokir.";
      return;
    }

    items.push({
      id: `block-${Date.now()}`,
      roomId,
      roomName,
      date,
      time,
      reason,
      createdAt: new Date().toISOString(),
    });

    saveBlockedSlots(items);
    renderBlockedSlots();
    blockSlotForm.reset();

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    $("blockDate").value = `${year}-${month}-${day}`;

    $("blockTime").innerHTML = '<option value="">Pilih ruangan dan tanggal</option>';
    showToast("Slot berhasil ditambahkan ke simulasi blokir.");
    loadBlockTimes();
  });

  $("blockSlotList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-block-id]");
    if (!button) return;

    const id = button.dataset.blockId;
    const remaining = getBlockedSlots().filter((item) => item.id !== id);
    saveBlockedSlots(remaining);
    renderBlockedSlots();
    loadBlockTimes();
    showToast("Blokir simulasi berhasil dibatalkan.");
  });

  blockSlotDialog.addEventListener("click", (event) => {
    if (event.target === blockSlotDialog) blockSlotDialog.close();
  });
  async function exportBookings() {
    const button = $("exportBtn");
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Menyiapkan...";

    try {
      const firstResult = await apiRequest("/bookings?page=1&limit=50");
      const bookings = [...(firstResult.data || [])];
      const totalPages = Number(firstResult.meta?.totalPages) || 1;

      for (let page = 2; page <= totalPages; page += 1) {
        const result = await apiRequest(`/bookings?page=${page}&limit=50`);
        bookings.push(...(result.data || []));
      }

      if (!bookings.length) {
        showToast("Belum ada data booking untuk diekspor.");
        return;
      }

      const columns = [
        ["Kode Booking", "code"],
        ["Nama Pelanggan", "customer_name"],
        ["Telepon", "customer_phone"],
        ["Email", "customer_email"],
        ["Paket", "package_name"],
        ["Ruangan", "room_name"],
        ["Mulai", "start_at"],
        ["Selesai", "end_at"],
        ["Total", "total"],
        ["Status", "status"],
        ["Sumber", "source"],
      ];

      const csvCell = (value) => {
        let text = String(value ?? "");

        if (/^[=+\-@\t\r]/.test(text)) {
          text = "'" + text;
        }

        return `"${text.replace(/"/g, '""')}"`;
      };

      const csv = [
        columns.map(([label]) => csvCell(label)).join(","),
        ...bookings.map((booking) =>
          columns.map(([, key]) => csvCell(booking[key])).join(",")
        ),
      ].join("\r\n");

      const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `moodbox-bookings-${date}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      showToast(`${bookings.length} data booking berhasil diekspor.`);
    } catch (error) {
      showToast(`Export gagal: ${error.message}`);
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  $("exportBtn").addEventListener("click", exportBookings);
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
