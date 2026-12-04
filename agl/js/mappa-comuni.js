/* Mappa per scegliere i comuni di interesse (iscrizione aste): Italia > regione > provincia > comuni.
   Dati in /agl/mappa (italia.js + p/<SIGLA>.js), generati da sito-correale-servizio\prepara-mappa.ps1. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var LIMITE = 200; // caratteri che entrano nel riquadro del contratto (3 righe)
  var campo = document.getElementById('geo'); if (!campo) return;
  var IT = null, caricando = {}, ov = null, svg, gBase, gCur, gLab, elLista, elBriciole, elSpazio, elTutti, elInfo, elVuota;
  var livello = 'italia', regione = null, provincia = null, vb = null, vbBase = null;
  var scelti = []; // {k:'PR|Nome', n:'Nome', p:'PR', tutta:bool}
  var extra = []; // voci già scritte nel campo che non corrispondono a un comune della mappa

  /* ---------- pulsante "Usa la mappa" sotto il campo ---------- */
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'btn btn-agl-line mc-apri';
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>Usa la mappa';
  campo.parentNode.appendChild(btn);
  btn.addEventListener('click', apri);

  var css = document.createElement('style');
  css.textContent =
    '.mc-apri{margin-top:10px;padding:10px 16px;font-size:.78rem}' +
    '.mc-ov{position:fixed;inset:0;z-index:200;background:#f0eded;display:flex;flex-direction:column;font-family:inherit;color:#0f172a}.mc-ov[hidden]{display:none!important}' +
    '.mc-top{display:flex;align-items:center;gap:12px;padding:12px 18px;background:#fff;border-bottom:1px solid #d9d4d4;flex-wrap:wrap}' +
    '.mc-top h2{font-size:1.05rem;color:#4f6080;margin:0;flex:1 1 auto}' +
    '.mc-x{border:0;background:none;font-size:1.9rem;line-height:1;color:#4f6080;cursor:pointer;padding:0 6px}' +
    '.mc-cor{flex:1;display:grid;grid-template-columns:1fr 330px;min-height:0}' +
    '.mc-map{position:relative;min-height:0;display:flex;flex-direction:column}' +
    '.mc-bc{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 16px;font-size:.85rem;color:#566278}' +
    '.mc-bc button{border:0;background:none;color:#4f6080;font:inherit;font-weight:600;cursor:pointer;padding:2px 0;text-decoration:underline}' +
    '.mc-bc b{color:#0f172a}' +
    '.mc-svgw{flex:1;min-height:0;position:relative}' +
    '.mc-svgw svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer;user-select:none}' +
    '.mc-zoom{position:absolute;right:12px;top:12px;display:flex;flex-direction:column;gap:6px}' +
    '.mc-zoom button{width:38px;height:38px;border-radius:6px;border:1px solid #d9d4d4;background:#fff;color:#4f6080;font-size:1.3rem;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.08)}' +
    '.mc-info{position:absolute;left:12px;bottom:12px;right:60px;background:rgba(255,255,255,.95);border-radius:6px;padding:8px 12px;font-size:.85rem;color:#3b4a68;box-shadow:0 2px 8px rgba(0,0,0,.08);pointer-events:none}' +
    '.mc-tip{position:fixed;z-index:210;background:#0f172a;color:#fff;font-size:.8rem;padding:4px 9px;border-radius:4px;pointer-events:none;white-space:nowrap;display:none}' +
    '.mc-side{background:#fff;border-left:1px solid #d9d4d4;display:flex;flex-direction:column;min-height:0}' +
    '.mc-side h3{font-size:.8rem;letter-spacing:.1em;text-transform:uppercase;color:#4f6080;padding:16px 18px 8px;margin:0}' +
    '.mc-lista{flex:1;overflow:auto;padding:0 12px;list-style:none;margin:0}' +
    '.mc-lista li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 8px;border-bottom:1px solid #f0eded;font-size:.92rem}' +
    '.mc-lista li button{border:0;background:#f0eded;color:#3b4a68;border-radius:50%;width:26px;height:26px;cursor:pointer;flex:0 0 auto;font-size:1rem;line-height:1}' +
    '.mc-lista li button:hover{background:#4f6080;color:#fff}' +
    '.mc-lista li.mc-ex span{color:#566278;font-style:italic}' +
    '.mc-vuota{padding:6px 20px;color:#566278;font-size:.88rem}' +
    '.mc-piede{padding:14px 16px;border-top:1px solid #d9d4d4;display:grid;gap:10px}' +
    '.mc-spazio{font-size:.8rem;color:#566278}.mc-spazio.troppo{color:#b42318;font-weight:600}' +
    '.mc-barra{height:6px;background:#f0eded;border-radius:3px;overflow:hidden}.mc-barra i{display:block;height:100%;background:#4f6080;width:0}' +
    '.mc-spazio.troppo + .mc-barra i{background:#b42318}' +
    '.mc-tutti{font-size:.75rem!important;padding:9px 12px!important}' +
    '.mc-piede .btn{justify-content:center}.mc-piede [hidden]{display:none!important}.mc-az{display:grid;gap:10px}.mc-az .btn-agl{order:-1}' +
    '@media(max-width:820px){.mc-cor{grid-template-columns:1fr;grid-template-rows:minmax(300px,1fr) auto}.mc-side{border-left:0;border-top:1px solid #d9d4d4;max-height:44vh}.mc-top h2{font-size:.95rem}.mc-side h3{padding:10px 16px 4px}.mc-piede{padding:10px 12px;gap:8px}.mc-piede .btn{padding:12px 10px;font-size:.78rem}.mc-lista li{padding:6px 8px}.mc-az{grid-template-columns:1fr 1fr}.mc-az .btn-agl{order:0}}';
  document.head.appendChild(css);

  /* ---------- caricamento dati ---------- */
  function script(src) {
    if (caricando[src]) return caricando[src];
    caricando[src] = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { caricando[src] = null; ko(new Error(src)); };
      document.head.appendChild(s);
    });
    return caricando[src];
  }
  function datiItalia() { return script('/agl/mappa/italia.js').then(function () { IT = window.MAPPA_IT; }); }
  function datiProvincia(s) { return script('/agl/mappa/p/' + s + '.js').then(function () { return window.MAPPA_PROV[s]; }); }

  /* ---------- scelte <-> campo del contratto ---------- */
  function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim(); }
  function chiave(p, n) { return p + '|' + norm(n); }
  function trova(k) { for (var i = 0; i < scelti.length; i++) if (scelti[i].k === k) return i; return -1; }
  function leggiCampo() {
    scelti = []; extra = [];
    campo.value.split(/[;\n]+|,(?![^(]*\))/).forEach(function (t) {
      t = t.trim(); if (!t) return;
      var m = /^provincia di (.+?) \(([A-Z]{2})(,[^)]*)?\)/i.exec(t);
      if (m) { scelti.push({ k: 'P|' + m[2].toUpperCase(), n: 'Provincia di ' + m[1], p: m[2].toUpperCase(), tutta: true }); return; }
      m = /^(.+?)\s*\(([A-Za-z]{2})\)$/.exec(t);
      if (m) { var p = m[2].toUpperCase(); if (trova(chiave(p, m[1])) < 0) scelti.push({ k: chiave(p, m[1]), n: m[1], p: p }); return; }
      extra.push(t);
    });
  }
  function testo() {
    return scelti.map(function (s) { return s.tutta ? s.n + ' (' + s.p + ', tutti i comuni)' : s.n + ' (' + s.p + ')'; }).concat(extra).join(', ');
  }

  /* ---------- finestra ---------- */
  function apri() {
    leggiCampo();
    if (!ov) costruisci();
    ov.hidden = false; document.body.style.overflow = 'hidden';
    elInfo.textContent = 'Carico la mappa…';
    datiItalia().then(function () { mostraItalia(); aggiornaLista(); }).catch(function () { elInfo.textContent = 'Non riesco a caricare la mappa: controlla la connessione e riprova.'; });
    aggiornaLista();
  }
  function chiudi() { ov.hidden = true; document.body.style.overflow = ''; tip.style.display = 'none'; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var tip = el('div', 'mc-tip'); document.body.appendChild(tip);

  function costruisci() {
    ov = el('div', 'mc-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Scegli i comuni sulla mappa');
    var top = el('div', 'mc-top', '<h2>Scegli i comuni di interesse sulla mappa</h2>');
    var x = el('button', 'mc-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Chiudi la mappa senza importare'); x.onclick = chiudi; top.appendChild(x);
    var cor = el('div', 'mc-cor'), map = el('div', 'mc-map');
    elBriciole = el('div', 'mc-bc');
    var w = el('div', 'mc-svgw');
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    gBase = document.createElementNS(NS, 'g'); gCur = document.createElementNS(NS, 'g'); gLab = document.createElementNS(NS, 'g');
    gLab.setAttribute('pointer-events', 'none');
    svg.appendChild(gBase); svg.appendChild(gCur); svg.appendChild(gLab); w.appendChild(svg);
    var z = el('div', 'mc-zoom');
    [['+', 'Ingrandisci', 0.7], ['−', 'Riduci', 1 / 0.7], ['⟲', 'Vista intera', 0]].forEach(function (b) {
      var bt = el('button', null, b[0]); bt.type = 'button'; bt.title = b[1]; bt.setAttribute('aria-label', b[1]);
      bt.onclick = function () { if (b[2]) zoom(b[2]); else { vb = vbBase.slice(); applica(); } }; z.appendChild(bt);
    });
    w.appendChild(z);
    elInfo = el('div', 'mc-info'); w.appendChild(elInfo);
    map.appendChild(elBriciole); map.appendChild(w);
    var side = el('div', 'mc-side', '<h3>Comuni scelti</h3>');
    elVuota = el('p', 'mc-vuota', 'Nessun comune scelto. Tocca una regione, poi una provincia, poi i comuni che ti interessano.');
    elLista = el('ul', 'mc-lista');
    side.appendChild(elVuota); side.appendChild(elLista);
    var piede = el('div', 'mc-piede');
    elTutti = el('button', 'btn btn-agl-line mc-tutti'); elTutti.type = 'button'; elTutti.hidden = true; elTutti.onclick = tuttaProvincia;
    elSpazio = el('div', 'mc-spazio');
    var barra = el('div', 'mc-barra', '<i></i>');
    var imp = el('button', 'btn btn-agl', 'Importa nel contratto'); imp.type = 'button'; imp.onclick = importa;
    var ann = el('button', 'btn btn-agl-line', 'Annulla'); ann.type = 'button'; ann.onclick = chiudi;
    var az = el('div', 'mc-az'); az.appendChild(ann); az.appendChild(imp);
    piede.appendChild(elTutti); piede.appendChild(elSpazio); piede.appendChild(barra); piede.appendChild(az);
    side.appendChild(piede);
    cor.appendChild(map); cor.appendChild(side);
    ov.appendChild(top); ov.appendChild(cor);
    document.body.appendChild(ov);
    document.addEventListener('keydown', function (e) { if (!ov.hidden && e.key === 'Escape') chiudi(); });
    interazioni();
  }

  /* ---------- disegno ---------- */
  function vuota(g) { while (g.firstChild) g.removeChild(g.firstChild); }
  function forma(g, d, fill, stroke, sw) {
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', fill);
    p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', sw); p.setAttribute('vector-effect', 'non-scaling-stroke');
    p.setAttribute('stroke-linejoin', 'round'); g.appendChild(p); return p;
  }
  function etichetta(x, y, t, size, peso) {
    var e = document.createElementNS(NS, 'text'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('text-anchor', 'middle');
    e.setAttribute('dominant-baseline', 'middle'); e.setAttribute('font-size', size); e.setAttribute('font-weight', peso || 600);
    e.setAttribute('fill', '#0f172a'); e.setAttribute('paint-order', 'stroke'); e.setAttribute('stroke', '#fff'); e.setAttribute('stroke-width', size / 4);
    e.textContent = t; gLab.appendChild(e); return e;
  }
  function inquadra(b) {
    var w = b[2] - b[0], h = b[3] - b[1], m = Math.max(w, h) * 0.06;
    vbBase = [b[0] - m, b[1] - m, w + 2 * m, h + 2 * m]; vb = vbBase.slice(); applica();
  }
  function applica() { svg.setAttribute('viewBox', vb.join(' ')); scalaEtichette(); }
  function scalaEtichette() {
    var r = svg.getBoundingClientRect(); if (!r.width) return;
    var k = Math.max(vb[2] / r.width, vb[3] / r.height); // unita' per pixel
    [].forEach.call(gLab.childNodes, function (t) { var px = +t.getAttribute('data-px') || 12; t.setAttribute('font-size', px * k); t.setAttribute('stroke-width', px * k / 3.5); });
  }
  function provConScelte(s) { for (var i = 0; i < scelti.length; i++) if (scelti[i].p === s) return true; return false; }
  function regConScelte(c) { return IT.p.some(function (p) { return p.r === c && provConScelte(p.s); }); }

  function briciole() {
    elBriciole.innerHTML = '';
    var a = function (t, f) { var b = el('button', null, t); b.type = 'button'; b.onclick = f; elBriciole.appendChild(b); };
    var sep = function () { elBriciole.appendChild(document.createTextNode(' › ')); };
    if (livello === 'italia') { elBriciole.appendChild(el('b', null, 'Italia')); return; }
    a('Italia', mostraItalia); sep();
    if (livello === 'regione') { elBriciole.appendChild(el('b', null, regione.n)); return; }
    a(regione.n, function () { mostraRegione(regione); }); sep();
    elBriciole.appendChild(el('b', null, 'Provincia di ' + provincia.n));
  }

  function mostraItalia() {
    livello = 'italia'; regione = provincia = null; elTutti.hidden = true;
    vuota(gBase); vuota(gCur); vuota(gLab);
    IT.r.forEach(function (r) {
      var p = forma(gCur, r.d, regConScelte(r.c) ? '#b9c4da' : '#e3e8f1', '#4f6080', 0.8);
      p.dataset.tip = r.n; p.style.cursor = 'pointer';
      p.addEventListener('click', function () { if (!trascinato) mostraRegione(r); });
      etichetta(r.x, r.y, r.n, 9).setAttribute('data-px', 9);
    });
    inquadra([0, 0, IT.w, IT.h]); briciole();
    elInfo.textContent = 'Tocca una regione.';
  }
  function mostraRegione(r) {
    livello = 'regione'; regione = r; provincia = null; elTutti.hidden = true;
    vuota(gBase); vuota(gCur); vuota(gLab);
    IT.r.forEach(function (o) { if (o.c !== r.c) forma(gBase, o.d, '#ebe8e8', '#d0cccc', 0.6); });
    IT.p.filter(function (p) { return p.r === r.c; }).forEach(function (p) {
      var f = forma(gCur, p.d, provConScelte(p.s) ? '#b9c4da' : '#e3e8f1', '#4f6080', 0.9);
      f.dataset.tip = 'Provincia di ' + p.n;
      f.addEventListener('click', function () { if (!trascinato) mostraProvincia(p); });
      etichetta(p.x, p.y, p.n, 12).setAttribute('data-px', 12);
    });
    inquadra(r.b); briciole();
    elInfo.textContent = 'Tocca una provincia.';
  }
  function mostraProvincia(p) {
    livello = 'provincia'; provincia = p; if (!regione) regione = IT.r.filter(function (r) { return r.c === p.r; })[0];
    vuota(gBase); vuota(gCur); vuota(gLab);
    IT.p.forEach(function (o) { if (o.s !== p.s) forma(gBase, o.d, '#ebe8e8', '#d0cccc', 0.6); });
    inquadra(p.b); briciole();
    elInfo.textContent = 'Carico i comuni…';
    datiProvincia(p.s).then(function (lista) {
      if (provincia !== p) return;
      var tutta = trova('P|' + p.s) >= 0;
      lista.forEach(function (c) {
        var k = chiave(p.s, c.n), sel = tutta || trova(k) >= 0;
        var f = forma(gCur, c.d, sel ? '#4f6080' : '#f7f8fb', sel ? '#fff' : '#8fa0bf', 0.7);
        f.dataset.tip = c.n; f.dataset.k = k; f.dataset.n = c.n; f._c = c;
        f.addEventListener('click', function () { if (!trascinato) scegli(f); });
        if (sel && !tutta) { var t = etichetta(c.x, c.y, c.n, 11); t.setAttribute('data-px', 11); t.dataset.k = k; }
      });
      scalaEtichette(); aggiornaTutti();
      elInfo.textContent = 'Tocca un comune per sceglierlo, toccalo di nuovo per toglierlo.';
    }).catch(function () { elInfo.textContent = 'Non riesco a caricare i comuni: riprova.'; });
  }

  /* ---------- scelta ---------- */
  function scegli(f) {
    var p = provincia, k = f.dataset.k, iT = trova('P|' + p.s);
    if (iT >= 0) { // c'era "tutta la provincia": la sciolgo in comuni singoli tranne quello toccato
      scelti.splice(iT, 1);
      [].forEach.call(gCur.childNodes, function (x) { if (x.dataset.k !== k) scelti.push({ k: x.dataset.k, n: x.dataset.n, p: p.s }); });
      ridisegnaProvincia(); return;
    }
    var i = trova(k);
    if (i >= 0) scelti.splice(i, 1); else scelti.push({ k: k, n: f.dataset.n, p: p.s });
    ridisegnaProvincia();
  }
  function ridisegnaProvincia() {
    var tutta = trova('P|' + provincia.s) >= 0;
    [].forEach.call(gLab.querySelectorAll('[data-k]'), function (t) { gLab.removeChild(t); });
    [].forEach.call(gCur.childNodes, function (f) {
      var sel = tutta || trova(f.dataset.k) >= 0;
      f.setAttribute('fill', sel ? '#4f6080' : '#f7f8fb'); f.setAttribute('stroke', sel ? '#fff' : '#8fa0bf');
      if (sel && !tutta) { var t = etichetta(f._c.x, f._c.y, f._c.n, 11); t.setAttribute('data-px', 11); t.dataset.k = f.dataset.k; }
    });
    scalaEtichette(); aggiornaTutti(); aggiornaLista();
  }
  function aggiornaTutti() {
    if (livello !== 'provincia') { elTutti.hidden = true; return; }
    var tutta = trova('P|' + provincia.s) >= 0;
    elTutti.hidden = false;
    elTutti.textContent = tutta ? 'Togli tutta la provincia di ' + provincia.n : 'Scegli tutta la provincia di ' + provincia.n;
  }
  function tuttaProvincia() {
    var s = provincia.s, iT = trova('P|' + s);
    scelti = scelti.filter(function (x) { return x.p !== s; });
    if (iT < 0) scelti.push({ k: 'P|' + s, n: 'Provincia di ' + provincia.n, p: s, tutta: true });
    ridisegnaProvincia();
  }
  function togli(i) {
    scelti.splice(i, 1);
    if (livello === 'provincia') ridisegnaProvincia(); else { aggiornaLista(); if (livello === 'italia') mostraItalia(); else mostraRegione(regione); }
  }
  function aggiornaLista() {
    if (!elLista) return;
    elLista.innerHTML = '';
    scelti.forEach(function (s, i) {
      var li = el('li'), sp = el('span'); sp.textContent = s.tutta ? s.n + ' (' + s.p + ') – tutti i comuni' : s.n + ' (' + s.p + ')';
      var b = el('button', null, '&times;'); b.type = 'button'; b.setAttribute('aria-label', 'Togli ' + sp.textContent); b.onclick = function () { togli(i); };
      li.appendChild(sp); li.appendChild(b); elLista.appendChild(li);
    });
    extra.forEach(function (t, i) {
      var li = el('li', 'mc-ex'), sp = el('span'); sp.textContent = t;
      var b = el('button', null, '&times;'); b.type = 'button'; b.setAttribute('aria-label', 'Togli ' + t); b.onclick = function () { extra.splice(i, 1); aggiornaLista(); };
      li.appendChild(sp); li.appendChild(b); elLista.appendChild(li);
    });
    elVuota.hidden = scelti.length + extra.length > 0;
    var n = testo().length, voci = scelti.length + extra.length;
    elSpazio.className = 'mc-spazio';
    elSpazio.nextSibling.hidden = true;
    elSpazio.textContent = !voci ? '' : n > LIMITE
      ? voci + ' voci scelte: non entrano nel riquadro del contratto, quindi saranno elencate nell\'Allegato A "Comuni di interesse", parte integrante del contratto, che firmerai insieme al contratto.'
      : voci + (voci === 1 ? ' voce scelta' : ' voci scelte') + ': saranno scritte direttamente nel contratto.';
  }
  function importa() {
    var t = testo();
    campo.value = t; campo.dispatchEvent(new Event('input', { bubbles: true })); campo.dispatchEvent(new Event('change', { bubbles: true }));
    chiudi(); campo.focus();
  }

  /* ---------- zoom, trascinamento, suggerimenti ---------- */
  var trascinato = false;
  function zoom(f, cx, cy) {
    var nw = vb[2] * f, nh = vb[3] * f;
    if (nw > vbBase[2] * 1.2) { nw = vbBase[2] * 1.2; nh = vbBase[3] * 1.2; }
    if (nw < vbBase[2] / 40) return;
    if (cx == null) { cx = vb[0] + vb[2] / 2; cy = vb[1] + vb[3] / 2; }
    vb = [cx - (cx - vb[0]) * nw / vb[2], cy - (cy - vb[1]) * nh / vb[3], nw, nh]; applica();
  }
  function punto(e) {
    var r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height);
    var ox = (r.width * k - vb[2]) / 2, oy = (r.height * k - vb[3]) / 2;
    return [vb[0] - ox + (e.clientX - r.left) * k, vb[1] - oy + (e.clientY - r.top) * k, k];
  }
  function interazioni() {
    var punti = {}, inizio = null, dist0 = 0, vb0 = null;
    svg.addEventListener('wheel', function (e) { e.preventDefault(); var p = punto(e); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, p[0], p[1]); }, { passive: false });
    svg.addEventListener('pointerdown', function (e) {
      punti[e.pointerId] = [e.clientX, e.clientY]; trascinato = false;
      var ids = Object.keys(punti);
      if (ids.length === 1) { inizio = [e.clientX, e.clientY]; vb0 = vb.slice(); }
      if (ids.length === 2) { var a = punti[ids[0]], b = punti[ids[1]]; dist0 = Math.hypot(a[0] - b[0], a[1] - b[1]); vb0 = vb.slice(); }
    });
    svg.addEventListener('pointermove', function (e) {
      if (!punti[e.pointerId]) { var t = e.target.dataset && e.target.dataset.tip; if (t && e.pointerType === 'mouse') { tip.textContent = t; tip.style.display = 'block'; tip.style.left = (e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 12) + 'px'; } else tip.style.display = 'none'; return; }
      punti[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(punti), r = svg.getBoundingClientRect(), k = Math.max(vb0[2] / r.width, vb0[3] / r.height);
      if (ids.length === 1 && inizio) {
        var dx = e.clientX - inizio[0], dy = e.clientY - inizio[1];
        if (Math.abs(dx) + Math.abs(dy) > 6) { trascinato = true; tip.style.display = 'none'; }
        if (trascinato) { vb = [vb0[0] - dx * k, vb0[1] - dy * k, vb0[2], vb0[3]]; applica(); }
      } else if (ids.length === 2 && dist0) {
        var a = punti[ids[0]], b = punti[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); trascinato = true;
        var f = dist0 / d, cx = vb0[0] + vb0[2] / 2, cy = vb0[1] + vb0[3] / 2, nw = vb0[2] * f;
        if (nw > vbBase[2] * 1.2 || nw < vbBase[2] / 40) return;
        vb = [cx - nw / 2, cy - vb0[3] * f / 2, nw, vb0[3] * f]; applica();
      }
    });
    var fine = function (e) { delete punti[e.pointerId]; if (!Object.keys(punti).length) { inizio = null; dist0 = 0; setTimeout(function () { trascinato = false; }, 0); } };
    svg.addEventListener('pointerup', fine); svg.addEventListener('pointercancel', fine);
    svg.addEventListener('pointerleave', function (e) { tip.style.display = 'none'; if (e.pointerType === 'mouse') fine(e); });
    window.addEventListener('resize', function () { if (ov && !ov.hidden) scalaEtichette(); });
  }
})();
