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
 * Layanan Inti Platform Gws.id
 */
class GwsIdService {
  constructor(storage) {
    this.storage = storage;
    this.platformName = "Gws.id";
  }

  getBannerSummary() {
    return {
      platform: this.platformName,
      availability: "24/7",
      responseTarget: "< 15 menit"
    };
  }
}

/**
 * Kontrol Antarmuka (UI)
 */
document.addEventListener("DOMContentLoaded", () => {
  const storage = new PlatformStorage();
  const service = new GwsIdService(storage);

  document.getElementById("btn-start-care").addEventListener("click", () => {
    const info = service.getBannerSummary();
    alert(`Layanan ${info.platform} (${info.availability}) — target respon ${info.responseTarget}.`);
  });

  document.getElementById("btn-mental").addEventListener("click", () => {
    alert("Modul Kesehatan Mental Gws.id (progres tahap awal).");
  });

  document.getElementById("btn-login").addEventListener("click", () => {
    alert("Fitur Masuk akan dihubungkan ke layanan autentikasi platform.");
  });

  document.getElementById("btn-register").addEventListener("click", () => {
    alert("Fitur Daftar akan dihubungkan ke layanan registrasi platform.");
  });
});