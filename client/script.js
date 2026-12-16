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
  summaryPrice.textContent = selectedPackage
    ? formatRupiah(selectedPackage.price)
    : formatRupiah(0);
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

continueButton.addEventListener("click", () => {
  if (!selectedPackage) {
    statusMessage.textContent = "Silakan pilih paket terlebih dahulu.";
    return;
  }

  statusMessage.textContent =
    "Pilihan paket, tema, dan template tersimpan sementara di halaman ini. Tahap jadwal dan pembayaran belum dihubungkan.";
});

updateSummary();
loadPackages();
