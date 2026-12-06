// ===== v5: medidas para producción =====
// Convierte centímetros reales de la camisa a la escala del modelo 3D.
// Calibración (medida sobre el modelo con raycasts): el modelo equivale a una talla M
// con ~55 cm de pecho (axila a axila) y ~77 cm de largo; 1 cm ≈ 0.0243 unidades.
export function iniciarMedidas(C) {
  const {THREE, layout, updateLogos, view, renderer, scene, camera, controls, getTex, getLogo, setOnLogo} = C;
  const $ = id => document.getElementById(id);
  const K_M = 0.0243, PECHO_M = 55;
  const HOMBRO_Y = 0.87;          // costura del hombro junto al cuello (frente)
  const CUELLO_Y = 0.888;         // costura del cuello al centro de la espalda

  let TALLAS = [], NOTA = '';
  const m = {talla: 'M', contacto: '', cantidad: '',
             pecho: {ancho: 9.5, bajada: 15.5, centro: 9},
             espalda: {ancho: 26, bajada: 10, lado: 0}};
  const RANGOS = {
    'pecho.ancho': [5, 14, .5], 'pecho.bajada': [10, 28, .5], 'pecho.centro': [5, 15, .5],
    'espalda.ancho': [12, 34, .5], 'espalda.bajada': [4, 25, .5], 'espalda.lado': [-10, 10, .5],
  };
  const aspecto = t => t.image.width / t.image.height;
  const redondo = t => Math.abs(aspecto(t) - 1) < 0.08;
  const talla = () => TALLAS.find(t => t.talla === m.talla) || TALLAS[1];
  const k = () => K_M * PECHO_M / talla().pecho;
  const r1 = v => Math.round(v * 10) / 10;
  const get = p => p.split('.').reduce((o, c) => o[c], m);
  const set = (p, v) => { const [a, b] = p.split('.'); m[a][b] = v; };
  const anchoRecomendado = t => r1(Math.min(11.5, Math.max(6.5, 9.5 * Math.sqrt(aspecto(t) / 1.19))) * 2) / 2;

  function aplicar() {
    const s = k(), tf = getTex().front, tb = getTex().back;
    layout.front.width = m.pecho.ancho * s;
    layout.front.x = m.pecho.centro * s;
    layout.front.y = HOMBRO_Y - m.pecho.bajada * s;
    const altoEsp = m.espalda.ancho / aspecto(tb);
    layout.back.width = m.espalda.ancho * s;
    layout.back.x = -m.espalda.lado * s;                 // + = a la derecha viendo la espalda
    layout.back.y = CUELLO_Y - (m.espalda.bajada + altoEsp / 2) * s;
    updateLogos();
    pintar();
  }

  // ---------- controles ----------
  function control(path, etiqueta, ayuda) {
    const [mn, mx, st] = RANGOS[path];
    const id = path.replace('.', '_');
    return `<div class="ctl"><label for="${id}_n"><span class="lbl" id="${id}_l">${etiqueta}</span>
      <span class="num"><input id="${id}_n" type="number" inputmode="decimal" min="${mn}" max="${mx}" step="${st}"> cm</span></label>
      <input id="${id}_r" type="range" min="${mn}" max="${mx}" step="${st}" aria-labelledby="${id}_l">
      <small>${ayuda}</small></div>`;
  }
  function enlazar(path) {
    const id = path.replace('.', '_'), n = $(id + '_n'), r = $(id + '_r');
    const [mn, mx] = RANGOS[path];
    const poner = v => { v = Math.min(mx, Math.max(mn, +v)); if (Number.isNaN(v)) return; set(path, v); n.value = v; r.value = v; aplicar(); };
    r.oninput = () => poner(r.value);
    n.onchange = () => poner(n.value);
    n.value = r.value = get(path);
  }
  function sincronizar() {
    for (const p of Object.keys(RANGOS)) { const id = p.replace('.', '_'); $(id + '_n').value = get(p); $(id + '_r').value = get(p); }
  }

  // ---------- dibujo ----------
  function camisaSVG(lado) {
    const t = talla(), q = 118 / t.pecho, cx = 110, top = 22;
    const hw = t.pecho * q / 2, sh = t.hombros * q / 2, alto = t.largo * q, axila = top + 22 * q;
    const fondo = top + alto;
    const tf = getTex().front, tb = getTex().back;
    const cuello = lado === 'front'
      ? `<path d="M${cx - 15},${top} Q${cx},${top + 16} ${cx + 15},${top}" fill="none" stroke="currentColor" stroke-width="1.4"/><line x1="${cx}" y1="${top + 8}" x2="${cx}" y2="${fondo}" stroke="currentColor" stroke-width=".8" stroke-dasharray="2 3"/>`
      : `<path d="M${cx - 15},${top} Q${cx},${top + 5} ${cx + 15},${top}" fill="none" stroke="currentColor" stroke-width="1.4"/>`;
    const silueta = `<path d="M${cx - 15},${top} L${cx - sh},${top + 8} L${cx - sh - 26},${axila + 70} L${cx - sh - 12},${axila + 76} L${cx - hw},${axila + 14} L${cx - hw},${fondo} L${cx + hw},${fondo} L${cx + hw},${axila + 14} L${cx + sh + 12},${axila + 76} L${cx + sh + 26},${axila + 70} L${cx + sh},${top + 8} L${cx + 15},${top}" fill="#fff" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`;
    let logo, cotas;
    if (lado === 'front') {
      const w = m.pecho.ancho * q, h = m.pecho.ancho / aspecto(tf) * q;
      const lx = cx + m.pecho.centro * q, ly = top + m.pecho.bajada * q;
      logo = `<image href="${getLogo().archivo}" x="${lx - w / 2}" y="${ly - h / 2}" width="${w}" height="${h}"/>`;
      cotas = `<line class="cota" x1="${lx + w / 2 + 8}" y1="${top}" x2="${lx + w / 2 + 8}" y2="${ly}"/><text x="${lx + w / 2 + 11}" y="${(top + ly) / 2 + 3}">A</text>
        <line class="cota" x1="${cx}" y1="${ly + h / 2 + 9}" x2="${lx}" y2="${ly + h / 2 + 9}"/><text x="${(cx + lx) / 2 - 3}" y="${ly + h / 2 + 20}">B</text>
        <line class="cota c2" x1="${lx - w / 2}" y1="${ly - h / 2 - 5}" x2="${lx + w / 2}" y2="${ly - h / 2 - 5}"/><text x="${lx - 3}" y="${ly - h / 2 - 8}">C</text>`;
    } else {
      const w = m.espalda.ancho * q, h = m.espalda.ancho / aspecto(tb) * q;
      const lx = cx + m.espalda.lado * q, ly0 = top + m.espalda.bajada * q;
      logo = `<image href="logo_evento.png" x="${lx - w / 2}" y="${ly0}" width="${w}" height="${h}"/>`;
      cotas = `<line class="cota" x1="${lx + w / 2 + 8}" y1="${top}" x2="${lx + w / 2 + 8}" y2="${ly0}"/><text x="${lx + w / 2 + 11}" y="${(top + ly0) / 2 + 3}">D</text>
        <line class="cota c2" x1="${lx - w / 2}" y1="${ly0 + h + 7}" x2="${lx + w / 2}" y2="${ly0 + h + 7}"/><text x="${lx - 3}" y="${ly0 + h + 18}">E</text>`;
    }
    return `<svg viewBox="0 0 220 ${fondo + 8}" role="img" aria-label="Dibujo de la camisa ${lado === 'front' ? 'de frente' : 'de espalda'} con las medidas">
      <defs><marker id="fl" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 z" fill="#ef6310"/></marker></defs>
      ${silueta}${cuello}${logo}${cotas}<text class="tit" x="${cx}" y="${fondo + 6}">${lado === 'front' ? 'FRENTE' : 'ESPALDA'}</text></svg>`;
  }

  // ---------- texto de resumen ----------
  function resumen() {
    const t = talla(), tf = getTex().front, tb = getTex().back, L = getLogo();
    const altoP = r1(m.pecho.ancho / aspecto(tf)), altoE = r1(m.espalda.ancho / aspecto(tb));
    const medP = redondo(tf) ? `diámetro ${m.pecho.ancho} cm (logo redondo)` : `ancho ${m.pecho.ancho} cm × alto ${altoP} cm`;
    const medE = redondo(tb) ? `diámetro ${m.espalda.ancho} cm (logo redondo)` : `ancho ${m.espalda.ancho} cm × alto ${altoE} cm`;
    const lado = m.espalda.lado === 0 ? 'centrado' : `${Math.abs(m.espalda.lado)} cm hacia la ${m.espalda.lado > 0 ? 'derecha' : 'izquierda'} (viendo la espalda)`;
    return [
      'MERCH OFICIAL · EXPO DEL PESCADO ZARANDEADO 2026',
      `Restaurante: ${L.nombre}`,
      m.contacto ? `Contacto: ${m.contacto}` : null,
      `Talla: ${t.talla} (pecho ${t.pecho} cm de axila a axila, largo ${t.largo} cm)` + (m.cantidad ? ` · Cantidad: ${m.cantidad}` : ''),
      '',
      `LOGO DEL PECHO (${L.nombre}), lado izquierdo de quien la usa:`,
      `· Tamaño: ${medP}`,
      `· A: del hombro (costura junto al cuello) al centro del logo: ${m.pecho.bajada} cm`,
      `· B: del centro de la camisa (botones) al centro del logo: ${m.pecho.centro} cm`,
      '',
      'LOGO DE LA ESPALDA (Expo del Pescado Zarandeado):',
      `· Tamaño: ${medE}`,
      `· D: de la costura del cuello a la orilla de arriba del logo: ${m.espalda.bajada} cm`,
      `· Posición: ${lado}`,
      '',
      'Vista de referencia. Las medidas finales se confirman con el proveedor.',
    ].filter(x => x !== null).join('\n');
  }

  function pintar() {
    const tf = getTex().front, tb = getTex().back, t = talla();
    $('pecho_ancho_l').textContent = redondo(tf) ? 'C · Diámetro del logo' : 'C · Ancho del logo';
    $('espalda_ancho_l').textContent = redondo(tb) ? 'E · Diámetro del logo' : 'E · Ancho del logo';
    $('altoPecho').textContent = redondo(tf)
      ? `Logo redondo: el diámetro es la medida de orilla a orilla pasando por el centro (${m.pecho.ancho} cm).`
      : `Alto que resulta: ${r1(m.pecho.ancho / aspecto(tf))} cm (se mantiene la proporción del logo).`;
    $('altoEspalda').textContent = redondo(tb)
      ? `Logo redondo: diámetro ${m.espalda.ancho} cm, de orilla a orilla pasando por el centro.`
      : `Alto que resulta: ${r1(m.espalda.ancho / aspecto(tb))} cm.`;
    $('dibujo').innerHTML = camisaSVG('front') + camisaSVG('back');
    $('tallaInfo').textContent = `Talla ${t.talla}: pecho ${t.pecho} cm de axila a axila (contorno ${t.pecho * 2} cm), largo ${t.largo} cm, hombro a hombro ${t.hombros} cm, manga ${t.manga} cm.`;
    document.querySelectorAll('#tablaTallas tbody tr').forEach(tr => tr.classList.toggle('sel', tr.dataset.t === m.talla));
    $('resumen').textContent = resumen();
  }

  // ---------- guardar y enviar ----------
  async function capturar(lado, cerca = false) {
    view(lado, cerca); controls.update(); renderer.render(scene, camera);
    const src = renderer.domElement, lado2 = Math.min(src.width, src.height) * (cerca ? 0.9 : 0.98);
    const c = document.createElement('canvas'); c.width = c.height = Math.round(lado2);
    c.getContext('2d').drawImage(src, (src.width - lado2) / 2, (src.height - lado2) / 2, lado2, lado2, 0, 0, lado2, lado2);
    return c;
  }
  async function ficha() {
    const vistas = [
      ['FRENTE', await capturar('front')], ['ESPALDA', await capturar('back')],
      ['PECHO DE CERCA', await capturar('front', true)], ['ESPALDA DE CERCA', await capturar('back', true)],
    ];
    view('front');
    const W = 1800, H = 1160, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#f8f3e9'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#45240e'; g.font = 'bold 32px system-ui'; g.fillText('Mi camisa · Merch oficial Expo del Pescado Zarandeado 2026', 40, 64);
    const T = 520;
    vistas.forEach(([nombre, img], i) => {
      const x = 40 + (i % 2) * (T + 24), y = 100 + Math.floor(i / 2) * (T + 40);
      g.drawImage(img, x, y, T, T);
      g.strokeStyle = '#ddd3c3'; g.lineWidth = 2; g.strokeRect(x, y, T, T);
      g.fillStyle = '#056575'; g.font = 'bold 18px system-ui'; g.fillText(nombre, x, y + T + 26);
    });
    g.fillStyle = '#45240e'; g.font = '20px system-ui';
    let y = 120; for (const linea of resumen().split('\n').slice(1)) {
      g.font = /^(LOGO|Restaurante|Talla)/.test(linea) ? 'bold 20px system-ui' : '20px system-ui';
      for (const parte of partir(g, linea, 640)) { g.fillText(parte, 1130, y); y += 29; }
    }
    return c;
  }
  function partir(g, txt, max) { const out = []; let l = ''; for (const w of txt.split(' ')) { if (g.measureText(l + w).width > max && l) { out.push(l.trim()); l = ''; } l += w + ' '; } out.push(l.trim()); return out; }
  const nombreArchivo = () => `camisa_${getLogo().id}_talla_${m.talla}`;
  function descargar(blob, nombre) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); }

  $('guardar').onclick = async () => {
    $('estadoEnvio').textContent = 'Preparando la imagen…';
    const c = await ficha();
    const png = await new Promise(r => c.toBlob(r, 'image/png'));
    descargar(png, nombreArchivo() + '.png');
    $('estadoEnvio').textContent = 'Listo: se guardó la imagen de tu camisa con sus medidas.';
  };
  $('restablecer').onclick = () => { m.pecho = {ancho: anchoRecomendado(getTex().front), bajada: 15.5, centro: 9}; m.espalda = {ancho: 26, bajada: 10, lado: 0}; sincronizar(); aplicar(); };

  // ---------- arranque ----------
  return (async () => {
    const datos = await (await fetch('tallas.json')).json(); TALLAS = datos.tallas; NOTA = datos.nota;
    $('medidas').innerHTML = `
      <label class="ctl">Talla
        <select id="talla">${TALLAS.map(t => `<option value="${t.talla}">${t.talla}</option>`).join('')}</select></label>
      <p class="info" id="tallaInfo"></p>
      <details class="tabla"><summary>Ver tabla de tallas (cm)</summary>
        <table id="tablaTallas"><thead><tr><th>Talla</th><th>Pecho<br><small>axila a axila</small></th><th>Largo</th><th>Hombros</th><th>Manga</th></tr></thead>
        <tbody>${TALLAS.map(t => `<tr data-t="${t.talla}"><td>${t.talla}</td><td>${t.pecho}</td><td>${t.largo}</td><td>${t.hombros}</td><td>${t.manga}</td></tr>`).join('')}</tbody></table>
        <small>${NOTA}</small></details>
      <div class="dibujo" id="dibujo"></div>
      <fieldset><legend>Logo del pecho</legend>
        ${control('pecho.ancho', 'C · Ancho del logo', 'Recomendado: 8 a 10 cm. Para bordado, no menos de 7.5 cm para que se lean las letras.')}
        <p class="info" id="altoPecho"></p>
        ${control('pecho.bajada', 'A · Altura: del hombro al centro del logo', 'Se mide desde la costura del hombro, junto al cuello, bajando hasta el centro del logo. Más = más abajo.')}
        ${control('pecho.centro', 'B · Del centro (botones) al centro del logo', 'Se mide en horizontal desde la línea de botones. Más = más hacia el costado.')}
      </fieldset>
      <fieldset><legend>Logo de la espalda</legend>
        ${control('espalda.ancho', 'E · Ancho del logo', 'Recomendado: 24 a 30 cm según la talla.')}
        <p class="info" id="altoEspalda"></p>
        ${control('espalda.bajada', 'D · Altura: del cuello a la orilla de arriba', 'Se mide desde la costura del cuello, en el centro de la espalda, hasta la orilla de arriba del logo.')}
        ${control('espalda.lado', 'Izquierda / derecha', '0 = centrado. Positivo = a la derecha viendo la espalda; negativo = a la izquierda.')}
      </fieldset>
      <button id="restablecerTmp" hidden></button>`;
    $('talla').value = m.talla;
    $('talla').onchange = () => { m.talla = $('talla').value; aplicar(); };
    Object.keys(RANGOS).forEach(enlazar);
    m.pecho.ancho = anchoRecomendado(getTex().front); sincronizar();
    setOnLogo(t => { m.pecho.ancho = anchoRecomendado(t); sincronizar(); aplicar(); });
    aplicar();
  })();
}
