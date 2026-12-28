const API_BASE_URL = window.MOODBOX_API_BASE_URL;

const packageList = document.getElementById("package-list");
const themeCards = document.querySelectorAll(".theme-card");
const templateCards = document.querySelectorAll(".template-card");
const categoryButtons = document.querySelectorAll(".chip");

const summaryPackage = document.getElementById("summary-package");
const summaryCategory = document.getElementById("summary-category");
const summaryTheme = document.getElementById("summary-theme");
const summaryTemplate = document.getElementById("summary-template");
const summaryPrice = document.getElementById("summary-price");
const statusMessage = document.getElementById("status-message");
const continueButton = document.getElementById("continue-button");

let packages = [];
let selectedPackage = null;
let selectedTheme = "Warm Sunset";
let selectedTemplate = "Retro Film Strip";
let selectedCategory = "Semua";

function formatRupiah(price) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

function updateSummary() {
  summaryPackage.textContent = selectedPackage ? selectedPackage.name : "Belum dipilih";
  summaryCategory.textContent = selectedPackage ? selectedPackage.category_name : "-";
  summaryTheme.textContent = selectedTheme;
  summaryTemplate.textContent = selectedTemplate;

  const addonFrame = document.getElementById("addon-frame");
  const addonFrameQuantity = document.getElementById("addon-frame-quantity");
  const addonRetouch = document.getElementById("addon-retouch");
  const addonAcrylic = document.getElementById("addon-acrylic");
  const addonTime = document.getElementById("addon-time");
  const addonPet = document.getElementById("addon-pet");

  let addonTotal = 0;

  if (addonFrame?.checked) {
    addonTotal += 25000 * Math.max(1, Number(addonFrameQuantity?.value) || 1);
  }
  if (addonRetouch?.checked) addonTotal += 35000;
  if (addonAcrylic?.checked) addonTotal += 45000;
  if (addonTime?.checked) addonTotal += 50000;
  if (addonPet?.checked) addonTotal += 30000;

  const packagePrice = selectedPackage ? Number(selectedPackage.price) || 0 : 0;

  document.getElementById("summary-addon").textContent = formatRupiah(addonTotal);
  summaryPrice.textContent = formatRupiah(packagePrice + addonTotal);
}

function getFilteredPackages() {
  return packages.filter((item) => {
    const categoryName = (item.category_name || "").toLowerCase();

    switch (selectedCategory) {
      case "Solo":
        return item.category_id === 1 || categoryName.includes("solo");

      case "Duo":
        return item.category_id === 2 || categoryName.includes("duo");

      case "Family":
        return (
          item.category_id === 3 ||
          categoryName.includes("family") ||
          categoryName.includes("group")
        );

      case "Graduation":
        return categoryName.includes("graduation");

      case "Prewedding":
        return (
          categoryName.includes("prewedding") ||
          categoryName.includes("couple")
        );

      default:
        return true;
    }
  });
}
function createPackageCard(item) {
  const card = document.createElement("article");
  card.className = "package-card";

  if (selectedPackage && selectedPackage.id === item.id) {
    card.classList.add("chosen");
  }

  const heading = document.createElement("h3");
  heading.textContent = item.name;

  const description = document.createElement("p");
  description.className = "muted";
  description.textContent = item.description || "Paket foto Moodbox Studio.";

  const price = document.createElement("p");
  price.className = "price";
  price.textContent = formatRupiah(item.price);

  const details = document.createElement("ul");

  const duration = document.createElement("li");
  duration.textContent = `Durasi sesi ${item.duration_min} menit`;

  const capacity = document.createElement("li");
  capacity.textContent = `Maksimal ${item.max_pax} orang`;

  const category = document.createElement("li");
  category.textContent = item.category_name || "Kategori paket";

  details.append(duration, capacity, category);

  const button = document.createElement("button");
  button.className = "choose-button";
  button.type = "button";
  button.textContent =
    selectedPackage && selectedPackage.id === item.id ? "Dipilih \u2713" : "Pilih Paket";

  button.addEventListener("click", () => {
    selectedPackage = item;
    statusMessage.textContent = "";
    renderPackages();
    updateSummary();
  });

  if (item.image_url) {
    const image = document.createElement("img");
    image.className = "package-card-image";
    image.src = item.image_url;
    image.alt = `Foto ${item.name || "paket Moodbox"}`;
    image.loading = "lazy";

    image.addEventListener("error", () => {
      image.remove();
    });

    card.appendChild(image);
  }

  card.append(heading, description, price, details, button);

  return card;
}

function renderPackages() {
  const filteredPackages = getFilteredPackages();

  packageList.replaceChildren();

  if (filteredPackages.length === 0) {
    const message = document.createElement("p");
    message.className = "muted";
    message.textContent = "Belum ada paket tersedia untuk kategori ini.";
    packageList.appendChild(message);

    selectedPackage = null;
    updateSummary();
    return;
  }

  if (!selectedPackage || !filteredPackages.some((item) => item.id === selectedPackage.id)) {
    selectedPackage = filteredPackages[0];
  }

  filteredPackages.forEach((item) => {
    packageList.appendChild(createPackageCard(item));
  });

  updateSummary();
}

async function loadPackages() {
  packageList.textContent = "Memuat paket...";

  try {
    if (!window.MOODBOX_API_CONFIG_READY)
      throw new Error("URL API produksi belum dikonfigurasi. Hubungi tim backend.");
    const response = await fetch(`${API_BASE_URL}/packages`);

    if (!response.ok) {
      throw new Error(`Gagal mengambil data paket. Status: ${response.status}`);
    }

    const result = await response.json();

    if (!result.success || !Array.isArray(result.data)) {
      throw new Error("Format data paket dari server tidak sesuai.");
    }

    packages = result.data.filter((item) => item.is_active === true);

    if (packages.length === 0) {
      packageList.textContent = "Belum ada paket aktif yang tersedia.";
      selectedPackage = null;
      updateSummary();
      return;
    }

    renderPackages();
  } catch (error) {
    console.error("Gagal memuat paket:", error);

    packageList.textContent = "Paket belum dapat dimuat. Pastikan server backend sedang berjalan.";

    selectedPackage = null;
    updateSummary();
  }
}

categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    categoryButtons.forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");

    selectedCategory = button.dataset.category;
    statusMessage.textContent = "";

    renderPackages();
  });
});

themeCards.forEach((card) => {
  card.addEventListener("click", () => {
    themeCards.forEach((item) => item.classList.remove("selected"));
    card.classList.add("selected");

    selectedTheme = card.dataset.theme;
    statusMessage.textContent = "";

    updateSummary();
  });
});

templateCards.forEach((card) => {
  card.addEventListener("click", () => {
    templateCards.forEach((item) => item.classList.remove("selected"));
    card.classList.add("selected");

    selectedTemplate = card.dataset.template;
    statusMessage.textContent = "";

    updateSummary();
  });
});

continueButton.addEventListener("click", async () => {
  if (!selectedPackage) {
    statusMessage.textContent = "Silakan pilih paket terlebih dahulu.";
    return;
  }

  // Jika tahap jadwal sedang terbuka, validasi data pelanggan.
  if (!scheduleStage.hidden) {
    customerForm.requestSubmit();
    return;
  }

  statusMessage.textContent = "Memuat pilihan jadwal...";
  showScheduleStage();

  await loadRooms();
});

updateSummary();
loadPackages();

// ==========================================
// BOOKING STAGE 2 - JADWAL DAN JAM
// ==========================================

const scheduleStage = document.getElementById("schedule-stage");
const packageSections = [
  document.getElementById("kategori"),
  document.getElementById("paket"),
  document.getElementById("tema"),
  document.getElementById("template"),
  document.querySelector(".help-box"),
];

const bookingDate = document.getElementById("booking-date");
const calendarDays = document.getElementById("calendar-days");
const calendarMonthYear = document.getElementById("calendar-month-year");
const calendarPrev = document.getElementById("calendar-prev");
const calendarNext = document.getElementById("calendar-next");

const slotList = document.getElementById("slot-list");
const slotStatus = document.getElementById("slot-status");
const backToPackage = document.getElementById("back-to-package");

const addonStage = document.getElementById("addon-stage");

let rooms = [];
let calendarDate = new Date();

const customerStage = document.getElementById("customer-stage");
const customerForm = document.getElementById("customer-form");
const customerStatus = document.getElementById("customer-status");

let selectedRoom = null;
let selectedTime = "";
let customerData = null;

function getLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function updateBookingStep(activeStep) {
  document.querySelectorAll(".steps [data-step]").forEach((step) => {
    const isActive = Number(step.dataset.step) === activeStep;

    step.classList.toggle("current", isActive);

    if (isActive) {
      step.setAttribute("aria-current", "step");
    } else {
      step.removeAttribute("aria-current");
    }
  });
}

function renderCalendar() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + 30);

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  calendarMonthYear.textContent = calendarDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  calendarDays.replaceChildren();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const emptyDay = document.createElement("span");
    emptyDay.className = "calendar-empty";
    calendarDays.appendChild(emptyDay);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    date.setHours(0, 0, 0, 0);

    const dateString = getLocalDateString(date);
    const isDisabled = date < today || date > maxDate;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.textContent = day;
    button.disabled = isDisabled;
    button.setAttribute("aria-label", date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }));

    if (dateString === getLocalDateString(today)) {
      button.classList.add("today");
    }

    if (dateString === bookingDate.value) {
      button.classList.add("selected");
      button.setAttribute("aria-pressed", "true");
    } else {
      button.setAttribute("aria-pressed", "false");
    }

    button.addEventListener("click", () => {
      bookingDate.value = dateString;
      renderCalendar();
      loadSlots();
    });

    calendarDays.appendChild(button);
  }

  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const selectedMonth = new Date(year, month, 1);
  const lastMonth = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);

  calendarPrev.disabled = selectedMonth <= currentMonth;
  calendarNext.disabled = selectedMonth >= lastMonth;
}

function showScheduleStage() {
  updateBookingStep(2);

  packageSections.forEach((section) => {
    if (section) section.hidden = true;
  });

  addonStage.hidden = true;
  scheduleStage.hidden = false;
  continueButton.textContent = "Lanjutkan ke Pembayaran";

  const today = new Date();
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + 30);

  bookingDate.min = getLocalDateString(today);
  bookingDate.max = getLocalDateString(maxDate);

  if (
    !bookingDate.value ||
    bookingDate.value < bookingDate.min ||
    bookingDate.value > bookingDate.max
  ) {
    bookingDate.value = bookingDate.min;
  }

  const selectedDate = new Date(`${bookingDate.value}T00:00:00`);
  calendarDate = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    1
  );

  renderCalendar();

  customerStage.hidden = false;
  scheduleStage.scrollIntoView({ behavior: "smooth", block: "start" });
}
function showPackageStage() {
  updateBookingStep(1);
  continueButton.textContent = "Lanjut Pilih Jadwal & Jam";
  customerStage.hidden = true;
  scheduleStage.hidden = true;
  addonStage.hidden = false;

  packageSections.forEach((section) => {
    if (section) section.hidden = false;
  });

  document.getElementById("kategori").scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

async function loadRooms() {
  slotList.replaceChildren();
  slotStatus.textContent = "Memuat daftar ruangan...";

  try {
    const response = await fetch(`${API_BASE_URL}/rooms`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const result = await response.json();
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error("Format data ruangan tidak sesuai.");
    }

    rooms = result.data;

    if (rooms.length === 0) {
      slotStatus.textContent = "Belum ada ruangan studio tersedia.";
      return;
    }

    await loadSlots();
  } catch (error) {
    console.error("Gagal memuat ruangan:", error);
    slotStatus.textContent = "Ruangan gagal dimuat. Periksa koneksi backend.";
  }
}

async function loadSlots() {
  slotList.replaceChildren();

  if (!bookingDate.value || rooms.length === 0) {
    slotStatus.textContent = "Pilih tanggal dan pastikan ruangan tersedia.";
    return;
  }

  slotStatus.textContent = "Memuat jadwal semua ruangan...";
  const date = bookingDate.value;

  try {
    const results = await Promise.all(
      rooms.map(async (room) => {
        try {
          const url = `${API_BASE_URL}/rooms/${encodeURIComponent(room.id)}/slots?date=${encodeURIComponent(date)}`;
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          const result = await response.json();
          if (!result.success || !Array.isArray(result.data?.slots)) {
            throw new Error("Format jadwal tidak sesuai.");
          }

          return { room, slots: result.data.slots, error: false };
        } catch (error) {
          console.error(`Gagal memuat jadwal ${room.name}:`, error);
          return { room, slots: [], error: true };
        }
      })
    );

    const firstAvailable = results.find(
      (item) => !item.error && item.slots.length > 0
    );

    if (!firstAvailable) {
      slotStatus.textContent = "Jadwal belum dapat ditampilkan. Silakan coba lagi.";
      return;
    }

    const times = firstAvailable.slots.map((slot) => slot.time);
    const table = document.createElement("table");
    table.className = "schedule-table";

    const thead = document.createElement("thead");
    const header = document.createElement("tr");
    const roomHeader = document.createElement("th");
    roomHeader.textContent = "Ruangan";
    header.appendChild(roomHeader);

    times.forEach((time) => {
      const th = document.createElement("th");
      th.textContent = time;
      header.appendChild(th);
    });

    thead.appendChild(header);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    let availableCount = 0;

    results.forEach(({ room, slots, error }) => {
      const row = document.createElement("tr");
      const roomCell = document.createElement("th");
      roomCell.textContent = room.name;
      row.appendChild(roomCell);

      times.forEach((time) => {
        const cell = document.createElement("td");
        const slot = slots.find((item) => item.time === time);

        if (error) {
          cell.textContent = "Gagal";
          cell.className = "slot-error";
        } else if (!slot) {
          cell.textContent = "-";
          cell.className = "slot-unavailable";
        } else {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "slot-button";
          button.textContent = slot.time;

          if (slot.status !== "available") {
            button.disabled = true;
            button.classList.add("unavailable");
            button.title = slot.status === "booked"
              ? "Sudah dipesan"
              : "Waktu sudah lewat";
          } else {
            availableCount++;

            button.addEventListener("click", () => {

              table.querySelectorAll(".slot-button.selected").forEach((item) => {
                item.classList.remove("selected");
              });

              button.classList.add("selected");
              selectedRoom = room;
              selectedTime = slot.time;

              slotStatus.textContent =
                `${room.name}, ${date}, pukul ${slot.time} berhasil dipilih.`;


            });
          }

          cell.appendChild(button);
        }

        row.appendChild(cell);
      });

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    slotList.appendChild(table);
    slotStatus.textContent =
      `${availableCount} slot tersedia pada ${date}. Silakan pilih ruangan dan jam.`;
  } catch (error) {
    console.error("Gagal memuat jadwal:", error);
    slotStatus.textContent = "Jadwal gagal dimuat. Silakan coba lagi.";
  }
}
calendarPrev.addEventListener("click", () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderCalendar();
});

calendarNext.addEventListener("click", () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderCalendar();
});

bookingDate.addEventListener("change", () => {
  selectedRoom = null;
  selectedTime = "";
  loadSlots();
});
customerForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!customerForm.checkValidity()) {
    customerForm.reportValidity();
    return;
  }

  if (!bookingDate.value || !selectedRoom || !selectedTime) {
    customerStatus.textContent =
      "Pilihan jadwal belum lengkap. Silakan periksa kembali.";
    return;
  }

  customerData = {
    name: document.getElementById("customer-name").value.trim(),
    whatsapp: document.getElementById("customer-whatsapp").value.trim(),
    email: document.getElementById("customer-email").value.trim(),
    note: document.getElementById("customer-note").value.trim(),
    bookingDate: bookingDate.value,
    roomId: selectedRoom.id,
    roomName: selectedRoom.name,
    bookingTime: selectedTime,
  };

  customerStatus.textContent =
    `Data pemesan ${customerData.name} berhasil divalidasi. ` +
    `Jadwal: ${customerData.roomName}, ${customerData.bookingDate}, ` +
    `pukul ${customerData.bookingTime}.`;

  showPaymentStage();
});


backToPackage.addEventListener("click", showPackageStage);
document.getElementById("customer-back-to-package").addEventListener("click", showPackageStage);

const addonInputs = [
  "addon-frame",
  "addon-retouch",
  "addon-acrylic",
  "addon-time",
  "addon-pet",
];

addonInputs.forEach((id) => {
  document.getElementById(id).addEventListener("change", (event) => {
    if (id === "addon-frame") {
      document.getElementById("addon-frame-quantity").disabled = !event.target.checked;
    }
    updateSummary();
  });
});

document.getElementById("addon-frame-quantity").addEventListener("input", (event) => {
  const quantity = Math.min(10, Math.max(1, Number(event.target.value) || 1));
  event.target.value = quantity;
  updateSummary();
});

















// ==========================================
// BOOKING STAGE 4 - PEMBAYARAN
// ==========================================

const paymentStage = document.getElementById("payment-stage");
const bookingSummaryAside = document.querySelector(".summary");
const editReservationButton = document.getElementById("edit-reservation");
const checkPaymentButton = document.getElementById("check-payment");

let paymentDiscount = 0;
let paymentCountdownInterval = null;
let paymentDeadline = null;

function getSelectedAddonDetails() {
  const addons = [];
  const frame = document.getElementById("addon-frame");
  const frameQuantity = document.getElementById("addon-frame-quantity");

  if (frame.checked) {
    const quantity = Math.max(1, Number(frameQuantity.value) || 1);
    addons.push(`Extra 4R Frame Strip (${quantity} item)`);
  }

  if (document.getElementById("addon-retouch").checked) {
    addons.push("Retouch & Color Grading");
  }
  if (document.getElementById("addon-acrylic").checked) {
    addons.push("Acrylic Desk Frame");
  }
  if (document.getElementById("addon-time").checked) {
    addons.push("Extra Time +10 Menit");
  }
  if (document.getElementById("addon-pet").checked) {
    addons.push("Pet Entry");
  }

  return addons;
}

function getPaymentAmounts() {
  const packagePrice = selectedPackage ? Number(selectedPackage.price) || 0 : 0;
  let addonTotal = 0;

  if (document.getElementById("addon-frame").checked) {
    const quantity = Math.max(
      1,
      Number(document.getElementById("addon-frame-quantity").value) || 1
    );
    addonTotal += 25000 * quantity;
  }

  if (document.getElementById("addon-retouch").checked) addonTotal += 35000;
  if (document.getElementById("addon-acrylic").checked) addonTotal += 45000;
  if (document.getElementById("addon-time").checked) addonTotal += 50000;
  if (document.getElementById("addon-pet").checked) addonTotal += 30000;

  const subtotal = packagePrice + addonTotal;
  const discount = Math.min(paymentDiscount, subtotal);

  return {
    packagePrice,
    addonTotal,
    discount,
    fee: 0,
    total: Math.max(0, subtotal - discount),
  };
}

function formatBookingDate(dateString) {
  if (!dateString) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateString}T00:00:00`));
}

function renderPaymentSummary() {
  if (!selectedPackage || !customerData) return;

  const amounts = getPaymentAmounts();
  const addons = getSelectedAddonDetails();

  document.getElementById("payment-package").textContent = selectedPackage.name;
  document.getElementById("payment-category").textContent =
    selectedPackage.category_name || "-";
  document.getElementById("payment-theme").textContent = selectedTheme;
  document.getElementById("payment-template").textContent = selectedTemplate;
  document.getElementById("payment-date").textContent =
    formatBookingDate(customerData.bookingDate);
  document.getElementById("payment-time").textContent = customerData.bookingTime;
  document.getElementById("payment-room").textContent = customerData.roomName;
  document.getElementById("payment-customer").textContent = customerData.name;
  document.getElementById("payment-whatsapp").textContent = customerData.whatsapp;
  document.getElementById("payment-email").textContent = customerData.email;
  document.getElementById("payment-addons").textContent =
    addons.length ? addons.join(", ") : "Tidak ada";

  document.getElementById("bill-package").textContent =
    formatRupiah(amounts.packagePrice);
  document.getElementById("bill-addon").textContent =
    formatRupiah(amounts.addonTotal);
  document.getElementById("bill-discount").textContent =
    `-${formatRupiah(amounts.discount)}`;
  document.getElementById("bill-fee").textContent =
    formatRupiah(amounts.fee);
  document.getElementById("bill-total").textContent =
    formatRupiah(amounts.total);
  document.getElementById("qr-total").textContent =
    formatRupiah(amounts.total);
}

function startPaymentCountdown() {
  if (paymentCountdownInterval) clearInterval(paymentCountdownInterval);

  paymentDeadline = Date.now() + 15 * 60 * 1000;

  function updateCountdown() {
    const remaining = Math.max(0, paymentDeadline - Date.now());
    const totalSeconds = Math.floor(remaining / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    document.getElementById("payment-countdown").textContent =
      `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    if (remaining <= 0) {
      clearInterval(paymentCountdownInterval);
      paymentCountdownInterval = null;
      document.getElementById("payment-check-status").textContent =
        "Waktu simulasi telah berakhir. Silakan periksa kembali reservasi.";
    }
  }

  updateCountdown();
  paymentCountdownInterval = setInterval(updateCountdown, 1000);
}

function showPaymentStage() {
  if (!selectedPackage || !customerData) return;

  updateBookingStep(4);

  packageSections.forEach((section) => {
    if (section) section.hidden = true;
  });

  addonStage.hidden = true;
  scheduleStage.hidden = true;
  customerStage.hidden = true;
  paymentStage.hidden = false;
  bookingSummaryAside.hidden = true;

  paymentDiscount = 0;
  document.getElementById("payment-voucher").value = "";
  document.getElementById("voucher-feedback").textContent = "";

  document.getElementById("payment-booking-code").textContent =
    `MBX-${Date.now().toString().slice(-8)}`;

  document.getElementById("payment-status-label").textContent =
    "Menunggu Pembayaran";
  document.getElementById("payment-check-status").textContent =
    "Status pembayaran: Menunggu pembayaran.";

  renderPaymentSummary();
  startPaymentCountdown();

  paymentStage.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

document.getElementById("apply-voucher").addEventListener("click", () => {
  const voucherInput = document.getElementById("payment-voucher");
  const feedback = document.getElementById("voucher-feedback");
  const voucher = voucherInput.value.trim().toUpperCase();

  if (voucher === "MOODFIRST") {
    paymentDiscount = 20000;
    feedback.textContent = "Voucher demo berhasil digunakan. Potongan Rp20.000.";
  } else {
    paymentDiscount = 0;
    feedback.textContent = voucher
      ? "Kode voucher tidak valid atau belum tersedia."
      : "Masukkan kode voucher terlebih dahulu.";
  }

  renderPaymentSummary();
});

document.querySelectorAll('input[name="payment-method"]').forEach((input) => {
  input.addEventListener("change", () => {
    document.getElementById("payment-check-status").textContent =
      `Metode dipilih: ${input.value}. Pembayaran masih dalam simulasi.`;
  });
});

checkPaymentButton.addEventListener("click", () => {
  document.getElementById("payment-check-status").textContent =
    "Pembayaran belum dapat diverifikasi karena integrasi payment gateway belum tersedia.";
  document.getElementById("payment-status-label").textContent =
    "Menunggu Pembayaran";
});

editReservationButton.addEventListener("click", () => {
  if (paymentCountdownInterval) {
    clearInterval(paymentCountdownInterval);
    paymentCountdownInterval = null;
  }

  paymentStage.hidden = true;
  bookingSummaryAside.hidden = false;
  showScheduleStage();

  customerStage.hidden = false;
  customerStage.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
});
