'use strict';
{
const $ = id => document.getElementById(id);
const vista = $('vista'), texto = $('texto'), hoja = $('hoja');

/* Crea un elemento; el texto siempre entra como texto, nunca como HTML */
function el(etq, props = {}, ...hijos) {
  const n = document.createElement(etq);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v != null) n.setAttribute(k === 'cls' ? 'class' : k, v);
  }
  n.append(...hijos.flat(Infinity).filter(h => h != null && h !== false && h !== ''));
  return n;
}
const TRAZOS = {
  bajar: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  copiar: 'M9 9h10v11H9zM15 9V4H5v11h4', guardar: 'M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z',
  reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8v4.5l3 2', ir: 'm9 6 6 6-6 6', lista: 'M5 12.5l4.5 4.5L19 7.5', buscar: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5'
};
function icono(n, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  p.setAttribute('d', TRAZOS[n]); s.append(p); return s;
}
/* Pinta las glotales: bꞌ chꞌ kꞌ qꞌ tꞌ tzꞌ y el cierre glotal solo */
const ki = s => s.split(/((?:tz|ch|[bkqt])?ꞌ)/i).filter(Boolean).map(p => p.endsWith('ꞌ') ? el('span', { cls: 'g' }, p) : p);
const may = s => s[0] === 'ꞌ' ? s : s.charAt(0).toUpperCase() + s.slice(1);

/* Memoria del teléfono */
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem('kiche.' + k)) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem('kiche.' + k, JSON.stringify(v)); } catch {} };
const arreglo = v => Array.isArray(v) ? v : [];             // un dato dañado no debe impedir que la app abra
// lo guardado antes de la 2.3 tenía comillas en lugar de glotal
let guardadas = arreglo(leer('guardadas', [])).filter(i => typeof i === 'string').map(i => i.replace(/’/g, 'ꞌ'));
let recientes = arreglo(leer('recientes', [])).filter(r => r && typeof r.t === 'string' && (r.d === 'es' || r.d === 'ki'));
let dir = leer('direccion', 'es') === 'ki' ? 'ki' : 'es';
const letra = { es: 'a', ki: 'a' };
let explicaciones;                                          // se bajan aparte, después de mostrar la app
let listo = false, total = 0, espera, esperaReciente, invitacion;

/* ── Piezas ── */
const tit = t => el('h2', { cls: 'h3' }, t);
const grupo = filas => el('div', { cls: 'grupo' }, filas);
function fila(d, d1 = dir) {
  return el('button', { cls: 'fila', onclick: () => abrirFicha(d) }, el('div', {},
    el('b', {}, d1 === 'es' ? ki(may(d.k)) : may(d.e)), el('small', {}, d1 === 'es' ? may(d.e) : ki(may(d.k)))), icono('ir', 'chev'));
}
const filaFrase = x => el('div', { cls: 'fila frase' }, el('div', {}, el('b', {}, ki(x.k)), el('small', {}, may(x.e))));
const plegable = (t, abierto, ...h) => { const d = el('details', {}, el('summary', {}, t), h); d.open = abierto; return d; };

function acciones(d) {
  const b = el('button', { 'aria-pressed': 'false' });
  const pinta = () => { const s = guardadas.includes(d.id); b.replaceChildren(icono('guardar'), s ? 'Guardada' : 'Guardar'); b.setAttribute('aria-pressed', String(s)); };
  b.addEventListener('click', () => {
    guardadas = guardadas.includes(d.id) ? guardadas.filter(i => i !== d.id) : [d.id, ...guardadas];
    guardar('guardadas', guardadas); pinta();
    if (seccion() === 'guardadas') pintar();
  });
  pinta();
  return el('div', { cls: 'acciones' }, el('button', { onclick: () => copiar(d.k) }, icono('copiar'), 'Copiar'), !d.parte && b);
}
function heroe(d, d1 = dir) {
  const a = d1 === 'es' ? may(d.k) : may(d.e);
  return el('section', { cls: 'heroe' }, el('div', { cls: 'pal' + (a.length > 22 ? ' larga' : '') }, d1 === 'es' ? ki(a) : a),
    el('div', { cls: 'sig' }, d1 === 'es' ? may(d.e) : may(d.k)), acciones(d));
}
/* La explicación puede llegar después que la ficha: se muestra en cuanto está */
const pedirExplicaciones = () => explicaciones ||= fetch('explicaciones.json').then(r => r.ok ? r.json() : Promise.reject()).catch(() => { explicaciones = null; return {}; });
function explicacion(d) {
  const caja = plegable('Explicación', false);
  caja.hidden = true;
  pedirExplicaciones().then(x => { if (typeof x[d.id] === 'string') { caja.append(el('p', {}, x[d.id])); caja.hidden = false; } });
  return caja;
}
/* Ficha de una parte que no tiene entrada propia */
function detalleParte(d) {
  return [el('div', { cls: 'chips' }, d.tipo && el('span', {}, may(d.tipo)), el('span', {}, 'Tomada del análisis de otras palabras')),
    d.usan.length && tit(d.usan.length === 1 ? 'La usa 1 palabra' : `La usan ${d.usan.length} palabras`), d.usan.length && lista(d.usan, 8, 'es'),
    d.iguales.length && tit('Se escribe igual'), d.iguales.length && lista(d.iguales, 4, 'es')].filter(Boolean);
}
/* Todo lo que se sabe de una palabra */
function detalle(d) {
  const partes = (d.m || []).filter(m => d.m.length > 1 || Buscador.flex(m[0]) !== Buscador.flex(d.k));
  const conf = Buscador.confusiones(d).slice(0, 4), usan = Buscador.laUsan(d);
  return [
    d.r && el('p', { cls: 'risk' }, 'Dato por revisar. ' + d.r),
    partes.length && plegable('Cómo se forma', true, el('div', { cls: 'partes' }, partes.map(m => {
      const destino = Buscador.parte(m), enlaza = destino && destino !== d;
      return el(enlaza ? 'button' : 'div', enlaza ? { onclick: () => abrirFicha(destino) } : {}, el('span', { cls: 'mor' }, ki(m[0])),
        el('span', {}, may(m[2]), m[1] && el('small', {}, may(m[1]))), enlaza && icono('ir', 'chev'));
    }))),
    d.x && plegable(d.x.length > 1 ? 'Ejemplos' : 'Ejemplo', true, grupo(d.x.map(x => filaFrase({ k: x[0], e: x[1] })))),
    conf.length && plegable('No confundir con', true, grupo(conf.map(c => fila(c, 'es')))),
    usan.length && plegable(usan.length === 1 ? 'La usa 1 palabra' : `La usan ${usan.length} palabras`, d.f === 'Análisis de otras palabras', el('div', { cls: 'dentro' }, lista(usan, 6, 'es'))),
    explicacion(d),
    el('div', { cls: 'chips' }, d.c && el('span', {}, d.c), el('span', {}, d.f ? 'Fuente: ' + d.f : 'Sin fuente registrada'))
  ].filter(Boolean);
}
function abrirHoja(titulo, ...h) {
  $('atras').hidden = pila.length < 2;
  $('hojaTitulo').textContent = titulo; $('hojaCuerpo').replaceChildren(...h.filter(Boolean));
  if (!hoja.open) hoja.showModal();
  hoja.scrollTop = 0;
}
/* Las fichas abiertas una desde otra se apilan, para poder volver */
let pila = [];
function abrirFicha(d) {
  if (!hoja.open) pila = [];
  if (pila.at(-1)?.d !== d) { if (pila.length) pila.at(-1).y = hoja.scrollTop; pila.push({ d }); }
  mostrarFicha();
}
const mostrarFicha = () => { const { d, y } = pila.at(-1); abrirHoja('Detalle', heroe(d, 'es'), ...(d.parte ? detalleParte(d) : detalle(d))); hoja.scrollTop = y || 0; };
$('atras').addEventListener('click', () => { pila.pop(); mostrarFicha(); });
hoja.addEventListener('close', () => { pila = []; });
$('cerrar').addEventListener('click', () => hoja.close());
hoja.addEventListener('click', e => { if (e.target === hoja) hoja.close(); });

async function copiar(t) {
  try { await navigator.clipboard.writeText(t); avisar('Copiado: ' + t); } catch { avisar('No se pudo copiar'); }
}
let relojAviso;
function avisar(t, boton, accion) {
  clearTimeout(relojAviso);
  $('aviso').replaceChildren(el('span', {}, t), boton ? el('button', { onclick: accion }, boton) : '');
  (hoja.open ? hoja : document.body).append($('aviso'));
  $('aviso').hidden = false;
  if (!boton) relojAviso = setTimeout(() => { $('aviso').hidden = true; }, 2600);
}
/* Lista larga: muestra por tandas */
function lista(datos, tanda = 40, d1 = dir) {
  const g = grupo([]), caja = el('div', {}, g), mas = el('button', { cls: 'mas' });
  let n = 0;
  const sigue = () => {
    g.append(...datos.slice(n, n += tanda).map(d => fila(d, d1)));
    if (n < datos.length) { mas.textContent = `Ver más (${datos.length - n})`; caja.append(mas); } else mas.remove();
  };
  mas.addEventListener('click', sigue); sigue();
  return caja;
}
function vacio(ic, t, p, boton) {
  return el('section', { cls: 'vacio' }, el('div', { cls: 'ic' }, icono(ic)), el('h2', {}, t), el('p', {}, p), boton && el('div', { cls: 'acciones' }, boton));
}

/* ── Vistas ── */
function inicio() {
  const pares = [['Ja', 'Jaꞌ'], ['Mes', 'Meꞌs'], ['Ik', 'Ikꞌ']].map(p => p.map(Buscador.porPalabra)).filter(p => p[0] && p[1]);
  return [
    tit('Una glotal cambia la palabra'),
    ...pares.map(p => el('div', { cls: 'par' }, p.map(d => el('button', { onclick: () => abrirFicha(d) }, el('b', {}, d.k), el('small', {}, may(d.e)))))),
    el('p', { cls: 'lead' }, 'Si no escribes la glotal, la búsqueda encuentra la palabra de todos modos.')
  ].filter(Boolean);
}
function resultados(q) {
  const r = Buscador.buscar(q, dir);
  if (!r) return inicio();
  const h = [];
  if (r.directas.length) {
    h.push(heroe(r.directas[0]), ...detalle(r.directas[0]));
    if (r.directas.length > 1) h.push(tit(dir === 'es' ? 'También se dice' : 'Otras coincidencias'), lista(r.directas.slice(1), 6));
  }
  if (r.glosa) h.push(tit('Palabra por palabra'), el('section', { cls: 'tarj' },
    el('div', { cls: 'glosa' }, r.glosa.map(g => g.d
      ? el('button', { onclick: () => abrirFicha(g.d) }, el('b', {}, dir === 'es' ? may(g.d.k.split(' / ')[0]) : may(g.d.e.split(' / ')[0])), el('small', {}, g.texto))
      : el('div', {}, el('b', {}, '—'), el('small', {}, g.texto + ', no está')))),
    el('p', {}, 'Es una guía, no una oración correcta: en kꞌicheꞌ el verbo suele ir primero y lleva marcas de tiempo y persona.')));
  if (r.frases.length) h.push(tit('En frases'), grupo(r.frases.slice(0, 5).map(filaFrase)));
  if (r.cercanas.length) h.push(tit(r.directas.length || r.glosa ? 'Relacionadas' : 'Quizá buscabas'), lista(r.cercanas, 8));
  if (!h.length) h.push(vacio('buscar', `«${q}» no está en el diccionario`, 'Prueba en singular o con otra forma de la palabra.',
    el('button', { onclick: () => ir(q, dir === 'es' ? 'ki' : 'es') }, dir === 'es' ? 'Buscar como kꞌicheꞌ' : 'Buscar como español')));
  return h;
}
const segmento = (ops, act, al) => el('div', { cls: 'seg' }, ops.map(([v, t]) =>
  el('button', { 'aria-pressed': String(v === act), onclick: () => al(v) }, v === act && icono('lista'), t)));
function abecedario() {
  const abc = Buscador.abecedario(dir), act = abc.find(a => a[0] === letra[dir]) || abc[0];
  return [segmento([['ki', 'Kꞌicheꞌ'], ['es', 'Español']], dir, d => { ponerDir(d); pintar(); }),
    el('div', { cls: 'letras' }, abc.map(([l]) => el('button', { 'aria-label': l === 'ꞌ' ? 'Cierre glotal' : may(l), 'aria-pressed': String(l === act[0]), onclick: () => { letra[dir] = l; pintar(); } }, dir === 'ki' ? ki(may(l)) : may(l)))),
    tit((act[1].length === 1 ? '1 palabra' : act[1].length + ' palabras') + (act[0] === 'ꞌ' ? ' con cierre glotal' : '')), lista(act[1], 40, dir === 'ki' ? 'es' : 'ki')];
}
function misGuardadas() {
  const l = guardadas.map(Buscador.porId).filter(Boolean);
  return l.length ? [tit(l.length === 1 ? '1 palabra guardada' : l.length + ' palabras guardadas'), lista(l, 40, 'es')]
    : [vacio('guardar', 'Todavía no has guardado palabras', 'Busca una palabra y toca «Guardar» para tenerla aquí, también sin conexión.', el('button', { onclick: () => { location.hash = '#buscar'; } }, 'Ir a traducir'))];
}
const seccion = () => ['abecedario', 'guardadas'].find(s => location.hash === '#' + s) || 'buscar';
function pintar() {
  if (!listo) return;
  const s = seccion();
  document.querySelectorAll('.bnav a').forEach(a => a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('buscador').hidden = document.querySelector('.idiomas').hidden = s !== 'buscar';
  $('titulo').classList.toggle('oculto', s === 'buscar');
  $('titulo').textContent = s === 'abecedario' ? 'Abecedario' : s === 'guardadas' ? 'Guardadas' : 'Traductor Kꞌicheꞌ';
  document.querySelector('.cuerpo').classList.toggle('dos', s === 'buscar');
  const t = texto.value.trim();
  vista.replaceChildren(...(s === 'abecedario' ? abecedario() : s === 'guardadas' ? misGuardadas() : t ? resultados(t) : inicio()));
}

/* ── Menú ── */
$('menu').addEventListener('click', function menu() {
  pila = [];
  const seg = segmento([['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], leer('tema', 'auto'), v => { guardar('tema', v); ponerTema(); menu(); });
  const n = guardadas.length;
  const acceso = el('button', { cls: 'fila', onclick: () => { hoja.close(); location.hash = '#guardadas'; } }, el('div', { cls: 'ic' }, icono('guardar')),
    el('div', {}, el('b', { cls: 'menor' }, 'Guardadas'), el('small', {}, n === 1 ? '1 palabra' : n + ' palabras')), icono('ir', 'chev'));
  const historial = recientes.length ? plegable(`Historial (${recientes.length})`, leer('historial', false) === true, el('div', { cls: 'dentro' }, grupo(recientes.map(r => el('button', { cls: 'fila', onclick: () => { hoja.close(); location.hash = '#buscar'; ir(r.t, r.d); } },
      el('div', { cls: 'ic' }, icono('reloj')), el('div', {}, el('b', { cls: 'menor' }, r.t), el('small', {}, r.d === 'es' ? 'Español a kꞌicheꞌ' : 'Kꞌicheꞌ a español')), icono('ir', 'chev')))),
    el('button', { cls: 'mas', onclick: () => { recientes = []; guardar('recientes', recientes); menu(); } }, 'Borrar historial')))
    : plegable('Historial', leer('historial', false) === true, el('p', {}, 'Aquí aparecerán las palabras que busques.'));
  historial.addEventListener('toggle', () => guardar('historial', historial.open));   // queda como la persona lo dejó
  abrirHoja('Tu actividad', grupo([acceso]), historial, tit('Apariencia'), seg, tit('Diccionario'),
    grupo([['Contenido', `${total.toLocaleString('es-GT')} entradas, disponibles sin conexión una vez instalada la app`],
      ['Alcance', 'Herramienta de estudio. No reemplaza a un hablante ni a las fuentes de la ALMG']].map(([a, b]) =>
      el('div', { cls: 'fila' }, el('div', {}, el('b', { cls: 'menor' }, a), el('small', {}, b))))),
    conAct && tit('Actualizaciones'), conAct && grupo([filaActualizar()]));
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ponerTema);
new MutationObserver(ponerTema).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ── Buscador ── */
function ponerDir(d) {
  dir = d; guardar('direccion', d);
  $('origen').textContent = d === 'es' ? 'Español' : 'Kꞌicheꞌ';
  $('destino').textContent = d === 'es' ? 'Kꞌicheꞌ' : 'Español';
  texto.placeholder = d === 'es' ? 'Escribe en español' : 'Escribe en kꞌicheꞌ';
  $('teclas').hidden = d === 'es';
  $('cambiar').classList.toggle('giro', d === 'ki');
}
const alto = () => { texto.style.height = 'auto'; if (texto.value) texto.style.height = texto.scrollHeight + 'px'; $('borrar').hidden = !texto.value; $('pegar').hidden = !!texto.value || !navigator.clipboard?.readText; document.querySelector('.campo').classList.toggle('vacia', !texto.value); };
const recordarTexto = () => { try { sessionStorage.setItem('kiche.texto', texto.value); } catch {} };
function alEscribir() {
  if (texto.value.includes('\n')) texto.value = texto.value.replace(/\n+/g, ' ');
  alto(); recordarTexto();
  clearTimeout(espera); clearTimeout(esperaReciente);
  espera = setTimeout(pintar, 90);
  esperaReciente = setTimeout(recordar, 1500);
}
function recordar() {                                       // solo cuando se deja de escribir y hubo resultado
  const t = texto.value.trim();
  if (!listo || t.length < 2 || !Buscador.buscar(t, dir)?.directas.length) return;
  recientes = [{ t, d: dir }, ...recientes.filter(r => r.t !== t)].slice(0, 60);
  guardar('recientes', recientes);
}
function ir(t, d) { ponerDir(d); texto.value = t; alto(); recordarTexto(); recordar(); pintar(); scrollTo(0, 0); }
texto.addEventListener('input', alEscribir);
texto.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); recordar(); texto.blur(); } });
$('borrar').addEventListener('click', () => { texto.value = ''; alEscribir(); pintar(); texto.focus(); });
$('pegar').addEventListener('click', async () => {
  try { const t = (await navigator.clipboard.readText()).trim().replace(/\s+/g, ' ').slice(0, 200); if (t) ir(t, dir); else avisar('No hay texto copiado'); }
  catch { avisar('El navegador no permitió pegar. Mantén presionado el cuadro y elige Pegar'); }
});
$('cambiar').addEventListener('click', () => {              // si hay resultado, lo usa como nueva búsqueda
  const t = texto.value.trim(), r = t && listo && Buscador.buscar(t, dir)?.directas[0];
  ir(r ? (dir === 'es' ? r.k : r.e).split(' / ')[0].toLowerCase() : t, dir === 'es' ? 'ki' : 'es');
});
$('teclas').append(...['ꞌ', 'bꞌ', 'chꞌ', 'kꞌ', 'qꞌ', 'tꞌ', 'tzꞌ'].map(c =>
  el('button', { type: 'button', 'aria-label': c === 'ꞌ' ? 'Cierre glotal' : c, onpointerdown: e => e.preventDefault(), onclick: () => {
    texto.setRangeText(c, texto.selectionStart, texto.selectionEnd, 'end'); texto.focus(); alEscribir(); } }, c)));
addEventListener('hashchange', () => { if (hoja.open) hoja.close(); pintar(); scrollTo(0, 0); });

/* ── Arranque ── */
ponerDir(dir);
try { texto.value = sessionStorage.getItem('kiche.texto') || ''; } catch {}
alto();
fetch('diccionario.json').then(r => { if (!r.ok) throw 0; return r.json(); })
  .then(d => { total = Buscador.cargar(d).length; listo = true; pintar(); setTimeout(() => { pedirExplicaciones(); activarSinConexion(); }, 300); })
  .catch(() => vista.replaceChildren(vacio('buscar', 'No se pudo abrir el diccionario', 'La app debe abrirse desde una dirección web, no con doble clic en el archivo. Si ya es así, revisa la conexión y recarga.')));

/* ── PWA: instalar, sin conexión y versiones nuevas ── */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitacion = e; $('instalar').hidden = false; });
$('instalar').addEventListener('click', async () => { $('instalar').hidden = true; await invitacion?.prompt(); invitacion = null; });
addEventListener('appinstalled', () => { $('instalar').hidden = true; });
/* La versión nueva se descarga sola y espera a que la persona toque «Actualizar». */
const act = { sw: null, reg: null, ocupado: false, t: 'Buscar actualización', s: 'Comprueba si hay una versión nueva' };
const conAct = 'serviceWorker' in navigator && self === top;
function filaActualizar() {
  return el('button', { cls: 'fila', id: 'actualizar', onclick: () => act.sw ? aplicar() : buscarVersion() }, el('div', { cls: 'ic' }, icono('bajar')),
    el('div', { role: 'status' }, el('b', { cls: 'menor' }, act.t), el('small', {}, act.s)));
}
function decirAct(t, s, ocupado = false) {
  Object.assign(act, { t, s, ocupado });
  const f = $('actualizar');
  if (!f) return;
  f.querySelector('b').textContent = t; f.querySelector('small').textContent = s; f.setAttribute('aria-disabled', String(ocupado));
}
const version = () => new Promise(ok => {
  const sw = navigator.serviceWorker.controller;
  if (!sw) return ok('');
  const c = new MessageChannel(), t = setTimeout(() => ok(''), 1500);
  c.port1.onmessage = e => { clearTimeout(t); ok(String(e.data)); };
  sw.postMessage('version', [c.port2]);
});
function ofrecer(sw) {
  if (act.sw === sw) return;
  act.sw = sw;
  decirAct('Actualizar ahora', 'Ya se descargó una versión nueva');
  if (!hoja.open) avisar('Hay una versión nueva', 'Actualizar', aplicar);
}
function aplicar() {
  if (act.ocupado) return;
  decirAct('Actualizando…', 'La app se abrirá de nuevo aquí mismo', true);
  try { sessionStorage.setItem('kiche.actualizada', '1'); } catch {}
  const sw = act.reg?.waiting || act.sw;
  if (sw.state === 'activated') return location.reload();
  sw.postMessage('actualizar');
  setTimeout(() => location.reload(), 5000);
}
async function buscarVersion() {
  if (act.ocupado) return;
  decirAct('Buscando…', 'Un momento', true);
  try {
    if (!act.reg) throw 0;
    await act.reg.update();
    const sw = act.reg.installing;
    if (sw) {
      decirAct('Descargando…', 'No cierres la app', true);
      await new Promise(ok => { const f = () => { if (sw.state !== 'installing') ok(); }; sw.addEventListener('statechange', f); f(); });
      if (sw.state === 'redundant') throw 0;
    }
    act.ocupado = false;
    if (act.sw || act.reg.waiting) return ofrecer(act.sw || act.reg.waiting);
    const v = await version();
    decirAct('Buscar actualización', 'Ya tienes la versión más reciente' + (v ? ` (${v})` : ''));
  } catch { decirAct('Buscar actualización', 'No se pudo comprobar. Revisa tu conexión a internet'); }
}
function activarSinConexion() {                             // al final, para no competir con la primera carga
  if (!conAct) return;
  const SW = navigator.serviceWorker, habia = !!SW.controller;
  let ultima = Date.now();
  const info = async () => {
    const v = await version();
    try { if (v && sessionStorage.getItem('kiche.actualizada')) { sessionStorage.removeItem('kiche.actualizada'); avisar('La app se actualizó a la versión ' + v); } } catch {}
    if (v && !act.sw && !act.ocupado) decirAct('Buscar actualización', 'Tienes la versión ' + v);
  };
  SW.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    act.reg = reg; info();
    const vigilar = sw => sw?.addEventListener('statechange', () => { if (sw.state === 'installed' && SW.controller) ofrecer(sw); });
    if (reg.waiting && habia) ofrecer(reg.waiting);
    vigilar(reg.installing);
    reg.addEventListener('updatefound', () => vigilar(reg.installing));
    const revisar = () => { if (!act.sw && !act.ocupado && !document.hidden && navigator.onLine && Date.now() - ultima > 3e5) { ultima = Date.now(); reg.update().catch(() => {}); } };
    document.addEventListener('visibilitychange', revisar); addEventListener('online', revisar);
  }).catch(() => {});
  SW.addEventListener('controllerchange', () => { if (habia || act.ocupado) location.reload(); else info(); });
}
}
