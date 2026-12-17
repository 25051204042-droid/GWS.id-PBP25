const gwsUser = JSON.parse(localStorage.getItem('gws_user') || 'null');

const _fetchAsli = window.fetch.bind(window);
window.fetch = (url, opts = {}) => {
  if (gwsUser && String(url).startsWith('/api/')) {
    opts.headers = Object.assign({ 'x-user-id': gwsUser.id }, opts.headers || {});
  }
  return _fetchAsli(url, opts);
};

function logoutUser() {
  localStorage.removeItem('gws_user');
  window.location.href = 'index.html';
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function perbaruiNavbarAktif() {
  const links = document.querySelectorAll('.nav-links a');
  if (!links.length) return;

  const halamanSekarang = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const hashSekarang = window.location.hash;

  links.forEach(link => link.classList.remove('active'));

  if (halamanSekarang === 'index.html') {
    const targetHash = hashSekarang || '#beranda';
    const cocokHash = [...links].find(link => {
      const href = link.getAttribute('href') || '';
      return href.endsWith(targetHash);
    });
    if (cocokHash) {
      cocokHash.classList.add('active');
      return;
    }
  }

  const cocokHalaman = [...links].find(link => {
    const href = (link.getAttribute('href') || '').split('#')[0].toLowerCase();
    return href === halamanSekarang;
  });

  if (cocokHalaman) {
    cocokHalaman.classList.add('active');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const btnDaftarMental = document.getElementById('btnDaftarMental');
  if (btnDaftarMental) {
    btnDaftarMental.classList.toggle('d-none', Boolean(gwsUser));
  }

  const area = document.getElementById('areaAuthNavbar');
  if (area && gwsUser) {
    const namaLengkap = String(gwsUser.nama || '').trim();
    const namaSingkat = namaLengkap.slice(0, 5);
    area.innerHTML = (gwsUser.peran === 'admin'
      ? '<a href="admin.html" class="btn btn-success btn-sm rounded-pill px-3 py-2 fw-semibold text-white">Panel Admin</a>'
      : '<a href="profil.html" class="btn btn-outline-light btn-sm rounded-pill px-3 py-2 fw-semibold" title="' + esc(namaLengkap) + '">Halo, ' + esc(namaSingkat) + '</a>')
      + '<button type="button" onclick="logoutUser()" class="btn btn-danger btn-sm rounded-pill px-3 py-2 fw-semibold">Keluar</button>';
  }

  perbaruiNavbarAktif();
  window.addEventListener('hashchange', perbaruiNavbarAktif);

  const menuCollapseEl = document.getElementById('menuUtamaGws');
  if (menuCollapseEl && window.bootstrap?.Collapse) {
    menuCollapseEl.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth < 992) {
          const instance = window.bootstrap.Collapse.getInstance(menuCollapseEl);
          if (instance) instance.hide();
        }
      });
    });
  }

  const halamanSekarang = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (halamanSekarang === 'index.html') {
    const links = document.querySelectorAll('.nav-links a');
    links.forEach(link => {
      link.addEventListener('click', () => {
        const href = link.getAttribute('href') || '';
        const idxHash = href.indexOf('#');
        if (idxHash !== -1) {
          links.forEach(item => item.classList.remove('active'));
          link.classList.add('active');
        }
      });
    });

    const sectionTargets = ['#beranda', '#layanan', '#aksesibilitas']
      .map(sel => document.querySelector(sel))
      .filter(Boolean);

    if (sectionTargets.length) {
      let sedangKlikNav = false;
      let timerKlik = null;

      links.forEach(link => {
        link.addEventListener('click', () => {
          sedangKlikNav = true;
          clearTimeout(timerKlik);
          timerKlik = setTimeout(() => {
            sedangKlikNav = false;
          }, 700);
        });
      });

      const cekSectionAktif = () => {
        if (sedangKlikNav) return;
        const batasAtas = 130;
        let aktifId = '#beranda';

        for (const sec of sectionTargets) {
          const rect = sec.getBoundingClientRect();
          if (rect.top <= batasAtas) {
            aktifId = '#' + sec.id;
          }
        }

        const cocok = [...links].find(l => (l.getAttribute('href') || '').endsWith(aktifId));
        if (cocok) {
          links.forEach(l => l.classList.remove('active'));
          cocok.classList.add('active');
        }
      };

      window.addEventListener('scroll', cekSectionAktif, { passive: true });
      cekSectionAktif();
    }
  }
});