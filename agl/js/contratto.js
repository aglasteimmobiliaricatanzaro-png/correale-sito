/* Compilazione del Contratto di consulenza AGL: scrive i dati e le firme sull'immagine del contratto
   e produce un PDF (pagina 1 = contratto, pagina 2 = certificato di firma). Funziona nel browser e in Node. */
(function (root) {
  var PH = 595.276, PW = 841.89;

  function clean(font, s) {
    s = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');
    var set = font.getCharacterSet(), out = '';
    for (var ch of s) { out += set.indexOf(ch.codePointAt(0)) >= 0 ? ch : '?'; }
    return out;
  }
  function fit(font, text, size, maxW) {
    while (size > 4.5 && font.widthOfTextAtSize(text, size) > maxW) size -= 0.25;
    return size;
  }
  function wrap(font, text, size, maxW) {
    var words = text.split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (font.widthOfTextAtSize(t, size) <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  async function sha256Hex(bytes) {
    var subtle = (root.crypto && root.crypto.subtle) || require('crypto').webcrypto.subtle;
    var h = new Uint8Array(await subtle.digest('SHA-256', bytes));
    return Array.prototype.map.call(h, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  /* opts: {PDFLib, bg (bytes jpg), sig (bytes png cliente), sigConsulente (bytes png), stamp (bytes png),
            data, audit:{ts, ip, ua, metodo, ...}} */
  async function build(opts) {
    var L = opts.PDFLib, d = opts.data, au = opts.audit || {};
    var pdf = await L.PDFDocument.create();
    pdf.setTitle('Contratto di consulenza commerciale AGL - ' + (d.nome || ''));
    pdf.setProducer('correale.eu'); pdf.setCreator('Correale Consulting');
    var page = pdf.addPage([PW, PH]);
    var F = await pdf.embedFont(L.StandardFonts.Helvetica), FB = await pdf.embedFont(L.StandardFonts.HelveticaBold);
    var bg = await pdf.embedJpg(opts.bg);
    page.drawImage(bg, { x: 0, y: 0, width: PW, height: PH });
    var ink = L.rgb(0.05, 0.10, 0.35);

    function txt(s, x, y, maxW, size, font) {
      font = font || F; s = clean(font, s); if (!s) return;
      size = fit(font, s, size || 8, maxW);
      page.drawText(s, { x: x, y: y, size: size, font: font, color: ink });
    }
    function cross(x0, y0, x1, y1) {
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.min(x1 - x0, y1 - y0) / 2 - 0.4;
      page.drawLine({ start: { x: cx - r, y: cy - r }, end: { x: cx + r, y: cy + r }, thickness: 1, color: ink });
      page.drawLine({ start: { x: cx - r, y: cy + r }, end: { x: cx + r, y: cy - r }, thickness: 1, color: ink });
    }
    async function img(bytes, x, y, w, h, bottom) {
      var im = await pdf.embedPng(bytes), s = Math.min(w / im.width, h / im.height);
      var iw = im.width * s, ih = im.height * s;
      page.drawImage(im, { x: x + (w - iw) / 2, y: bottom ? y : y + (h - ih) / 2, width: iw, height: ih });
    }

    /* Consulente: riquadro timbro */
    txt('Correale Consulting', 22, 501, 92, 7.5, FB);
    txt('P.IVA 04085810796', 22, 493, 92, 6.5);
    txt('88100 Catanzaro (CZ)', 22, 486, 92, 6.5);
    if (opts.stamp) await img(opts.stamp, 118, 469, 90, 42);

    /* dati del Cliente */
    txt(d.nome, 75, 429.6, 134, 8);
    txt(d.natoA, 52, 418.6, 98, 8); txt(d.natoIl, 165, 418.6, 45, 8);
    txt(d.residenteIn, 58, 405.6, 110, 8); txt(d.prov, 190, 406, 20, 8);
    txt(d.via, 30, 393.6, 140, 8); txt(d.civico, 190, 394, 20, 8);
    txt(d.cf, 46, 380.6, 162, 8); txt(d.cell, 33, 368.4, 176, 8); txt(d.email, 36, 355.4, 172, 8);

    var T = d.tipologia || [];
    if (T.indexOf('residenziale') >= 0) cross(17, 293, 23, 299);
    if (T.indexOf('industriale') >= 0) cross(65, 293, 71, 299);
    if (T.indexOf('commerciale') >= 0) cross(108, 293, 114, 299);
    if (T.indexOf('terreno') >= 0) cross(158, 293, 164, 299);
    txt(d.note, 33, 285.4, 178, 7.5);

    /* geolocalizzazione: se non entra in 3 righe va nell'Allegato A (parte integrante del contratto) */
    var geoFont = F, geoSize = 6.5, geoText = clean(geoFont, d.geo || ''), lines = wrap(geoFont, geoText, geoSize, 190);
    if (lines.length > 3) { geoSize = 6; lines = wrap(geoFont, geoText, geoSize, 190); }
    var allegato = lines.length > 3;
    if (allegato) {
      // ogni riga appena sopra la propria riga puntinata del modulo (righe ogni 6,25 pt)
      page.drawText('Vedi Allegato A "Comuni di interesse",', { x: 21, y: 264.4, size: 6.5, font: FB, color: ink });
      page.drawText('parte integrante e sostanziale del presente contratto.', { x: 21, y: 258.15, size: 6.5, font: FB, color: ink });
    } else {
      lines.forEach(function (l, i) { page.drawText(l, { x: 21, y: 264.4 - i * 6.25, size: geoSize, font: geoFont, color: ink }); });
    }

    txt(d.budget, 80, 229.4, 116, 8); txt(d.liquidita, 48, 220.6, 148, 8);
    if (d.mutuo === 'si') cross(172, 195, 180, 203);
    if (d.mutuo === 'no') cross(186, 194, 195, 203);
    txt(d.importo, 44, 167.3, 50, 6.4, FB);
    txt((d.luogo || '') + (d.data ? ', ' + d.data : ''), 55, 138.6, 154, 8);

    /* consensi privacy (presto / non presto) */
    var C = d.consensi || {};
    function consenso(v, yTop) {  // yTop = y dall'alto del centro del riquadro
      var y = PH - yTop, cx = v === 'si' ? 687.6 : 758.7;
      if (v === 'si' || v === 'no') cross(cx - 3.2, y - 3.2, cx + 3.2, y + 3.2);
    }
    consenso(C.marketing, 374.2); consenso(C.partner, 411.6); consenso(C.terzi, 450.1);

    /* firme */
    if (opts.sig) {
      await img(opts.sig, 42, 92.8, 58, 26, true);      // accettazione contratto
      await img(opts.sig, 42, 38.8, 58, 27, true);       // clausole 1341-1342
      await img(opts.sig, 655, 91.8, 95, 26, true);      // consenso privacy
    }
    if (opts.sigConsulente) await img(opts.sigConsulente, 166, 92.8, 44, 26, true);

    /* Allegato A: elenco dei comuni di interesse (una o piu' pagine A4), firmato come il contratto */
    var pagineAllegato = 0, vociAllegato = 0;
    if (allegato) {
      var voci = String(d.geo || '').split(/[;\n]+|,(?![^(]*\))/).map(function (s) { return clean(F, s.trim()); }).filter(Boolean);
      vociAllegato = voci.length;
      var AW = 595.28, AH = 841.89, blu = L.rgb(0.12, 0.2, 0.45), grigio = L.rgb(0.25, 0.25, 0.25);
      var colonne = 3, colW = (AW - 100) / colonne, riga = 13, i = 0, ap, ay;
      var nuovaPagina = function () {
        ap = pdf.addPage([AW, AH]); pagineAllegato++; page = ap; ay = 790;
        ap.drawText('Allegato A - Comuni di interesse', { x: 50, y: ay, size: 16, font: FB, color: blu }); ay -= 18;
        ap.drawText(clean(F, 'Contratto di consulenza commerciale AGL Aste Immobiliari - Correale Consulting' + (pagineAllegato > 1 ? ' (segue, pagina ' + pagineAllegato + ')' : '')), { x: 50, y: ay, size: 9.5, font: F, color: grigio }); ay -= 22;
        if (pagineAllegato === 1) {
          var intro = 'Il presente allegato costituisce parte integrante e sostanziale del contratto di consulenza commerciale sottoscritto il ' + (d.data || '') + ' tra Correale Consulting (P.IVA 04085810796) e il Cliente ' + (d.nome || '') + (d.cf ? ' (C.F. ' + d.cf + ')' : '') + '. Contiene l\'elenco completo dei comuni indicati dal Cliente alla voce "Geolocalizzazione desiderata" del contratto (' + voci.length + ' voci).';
          wrap(F, clean(F, intro), 9.5, AW - 100).forEach(function (l) { ap.drawText(l, { x: 50, y: ay, size: 9.5, font: F, color: L.rgb(0.1, 0.1, 0.1) }); ay -= 13; });
          ay -= 10;
        }
        ap.drawLine({ start: { x: 50, y: ay + 6 }, end: { x: AW - 50, y: ay + 6 }, thickness: 0.6, color: L.rgb(0.75, 0.78, 0.85) }); ay -= 8;
      };
      nuovaPagina();
      var spazioFirme = 120;
      var sigla = async function () { // pagine intermedie: sigla del Cliente in fondo
        ap.drawText('Sigla del Cliente', { x: AW - 200, y: 40, size: 8, font: FB, color: grigio });
        if (opts.sig) await img(opts.sig, AW - 120, 30, 70, 24, true);
      };
      while (i < voci.length) {
        var restanti = voci.length - i;
        var conFirme = Math.floor((ay - 60 - spazioFirme) / riga), piena = Math.floor((ay - 70) / riga);
        var ultima = conFirme > 0 && restanti <= conFirme * colonne;
        var perCol = ultima ? Math.ceil(restanti / colonne) : piena;
        if (perCol < 1) { await sigla(); nuovaPagina(); continue; }
        for (var c = 0; c < colonne && i < voci.length; c++) {
          for (var r = 0; r < perCol && i < voci.length; r++, i++) {
            var s = (i + 1) + '. ' + voci[i], sz = fit(F, s, 8.5, colW - 8);
            ap.drawText(s, { x: 50 + c * colW, y: ay - r * riga, size: sz, font: F, color: ink });
          }
        }
        ay -= perCol * riga + 10;
        if (i < voci.length) { await sigla(); nuovaPagina(); }
      }
      /* firme in fondo all'ultima pagina dell'allegato (se non c'e' spazio, su una pagina in piu') */
      if (ay < spazioFirme + 60) { await sigla(); nuovaPagina(); }
      var fy = Math.min(ay - 20, 200);
      ap.drawText(clean(F, (d.luogo || 'Catanzaro') + ', ' + (d.data || '')), { x: 50, y: fy, size: 9.5, font: F, color: L.rgb(0.1, 0.1, 0.1) });
      ap.drawText('Il Cliente', { x: 50, y: fy - 28, size: 9, font: FB, color: grigio });
      ap.drawText('Il Consulente - Correale Consulting', { x: 330, y: fy - 28, size: 9, font: FB, color: grigio });
      ap.drawLine({ start: { x: 50, y: fy - 78 }, end: { x: 250, y: fy - 78 }, thickness: 0.6, color: grigio });
      ap.drawLine({ start: { x: 330, y: fy - 78 }, end: { x: 545, y: fy - 78 }, thickness: 0.6, color: grigio });
      if (opts.sig) await img(opts.sig, 60, fy - 76, 170, 42, true);
      if (opts.sigConsulente) await img(opts.sigConsulente, 380, fy - 76, 110, 42, true);
      if (opts.stamp) await img(opts.stamp, 455, fy - 80, 90, 42);
    }

    /* pagina finale: certificato di firma */
    var p2 = pdf.addPage([595.28, 841.89]);
    var y = 790, x = 50;
    function t2(s, size, font, color) { p2.drawText(clean(font || F, s), { x: x, y: y, size: size || 10, font: font || F, color: color || L.rgb(0.1, 0.1, 0.1) }); y -= (size || 10) + 7; }
    t2('Certificato di firma elettronica', 18, FB, L.rgb(0.12, 0.2, 0.45)); y -= 4;
    t2('Contratto di consulenza commerciale AGL Aste Immobiliari - Correale Consulting', 10.5, FB); y -= 6;
    var rows = [
      ['Firmatario (Cliente)', d.nome], ['Codice fiscale', d.cf], ['Email', d.email], ['Cellulare', d.cell],
      ['Data e ora della firma', au.ts || ''], ['Indirizzo IP', au.ip || 'non disponibile'],
      ['Metodo di firma', au.metodo || ''], ['Dispositivo / browser', au.ua || ''],
      ['Corrispettivo', (d.importo ? 'Euro ' + d.importo + ' + IVA' : '')],
      ['Consenso marketing', C.marketing === 'si' ? 'presto il consenso' : 'non presto il consenso'],
      ['Cessione dati ai Partner', C.partner === 'si' ? 'presto il consenso' : 'non presto il consenso'],
      ['Marketing di terzi', C.terzi === 'si' ? 'presto il consenso' : 'non presto il consenso'],
      ['Clausole artt. 1341-1342 c.c.', d.clausole ? 'approvate espressamente (3.2, 6.1, 10.3)' : 'non approvate']
    ];
    if (allegato) rows.push(['Allegati firmati', 'Allegato A - Comuni di interesse (' + vociAllegato + ' voci, ' + pagineAllegato + (pagineAllegato === 1 ? ' pagina' : ' pagine') + '), parte integrante del contratto']);
    rows.forEach(function (r) {
      p2.drawText(clean(FB, r[0]), { x: x, y: y, size: 9, font: FB, color: L.rgb(0.2, 0.2, 0.2) });
      var v = clean(F, r[1]), lns = wrap(F, v, 9, 340);
      lns.forEach(function (l, i) { p2.drawText(l, { x: x + 170, y: y - i * 11, size: 9, font: F }); });
      y -= Math.max(1, lns.length) * 11 + 5;
    });
    y -= 8;
    t2('Impronta digitale dei dati firmati (SHA-256):', 9, FB);
    t2(au.hash || '', 8.5, F);
    y -= 10;
    var note = 'Il Cliente ha letto il contratto e l\'informativa privacy, ha inserito personalmente i propri dati e ha apposto la firma elettronica con le modalità indicate sopra, dichiarando di firmare il contratto. La firma è una firma elettronica semplice ai sensi del Regolamento (UE) 910/2014 (eIDAS). Una copia del documento firmato è conservata da Correale Consulting, P.IVA 04085810796, 88100 Catanzaro.';
    wrap(F, clean(F, note), 8.5, 495).forEach(function (l) { t2(l, 8.5, F, L.rgb(0.25, 0.25, 0.25)); });
    return pdf.save();
  }

  var api = { build: build, sha256Hex: sha256Hex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AGLContract = api;
})(typeof window !== 'undefined' ? window : globalThis);
