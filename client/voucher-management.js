(() => {
  "use strict";

  const STORAGE_KEY = "moodboxVoucherDemo";
  const $ = (id) => document.getElementById(id);

  const dialog = $("voucherDialog");
  const form = $("voucherForm");
  const tableBody = $("voucherTableBody");
  const searchInput = $("voucherSearch");
  const statusFilter = $("voucherStatusFilter");

  if (!dialog || !form || !tableBody) return;

  let vouchers = readVouchers();

  function readVouchers() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveVouchers() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vouchers));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[char]
    );
  }

  function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  function formatDate(value) {
    if (!value) return "-";
    return new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function discountText(item) {
    return item.discountType === "percentage"
      ? `${item.discountValue}%${item.maxDiscount ? ` (maks. ${rupiah(item.maxDiscount)})` : ""}`
      : rupiah(item.discountValue);
  }

  function getStatus(item) {
    if (!item.isActive) return "inactive";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(`${item.startsAt}T00:00:00`);
    const end = new Date(`${item.endsAt}T23:59:59`);

    if (today < start || today > end) return "inactive";
    if (item.quota && item.usedCount >= item.quota) return "inactive";

    return "active";
  }

  function render() {
    const activeCount = vouchers.filter((item) => getStatus(item) === "active").length;

    $("totalVouchers").textContent = vouchers.length;
    $("activeVouchers").textContent = activeCount;
    $("inactiveVouchers").textContent = vouchers.length - activeCount;

    const keyword = searchInput.value.trim().toLowerCase();
    const filter = statusFilter.value;

    const filtered = vouchers.filter((item) => {
      const matchesKeyword =
        item.code.toLowerCase().includes(keyword) || item.name.toLowerCase().includes(keyword);

      const matchesStatus = filter === "all" || getStatus(item) === filter;

      return matchesKeyword && matchesStatus;
    });

    tableBody.innerHTML = filtered
      .map((item) => {
        const status = getStatus(item);
        const quotaText = item.quota
          ? `${item.usedCount || 0} / ${item.quota}`
          : `${item.usedCount || 0} / ∞`;

        return `
        <tr>
          <td>
            <strong class="voucher-code">${escapeHtml(item.code)}</strong>
            <small class="voucher-name">${escapeHtml(item.name)}</small>
          </td>
          <td>${escapeHtml(discountText(item))}</td>
          <td>${rupiah(item.minPurchase)}</td>
          <td>${formatDate(item.startsAt)}<small class="voucher-name">s.d. ${formatDate(item.endsAt)}</small></td>
          <td>${quotaText}</td>
          <td><span class="voucher-status ${status}">${status === "active" ? "Aktif" : "Nonaktif"}</span></td>
          <td>
            <div class="voucher-actions">
              <button class="mini-btn" type="button" data-action="edit" data-id="${item.id}">Edit</button>
              <button class="mini-btn" type="button" data-action="toggle" data-id="${item.id}">
                ${item.isActive ? "Nonaktifkan" : "Aktifkan"}
              </button>
              <button class="mini-btn voucher-delete-btn" type="button" data-action="delete" data-id="${item.id}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
      })
      .join("");

    $("voucherEmptyState").hidden = filtered.length > 0;
  }

  function resetForm() {
    form.reset();
    $("voucherId").value = "";
    $("voucherDialogTitle").textContent = "Tambah Voucher";
    $("voucherDiscountType").value = "fixed";
    $("voucherMinPurchase").value = "0";
    $("voucherIsActive").checked = true;
    $("voucherFormError").textContent = "";
    updateDiscountLabel();
  }

  function updateDiscountLabel() {
    $("voucherDiscountValueLabel").textContent =
      $("voucherDiscountType").value === "percentage"
        ? "Persentase Diskon (%) *"
        : "Nominal Diskon (Rp) *";

    $("voucherDiscountValue").max = $("voucherDiscountType").value === "percentage" ? "100" : "";
  }

  function openForm(item = null) {
    resetForm();

    if (item) {
      $("voucherDialogTitle").textContent = "Edit Voucher";
      $("voucherId").value = item.id;
      $("voucherCode").value = item.code;
      $("voucherName").value = item.name;
      $("voucherDiscountType").value = item.discountType;
      $("voucherDiscountValue").value = item.discountValue;
      $("voucherMinPurchase").value = item.minPurchase;
      $("voucherMaxDiscount").value = item.maxDiscount || "";
      $("voucherQuota").value = item.quota || "";
      $("voucherIsActive").checked = item.isActive;
      $("voucherStartsAt").value = item.startsAt;
      $("voucherEndsAt").value = item.endsAt;
      updateDiscountLabel();
    }

    dialog.showModal();
  }

  function validate(data) {
    if (!data.code || !data.name) return "Kode dan nama voucher wajib diisi.";
    if (!/^[A-Z0-9_-]{3,40}$/.test(data.code)) {
      return "Kode voucher harus 3–40 karakter dan hanya boleh berisi huruf, angka, - atau _.";
    }
    if (!Number.isInteger(data.discountValue) || data.discountValue <= 0) {
      return "Nilai diskon harus lebih besar dari 0.";
    }
    if (data.discountType === "percentage" && data.discountValue > 100) {
      return "Persentase diskon maksimal 100%.";
    }
    if (data.minPurchase < 0) return "Minimal pembelian tidak boleh negatif.";
    if (data.maxDiscount !== null && data.maxDiscount <= 0) {
      return "Maksimal diskon harus lebih besar dari 0.";
    }
    if (data.quota !== null && data.quota <= 0) {
      return "Kuota harus lebih besar dari 0.";
    }
    if (!data.startsAt || !data.endsAt) return "Tanggal mulai dan berakhir wajib diisi.";
    if (data.endsAt < data.startsAt) return "Tanggal berakhir harus setelah tanggal mulai.";

    const duplicate = vouchers.some(
      (item) => item.code === data.code && String(item.id) !== String(data.id)
    );
    if (duplicate) return "Kode voucher sudah digunakan.";

    return "";
  }

  $("addVoucherBtn").addEventListener("click", () => openForm());
  $("emptyAddVoucherBtn")?.addEventListener("click", () => openForm());
  $("closeVoucherDialogBtn").addEventListener("click", () => dialog.close());
  $("cancelVoucherBtn").addEventListener("click", () => dialog.close());

  $("voucherDiscountType").addEventListener("change", updateDiscountLabel);
  searchInput.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const id = $("voucherId").value;
    const existing = vouchers.find((item) => String(item.id) === id);

    const data = {
      id: id || String(Date.now()),
      code: $("voucherCode").value.trim().toUpperCase(),
      name: $("voucherName").value.trim(),
      discountType: $("voucherDiscountType").value,
      discountValue: Number($("voucherDiscountValue").value),
      minPurchase: Number($("voucherMinPurchase").value || 0),
      maxDiscount: $("voucherMaxDiscount").value ? Number($("voucherMaxDiscount").value) : null,
      quota: $("voucherQuota").value ? Number($("voucherQuota").value) : null,
      usedCount: existing ? existing.usedCount || 0 : 0,
      startsAt: $("voucherStartsAt").value,
      endsAt: $("voucherEndsAt").value,
      isActive: $("voucherIsActive").checked,
    };

    const error = validate(data);
    if (error) {
      $("voucherFormError").textContent = error;
      return;
    }

    if (existing) {
      vouchers = vouchers.map((item) => (String(item.id) === id ? data : item));
    } else {
      vouchers.unshift(data);
    }

    saveVouchers();
    dialog.close();
    render();
  });

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const item = vouchers.find((entry) => String(entry.id) === button.dataset.id);
    if (!item) return;

    if (button.dataset.action === "edit") {
      openForm(item);
      return;
    }

    if (button.dataset.action === "toggle") {
      item.isActive = !item.isActive;
      saveVouchers();
      render();
      return;
    }

    if (button.dataset.action === "delete" && window.confirm(`Hapus voucher "${item.code}"?`)) {
      vouchers = vouchers.filter((entry) => entry.id !== item.id);
      saveVouchers();
      render();
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  render();
})();
