'use strict';
/* Búsqueda en el diccionario. No toca la página, así se puede probar con Node.
   Entrada: e español · k kꞌicheꞌ · c categoría · m morfemas [parte, tipo, significado]
            x ejemplos [kꞌicheꞌ, español] · f fuente · r motivo de revisión */
const Buscador = (() => {
  const APOSTROFOS = /['’ʼʻ‘`´ꞌꞋ]/g;
  const uno = s => s.toLowerCase().replace(APOSTROFOS, 'ꞌ').replace(/(\p{L})\((ik|o|u)\)/gu, '$1$2').replace(/[^\p{L}\p{N}ꞌ -]/gu, ' ').replace(/\s+/g, ' ').trim();
  const sinTildes = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const conGlotal = s => sinTildes(uno(s));                 // conserva glotales, ignora tildes y diéresis
  const flex = s => conGlotal(s).replace(/ꞌ/g, '');         // ignora todo
  const VACIAS = new Set('el la los las un una unos unas de del al en y o que se a su mi tu es por con'.split(' '));

  const RAICES = 'Análisis de otras palabras';
  let datos = [], frases = [];
  const esFrase = e => /[.?!]$/.test(e.e) && !/^\S+\s*\(/.test(e.e);

  function cargar(lista) {
    datos = lista.map((d, i) => {
      const te = d.e.split(' / ').flatMap(t => [t, t.replace(/\s*\(.*?\)/g, '')]);
      const tk = d.k.split(/ \/ | \(o /).concat(d.k);
      return { ...d, i, id: d.k + '|' + d.e.split(' / ')[0], frase: esFrase(d),
        es: terminos(te), ki: terminos(tk),
        sig: flex((d.m || []).map(m => m[2]).join(' ')) };
    });
    const vistas = new Set();
    frases = [];
    const poner = (k, e) => { const c = flex(k); if (!vistas.has(c)) { vistas.add(c); frases.push({ k, e, fk: ' ' + flex(k) + ' ', fe: ' ' + flex(e) + ' ' }); } };
    datos.forEach(d => { if (d.frase && !d.r) poner(d.k, d.e); (d.x || []).forEach(x => poner(x[0], x[1])); });
    return datos;
  }
  const terminos = l => [...new Set(l.map(uno))].filter(Boolean).map(t => ({ t, g: conGlotal(t), f: flex(t) }));

  function cerca(a, b) {                                    // ¿difieren en una sola letra?
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return d + (a.length - i) + (b.length - j) <= 1;
  }

  function puntaje(d, q, campo) {
    let p = 0;
    for (const t of d[campo]) {
      let s = 0;
      if (t.t === q.t) s = 100;
      else if (t.g === q.g) s = 96;
      else if (t.f === q.f) s = 90;
      else if ((' ' + t.f + ' ').includes(' ' + q.f + ' ')) s = 62 - Math.min(20, t.f.length - q.f.length) + (t.f.startsWith(q.f + ' ') ? 6 : 0);
      else if (q.f.length > 1 && t.f.startsWith(q.f)) s = 38 - Math.min(14, t.f.length - q.f.length);
      else if (q.f.length > 2 && (' ' + t.f).includes(' ' + q.f)) s = 22;
      else if (q.f.length > 3 && t.f.length > 3 && cerca(t.f, q.f)) s = 14;
      if (s > p) p = s;
    }
    if (p < 20 && campo === 'es' && q.f.length > 2 && (' ' + d.sig + ' ').includes(' ' + q.f + ' ')) p = 20;
    return p && p + (d.f ? 1 : 0) + (d.x ? 1 : 0) - (d.frase ? 25 : 0) - (d.r ? 3 : 0) - d.es.length * 2.1 - (d.f === RAICES ? 1.5 : 0);   // las raíces, después de las palabras completas
  }

  function buscar(texto, dir) {
    texto = String(texto).slice(0, 200);
    const q = { t: uno(texto), g: conGlotal(texto), f: flex(texto) };
    if (!q.f) return null;
    const campo = dir === 'es' ? 'es' : 'ki';
    const res = datos.map(d => ({ d, p: puntaje(d, q, campo) })).filter(r => r.p > 0)
      .sort((a, b) => b.p - a.p || a.d.i - b.d.i);
    const exactas = res.filter(r => r.p >= 60 && r.d[campo].some(t => t.f === q.f));
    if (!exactas.length && dir === 'es') {                  // «casas» → «casa»
      const singular = [q.f.replace(/s$/, ''), q.f.replace(/es$/, '')].find(x => x !== q.f && x.length > 2 && datos.some(d => d.es.some(t => t.f === x)));
      if (singular) return buscar(singular, dir);
    }
    const varias = q.f.includes(' ');
    const palabras = q.f.split(' ').filter(w => !VACIAS.has(w));
    const lado = dir === 'es' ? 'fe' : 'fk';
    const usos = frases.filter(f => !varias ? f[lado].includes(' ' + q.f + ' ')
      : palabras.length && palabras.every(w => f[lado].includes(' ' + w + ' ')));
    return {
      directas: (exactas.length ? exactas : varias ? [] : res.filter(r => r.p >= 40)).map(r => r.d),
      cercanas: res.filter(r => exactas.length || varias ? !exactas.includes(r) && r.p >= (varias ? 40 : 18) : r.p < 40).map(r => r.d),
      frases: usos,
      glosa: varias && !exactas.length ? glosa(q.t.replace(/-/g, ' '), campo) : null
    };
  }

  /* Palabra por palabra: solo coincidencias completas, nunca pedazos de otra palabra */
  function glosa(f, campo) {
    const w = f.split(' '), sal = [];
    const hallar = s0 => {
      const s = flex(s0);
      const formas = campo === 'es' ? [s, s.replace(/s$/, ''), s.replace(/es$/, ''), s.replace(/a$/, 'o')] : [s];
      for (const x of formas) {
        const c = datos.filter(d => !d.frase && d[campo].some(t => t.f === x));
        if (c.length) return c.sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0) || a.es.length - b.es.length)[0];
      }
    };
    for (let i = 0; i < w.length;) {
      let n = Math.min(4, w.length - i), d;
      for (; n > 0; n--) if ((d = hallar(w.slice(i, i + n).join(' ')))) break;
      n = Math.max(n, 1);
      sal.push({ texto: w.slice(i, i + n).join(' '), d });
      i += n;
    }
    return sal.some(x => x.d) ? sal : null;
  }

  /* Palabras que suenan parecido y solo cambian en una glotal */
  function confusiones(d) {
    const a = d.ki.filter(t => t.f.length > 1);
    return datos.filter(o => o !== d && !o.frase && o.ki.some(t => a.some(u => u.f === t.f && u.g !== t.g)) &&
      !o.ki.some(t => a.some(u => u.g === t.g)) && !o.es.some(t => d.es.some(u => u.f === t.f)));
  }

  /* Una parte de palabra, como «tiꞌj» en «qupibꞌal tiꞌj»: su ficha del diccionario o, si no tiene, una armada con su significado */
  const limpia = p => conGlotal(p.replace(/[()]/g, '')).replace(/-/g, '');
  const esAfijo = p => /^\s*-|-\s*$/.test(p);
  const palabrasDe = s => flex(s).split(' ').filter(w => w.length > 1 && !VACIAS.has(w));
  const usan = (g, afijo, menos) => datos.filter(d => d !== menos && (d.m || []).some(m => limpia(m[0]) === g && esAfijo(m[0]) === afijo));
  const laUsan = d => d.k.includes(' / ') ? [] : usan(limpia(d.k), false, d);
  function parte([p, tipo, sig]) {
    const g = limpia(p), afijo = esAfijo(p), quiere = palabrasDe(sig);
    if (!g) return null;
    const iguales = afijo ? [] : datos.filter(d => !d.frase && d.ki.some(t => t.g.replace(/-/g, '') === g));
    const ficha = iguales.find(d => d.es.some(t => t.f === flex(sig))) || iguales.find(d => palabrasDe(d.e).some(w => quiere.includes(w)));
    if (ficha) return ficha;
    return { parte: true, k: p.trim(), e: sig, tipo, iguales,
      usan: usan(g, afijo) };
  }

  /* Orden alfabético del kꞌicheꞌ: las consonantes compuestas cuentan como una letra */
  const LETRAS = ['a','bꞌ','ch','chꞌ','e','i','j','k','kꞌ','l','m','n','o','p','q','qꞌ','r','s','t','tꞌ','tz','tzꞌ','u','w','x','y','ꞌ'];
  const conCierre = s => /(^|[^bkqtzh])ꞌ/.test(conGlotal(s)) || /(^|[^c])hꞌ|(^|[^t])zꞌ/.test(conGlotal(s));
  const inicial = (d, dir) => {
    if (dir === 'es') return flex(d.e)[0];
    const s = conGlotal(d.k).replace(/^[-ꞌ ]+/, '');
    return LETRAS.filter(l => s.startsWith(l)).sort((a, b) => b.length - a.length)[0];
  };
  function abecedario(dir) {
    const m = new Map();
    const col = new Intl.Collator('es');
    datos.filter(d => !d.frase).forEach(d => { const l = inicial(d, dir); if (l && /\p{L}/u.test(l)) (m.get(l) || m.set(l, []).get(l)).push(d); });
    // El cierre glotal también es letra. No se escribe al inicio, así que reúne las palabras que lo llevan dentro o al final
    if (dir === 'ki') m.set('ꞌ', datos.filter(d => !d.frase && conCierre(d.k)));
    m.forEach(v => v.sort((a, b) => dir === 'es' ? col.compare(a.e, b.e) : col.compare(a.k, b.k)));
    return [...m].sort((a, b) => dir === 'es' ? a[0].localeCompare(b[0]) : LETRAS.indexOf(a[0]) - LETRAS.indexOf(b[0]));
  }
  return { cargar, buscar, parte, laUsan, confusiones, abecedario, flex, porId: id => datos.find(d => d.id === id), porPalabra: k => datos.find(d => uno(d.k) === uno(k)) };
})();
if (typeof module !== 'undefined') module.exports = Buscador;
