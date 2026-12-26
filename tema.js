/* Tema antes de pintar: automático, claro u oscuro */
var ponerTema = function () {
  var t = 'auto', r = document.documentElement;
  try { t = JSON.parse(localStorage.getItem('kiche.tema')) || 'auto'; } catch (e) {}
  if (t === 'auto') t = r.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  r.classList.toggle('dk', t === 'dark');
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#1d1e21' : '#f8fafd';
};
ponerTema();
