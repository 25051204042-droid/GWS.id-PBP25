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

document.addEventListener('DOMContentLoaded', () => {
  const btnDaftarMental = document.getElementById('btnDaftarMental');
  if (btnDaftarMental) {
    btnDaftarMental.classList.toggle('d-none', Boolean(gwsUser));
  }

  const area = document.getElementById('areaAuthNavbar');
  if (!area || !gwsUser) return;
  area.innerHTML = (gwsUser.peran === 'admin'
    ? '<a href="admin.html" class="btn btn-success rounded-pill px-3 fw-semibold">Panel Admin</a>'
    : '<a href="profil.html" class="btn btn-outline-success rounded-pill px-3">Halo, ' + esc(gwsUser.nama) + '</a>')
    + '<button type="button" onclick="logoutUser()" class="btn btn-outline-danger rounded-pill px-3">Keluar</button>';
});
