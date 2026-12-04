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

  const isArticlePage = window.location.pathname.endsWith("artikel.html");

  const routes = {
    home: "index.html",
    info: "artikel.html",
    login: "login.html",
    register: "masuk.html",
    mentalSection: isArticlePage ? "index.html#kesehatan-mental" : "#kesehatan-mental"
  };

  function bindNavigation(id, targetUrl) {
    const el = document.getElementById(id);
    if (!el || !targetUrl) return;

    el.addEventListener("click", (event) => {
      if (targetUrl.startsWith("#")) {
        event.preventDefault();
        const targetEl = document.querySelector(targetUrl);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth" });
        }
        return;
      }
      window.location.href = targetUrl;
    });
  }

  // Tombol aksi di navbar
  bindNavigation("btn-mental", routes.mentalSection);
  bindNavigation("btn-login", routes.login);
  bindNavigation("btn-register", routes.register);

  // Link navigasi navbar ke Informasi Kesehatan
  const infoNavLink = document.querySelector('.nav-links a[href="#informasi"], .nav-links a[href="artikel.html"]');
  if (infoNavLink && !isArticlePage) {
    infoNavLink.addEventListener("click", (event) => {
      event.preventDefault();
      window.location.href = routes.info;
    });
  }

  function goToHealthInfo(params) {
    const cleanParams = {};
    const url = new URL(routes.info, window.location.href);

    Object.entries(params).forEach(([key, val]) => {
      if (val && val.trim() !== "") {
        const cleanVal = val.trim();
        cleanParams[key] = cleanVal;
        url.searchParams.set(key, cleanVal);
      }
    });

    storage.set("last_search", cleanParams);
    window.location.href = url.toString();
  }

  // Link navigasi navbar ke Layanan (#layanan)
  const layananNavLinks = document.querySelectorAll('.nav-links a[href="#layanan"], .nav-links a[href="index.html#layanan"]');
  layananNavLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!isArticlePage) {
        event.preventDefault();
        const layananSection = document.getElementById("layanan");
        if (layananSection) {
          layananSection.scrollIntoView({ behavior: "smooth" });
          history.replaceState(null, "", "#layanan");
        }

        // Pindahkan kelas active ke menu Layanan
        document.querySelectorAll(".nav-links a").forEach((nav) => nav.classList.remove("active"));
        link.classList.add("active");
      } else {
        window.location.href = "index.html#layanan";
      }
    });
  });

  // Jika halaman dibuka langsung dengan hash #layanan, tandai menu Layanan aktif
  if (!isArticlePage && window.location.hash === "#layanan") {
    document.querySelectorAll(".nav-links a").forEach((nav) => nav.classList.remove("active"));
    layananNavLinks.forEach((link) => link.classList.add("active"));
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
  if (isArticlePage) {
    const params = new URLSearchParams(window.location.search);
    const lastSearch = storage.get("last_search", {});

    const rawQuery =
      params.get("q") ||
      params.get("topik") ||
      lastSearch?.q ||
      lastSearch?.topik ||
      "";

    const queryText = rawQuery.trim().toLowerCase();
    const cards = Array.from(document.querySelectorAll(".article-card"));
    let visibleCount = 0;

    if (queryText && cards.length > 0) {
      cards.forEach((card) => {
        const cardText = card.textContent.toLowerCase();
        const isMatch = cardText.includes(queryText);
        const colWrapper = card.closest('[class*="col-"]') || card;
        colWrapper.classList.toggle("d-none", !isMatch);
        if (isMatch) visibleCount += 1;
      });
    } else {
      visibleCount = cards.length;
    }

    // Tampilkan info jika tidak ada artikel yang cocok
    const listContainer = document.querySelector(".article-list-section .row") || document.querySelector(".article-card")?.parentElement?.parentElement;
    if (listContainer && queryText && visibleCount === 0) {
      const existingAlert = document.getElementById("empty-article-alert");
      if (!existingAlert) {
        const alertBox = document.createElement("div");
        alertBox.id = "empty-article-alert";
        alertBox.className = "alert alert-info text-center my-4";
        alertBox.textContent = `Tidak ditemukan artikel untuk "${rawQuery.trim()}".`;
        listContainer.appendChild(alertBox);
      }
    }
  }
});