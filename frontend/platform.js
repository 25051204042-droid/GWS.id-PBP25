/**
 * Adapter Penyimpanan Platform (LocalStorage)
 */
class PlatformStorage {
  constructor(prefix = "gws_id_platform_") {
    this.prefix = prefix;
  }

  get(key, fallback = null) {
    try {
      const raw = window.localStorage.getItem(this.prefix + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  set(key, value) {
    try {
      window.localStorage.setItem(this.prefix + key, JSON.stringify(value));
    } catch (_err) {
      // Abaikan jika storage dibatasi
    }
  }
}

/**
 * Kontrol Antarmuka (UI)
 */
document.addEventListener("DOMContentLoaded", () => {
  const storage = new PlatformStorage();

  const routes = {
    home: "index.html",
    info: "artikel.html",
    login: "login.html",
    register: "masuk.html",
    mental: "mental.html"
  };

  function bindNavigation(id, targetUrl) {
    const el = document.getElementById(id);
    if (!el) return;

    el.addEventListener("click", () => {
      window.location.href = targetUrl;
    });
  }

  // Tombol aksi di navbar
  bindNavigation("btn-mental", routes.mental);
  bindNavigation("btn-login", routes.login);
  bindNavigation("btn-register", routes.register);

  // Link navigasi navbar (aman dipakai di index.html maupun artikel.html)
  const infoNavLink = document.querySelector('.nav-links a[href="#informasi"], .nav-links a[href="artikel.html"]');
  if (infoNavLink && !window.location.pathname.endsWith("artikel.html")) {
    infoNavLink.addEventListener("click", (event) => {
      event.preventDefault();
      window.location.href = routes.info;
    });
  }

  function goToHealthInfo(params) {
    const url = new URL(routes.info, window.location.href);
    Object.entries(params).forEach(([key, val]) => {
      if (val && val.trim() !== "") {
        url.searchParams.set(key, val.trim());
      }
    });
    storage.set("last_search", params);
    window.location.href = url.toString();
  }

  // Pencarian & topik populer (di index.html)
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      goToHealthInfo({ q: searchInput.value });
    });
  }

  document.querySelectorAll(".topic-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const topic = pill.dataset.topic || pill.textContent.trim();
      if (searchInput) {
        searchInput.value = topic;
      }
      goToHealthInfo({ topik: topic });
    });
  });

  // Jika sedang di artikel.html, baca parameter ?q= atau ?topik= (atau fallback terakhir)
  if (window.location.pathname.endsWith("artikel.html")) {
    const params = new URLSearchParams(window.location.search);
    const queryText = (params.get("q") || params.get("topik") || "").trim().toLowerCase();

    if (queryText) {
      const cards = document.querySelectorAll(".article-card");
      cards.forEach((card) => {
        const cardText = card.textContent.toLowerCase();
        const colWrapper = card.closest('[class*="col-"]') || card;
        colWrapper.classList.toggle("d-none", !cardText.includes(queryText));
      });
    }
  }
});