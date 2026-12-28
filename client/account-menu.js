(() => {
  "use strict";

  const trigger = document.querySelector(".profile, .admin-chip");
  const container = document.querySelector(".navbar, .topbar");

  if (!trigger || !container || document.querySelector("#accountMenu")) return;

  const isAdminHeader = trigger.classList.contains("admin-chip");

  trigger.setAttribute("aria-haspopup", "true");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", "accountMenu");

  if (isAdminHeader) {
    trigger.setAttribute("role", "button");
    trigger.setAttribute("tabindex", "0");
    trigger.setAttribute("aria-label", "Buka menu akun");
  }

  const menu = document.createElement("div");
  menu.id = "accountMenu";
  menu.className = "account-menu";
  menu.hidden = true;
  menu.setAttribute("aria-label", "Menu akun");
  container.appendChild(menu);

  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem("moodboxUser") || "null");
    } catch {
      return null;
    }
  };

  const createItem = (text, href, className = "") => {
    const link = document.createElement("a");
    link.textContent = text;
    link.href = href;
    if (className) link.className = className;
    return link;
  };

  const renderMenu = () => {
    menu.replaceChildren();

    const token = localStorage.getItem("moodboxToken");
    const user = getUser();

    if (!token) {
      const heading = document.createElement("strong");
      heading.className = "account-menu-heading";
      heading.textContent = "Selamat datang di Moodbox";

      const description = document.createElement("p");
      description.className = "account-menu-description";
      description.textContent = "Masuk untuk mengakses akun Anda.";

      menu.append(
        heading,
        description,
        createItem("Masuk", "login.html", "account-menu-link"),
        createItem("Daftar Akun", "register.html", "account-menu-link")
      );
      return;
    }

    const name = user?.name || user?.full_name || "Pengguna Moodbox";
    const email = user?.email || "Email tidak tersedia";
    const role = String(user?.role || "user").toLowerCase();

    const identity = document.createElement("div");
    identity.className = "account-menu-identity";

    const avatar = document.createElement("div");
    avatar.className = "account-menu-avatar";
    avatar.textContent = name.trim().charAt(0).toUpperCase() || "M";

    const details = document.createElement("div");

    const nameElement = document.createElement("strong");
    nameElement.textContent = name;

    const emailElement = document.createElement("span");
    emailElement.textContent = email;

    const roleElement = document.createElement("small");
    roleElement.textContent = role === "admin" ? "Administrator" : "Member";

    details.append(nameElement, emailElement, roleElement);
    identity.append(avatar, details);
    menu.append(identity);

    const divider = document.createElement("div");
    divider.className = "account-menu-divider";
    menu.append(divider);

    menu.append(
      createItem(
        "Kembali ke Booking",
        isAdminHeader ? "index.html#booking" : "#booking",
        "account-menu-link"
      )
    );

    if (role === "admin") {
      menu.append(
        createItem("Dashboard Management", "management.html", "account-menu-link")
      );
    }

    const logout = document.createElement("button");
    logout.type = "button";
    logout.className = "account-menu-logout";
    logout.textContent = "Keluar";

    logout.addEventListener("click", () => {
      localStorage.removeItem("moodboxToken");
      localStorage.removeItem("moodboxUser");
      window.location.href = "login.html";
    });

    menu.append(logout);
  };

  const closeMenu = () => {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  };

  const toggleMenu = () => {
    const opening = menu.hidden;
    if (opening) renderMenu();
    menu.hidden = !opening;
    trigger.setAttribute("aria-expanded", String(opening));
  };

  trigger.addEventListener("click", toggleMenu);

  trigger.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleMenu();
    }
  });

  document.addEventListener("click", (event) => {
    if (!container.contains(event.target)) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      trigger.focus();
    }
  });

  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
})();
