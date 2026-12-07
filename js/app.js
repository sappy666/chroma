'use strict';
/* ==========================================================
   CHROMA / Gradient Studio — lógica de la app
   ========================================================== */

const $ = (id) => document.getElementById(id);

/* ----------------------------------------------------------
   Configuración
   ---------------------------------------------------------- */

const PRESETS = [
  ['Dreamy',      ['#f5a5cc', '#b7b9ed', '#f9e49a', '#e8b4d8', '#a9d9be']],
  ['Aurora',      ['#76bfc5', '#d9efb2', '#91d6d1', '#4e9da6']],
  ['Holographic', ['#e6c3ec', '#ffe4a7', '#b9d8ff', '#f6a9c8']],
  ['Analog Film', ['#52665d', '#e3c88d', '#cf6968', '#f2d9bd', '#a5b487']],
  ['Soft Bloom',  ['#c1c9e7', '#f4c0d2', '#f8d6a3', '#9cb49b']],
  ['Sunset',      ['#e89cb5', '#ffcf75', '#a8b58b', '#b5a2d0']],
];

// Ajustes específicos de cada colección (por índice)
const PRESET_OVERRIDES = {
  2: { spark: 35, glow: 55 },
  3: { grain: 55, blur: 35 },
  5: { stretch: 75 },
};

// Deslizadores: [clave, etiqueta, valor por defecto, máximo, contenedor]
const SLIDERS = [
  ['blur',      'Difusión',          65, 100, 'controls'],
  ['warp',      'Distorsión',        24, 100, 'controls'],
  ['stretch',   'Barrido vertical',   0, 100, 'controls'],
  ['grain',     'Grano',             23, 100, 'controls'],
  ['size',      'Tamaño de grano',   15, 100, 'controls'],
  ['glow',      'Halo luminoso',     20, 100, 'controls'],
  ['sat',       'Saturación',       100, 180, 'controls'],
  ['light',     'Luminosidad',      100, 180, 'controls'],
  ['spark',     'Cantidad',           0, 100, 'sparkControls'],
  ['sparkSize', 'Tamaño',            50, 100, 'sparkControls'],
  ['sparkGlow', 'Intensidad',        75, 100, 'sparkControls'],
  ['sparkRays', 'Rayos de estrella',  0, 100, 'sparkControls'],
];

// Ajustes que no son deslizadores
const EXTRA_DEFAULTS = { sparkColor: 'iris', sparkSeed: 0 };

const TEXTURE_HINT = 'Usa una imagen de grano o papel. El control Grano ajusta su intensidad.';
const MAX_COLORS = 10;
const MAX_HISTORY = 40;
const PREVIEW_SIZE = 800;
const THEME_KEY = 'chroma-theme';

/* ----------------------------------------------------------
   Estado
   ---------------------------------------------------------- */

let settings = {};
let colors = [];
let pts = [];
let seed = 42;
let texture = null;
let textureName = '';
let pointsVisible = true;
let past = [];
let future = [];
let raf = 0;

const canvas = $('canvas');

/* ----------------------------------------------------------
   Utilidades
   ---------------------------------------------------------- */

// Generador pseudoaleatorio determinista (mulberry32)
function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function defaultSettings() {
  return { ...Object.fromEntries(SLIDERS.map(([k, , d]) => [k, d])), ...EXTRA_DEFAULTS };
}

function dimensions() {
  return ['width', 'height'].map((k) => Math.max(64, Math.min(4096, Math.round(+$(k).value || 1080))));
}

function randomizePositions() {
  const r = rng(seed);
  pts = colors.map(() => [0.08 + r() * 0.84, 0.08 + r() * 0.84]);
}

function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => render(canvas, false));
}

/* ----------------------------------------------------------
   Tema claro / oscuro
   ---------------------------------------------------------- */

function setTheme(theme, save = true) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  $('theme').textContent = dark ? '☀' : '☾';
  $('theme').title = $('theme').ariaLabel = dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro';
  document.querySelector('meta[name=theme-color]').content = dark ? '#111114' : '#f5f5f7';
  if (save) try { localStorage.setItem(THEME_KEY, theme); } catch {}
}

/* ----------------------------------------------------------
   Interfaz
   ---------------------------------------------------------- */

function buildSliders() {
  $('controls').innerHTML = '';
  $('sparkControls').innerHTML = '';
  for (const [key, name, , max, container] of SLIDERS) {
    const label = document.createElement('label');
    label.innerHTML = `${name}<span>${settings[key]}</span><input type="range" min="0" max="${max}" value="${settings[key]}">`;
    const value = label.querySelector('span');
    label.querySelector('input').oninput = (e) => {
      settings[key] = +e.target.value;
      value.textContent = settings[key];
      schedule();
    };
    $(container).append(label);
  }
  $('sparkColor').value = settings.sparkColor;
}

function buildPalette() {
  $('swatches').innerHTML = '';
  colors.forEach((c, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'sw';

    const input = document.createElement('input');
    input.type = 'color';
    input.value = c;
    input.oninput = () => { colors[i] = input.value; drawPoints(); schedule(); };
    wrap.append(input);

    if (colors.length > 2) {
      const remove = document.createElement('button');
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Quitar color');
      remove.onclick = () => { colors.splice(i, 1); pts.splice(i, 1); buildPalette(); schedule(); };
      wrap.append(remove);
    }
    $('swatches').append(wrap);
  });
  drawPoints();
}

function drawPoints() {
  const layer = $('points');
  layer.innerHTML = '';
  layer.style.display = pointsVisible ? 'block' : 'none';

  pts.forEach((xy, i) => {
    const dot = document.createElement('div');
    dot.className = 'point';
    dot.style.cssText = `left:${xy[0] * 100}%;top:${xy[1] * 100}%;background:${colors[i]}`;
    dot.onpointerdown = (e) => {
      dot.setPointerCapture(e.pointerId);
      dot.onpointermove = (e) => {
        const box = layer.getBoundingClientRect();
        pts[i] = [clamp01((e.clientX - box.left) / box.width), clamp01((e.clientY - box.top) / box.height)];
        dot.style.left = pts[i][0] * 100 + '%';
        dot.style.top = pts[i][1] * 100 + '%';
        schedule();
      };
      dot.onpointerup = dot.onpointercancel = () => (dot.onpointermove = null);
    };
    layer.append(dot);
  });
}

function textureUI() {
  $('textureStatus').textContent = texture ? textureName : TEXTURE_HINT;
  $('clearTexture').hidden = !texture;
}

function historyUI() {
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
}

function buildPresets() {
  PRESETS.forEach(([name, cols], i) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="sample" style="background:linear-gradient(120deg,${cols.join(',')})"></span>${name}`;
    b.onclick = () => applyPreset(i);
    $('presets').append(b);
  });
}

function applyPreset(i) {
  colors = [...PRESETS[i][1]];
  seed = 42 + i * 37;
  settings = { ...defaultSettings(), ...PRESET_OVERRIDES[i] };
  randomizePositions();
  buildSliders();
  buildPalette();
  schedule();
}

/* ----------------------------------------------------------
   Render
   ---------------------------------------------------------- */

function render(target, full) {
  const [W, H] = dimensions();
  const scale = full ? 1 : Math.min(1, PREVIEW_SIZE / Math.max(W, H));
  const w = Math.round(W * scale);
  const h = Math.round(H * scale);
  target.width = w;
  target.height = h;

  const ctx = target.getContext('2d');
  drawGradient(ctx, w, h);
  drawSparkles(ctx, w, h);
  drawTexture(ctx, w, h);

  $('dims').textContent = `· ${W} × ${H}`;
}

// Gradiente por distancia inversa + distorsión, halo y grano
function drawGradient(ctx, w, h) {
  const s = settings;
  const image = ctx.createImageData(w, h);
  const px = image.data;
  const cs = colors.map(hexToRgb);
  const r = rng(seed + 13);

  const warp = (s.warp / 100) * 0.28;
  const soft = 0.012 + (s.blur / 100) * 0.2;
  const stretch = 1 - s.stretch * 0.009;
  const sat = s.sat / 100;
  const light = s.light / 100;
  const mode = $('grainType').value;

  // Ruido de grano interpolado
  const grain = s.grain * 1.65;
  const gs = Math.max(0.7, (0.65 + s.size / 38) * Math.max(w, h) / 800);
  const nw = Math.ceil(w / gs) + 2;
  const nh = Math.ceil(h / gs) + 2;
  const noise = new Float32Array(nw * nh);
  for (let i = 0; i < noise.length; i++) noise[i] = (r() + r() + r() - 1.5) * 0.8;

  const lights = Array.from({ length: 8 }, () => [r(), r(), 0.03 + r() * 0.12]);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const xx = u + warp * Math.sin(v * 8 + Math.sin(u * 7) * 1.5);
      const yy = v + warp * Math.cos(u * 7 + v * 4);

      // Mezcla de colores
      let rr = 0, gg = 0, bb = 0, sum = 0;
      for (let i = 0; i < cs.length; i++) {
        const dx = xx - pts[i][0];
        const dy = (yy - pts[i][1]) * stretch;
        const weight = 1 / Math.pow(dx * dx + dy * dy + soft, 2.5);
        sum += weight;
        rr += cs[i][0] * weight;
        gg += cs[i][1] * weight;
        bb += cs[i][2] * weight;
      }
      rr /= sum; gg /= sum; bb /= sum;
      const lum = rr * 0.299 + gg * 0.587 + bb * 0.114;

      // Halo luminoso
      let glow = 0;
      if (s.glow) {
        for (let j = 0; j < 3; j++) {
          const dx = u - lights[j][0], dy = v - lights[j][1];
          glow += Math.exp(-(dx * dx + dy * dy) / 0.035) * s.glow * 0.7;
        }
      }

      // Grano
      const gx = x / gs, gy = y / gs;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      const fx = gx - ix, fy = gy - iy;
      const ni = iy * nw + ix;
      let n = ((noise[ni] * (1 - fx) + noise[ni + 1] * fx) * (1 - fy) +
               (noise[ni + nw] * (1 - fx) + noise[ni + nw + 1] * fx) * fy) * grain;
      if (mode === 'paper') n *= 0.65;
      const chrom = mode === 'color' ? (r() - 0.5) * grain * 0.55 : 0;
      if (texture) n = 0;

      const idx = (y * w + x) * 4;
      px[idx]     = (lum + (rr - lum) * sat) * light + glow + n + chrom;
      px[idx + 1] = (lum + (gg - lum) * sat) * light + glow + n;
      px[idx + 2] = (lum + (bb - lum) * sat) * light + glow + n - chrom;
      px[idx + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

// Destellos: puntos de luz con rayos opcionales
function drawSparkles(ctx, w, h) {
  const s = settings;
  if (!s.spark) return;

  const random = rng(seed + 99 + s.sparkSeed);
  const count = Math.round(s.spark * 0.8);
  const sizeK = Math.max(0.1, s.sparkSize / 50);
  const k = s.sparkGlow / 75;
  const coreA = Math.min(1, 0.9 * k);
  const midA = Math.min(1, 0.65 * k);
  const palette = colors.map(hexToRgb);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const y = random() * h;
    const rad = (0.002 + random() * 0.013) * Math.min(w, h) * sizeK;
    const pick = random(); // siempre se consume para que las posiciones no cambien con el modo de color

    let mid;
    if (s.sparkColor === 'white') mid = `rgba(255,255,255,${midA})`;
    else if (s.sparkColor === 'palette') mid = `rgba(${palette[Math.floor(pick * palette.length)]},${midA})`;
    else mid = `hsla(${pick * 360},90%,75%,${midA})`;
    const core = `rgba(255,255,255,${coreA})`;

    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, core);
    g.addColorStop(0.25, mid);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    if (s.sparkRays) {
      const len = rad * (1 + s.sparkRays * 0.08);
      const t = Math.max(0.6, rad * 0.12);
      for (const horizontal of [true, false]) {
        const ray = horizontal
          ? ctx.createLinearGradient(x - len, y, x + len, y)
          : ctx.createLinearGradient(x, y - len, x, y + len);
        ray.addColorStop(0, 'transparent');
        ray.addColorStop(0.5, core);
        ray.addColorStop(1, 'transparent');
        ctx.fillStyle = ray;
        if (horizontal) ctx.fillRect(x - len, y - t / 2, len * 2, t);
        else ctx.fillRect(x - t / 2, y - len, t, len * 2);
      }
    }
  }
  ctx.restore();
}

// Textura subida por el usuario, en modo luz suave
function drawTexture(ctx, w, h) {
  if (!texture || !settings.grain) return;
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = settings.grain / 100;
  const tw = Math.max(32, Math.round(w * (0.35 + settings.size / 50)));
  const th = Math.max(1, Math.round((tw * texture.height) / texture.width));
  const tile = document.createElement('canvas');
  tile.width = tw;
  tile.height = th;
  tile.getContext('2d').drawImage(texture, 0, 0, tw, th);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ----------------------------------------------------------
   Historial (deshacer / rehacer)
   ---------------------------------------------------------- */

function snapshot() {
  return {
    colors: [...colors],
    pts: pts.map((p) => [...p]),
    settings: { ...settings },
    seed, texture, textureName,
    mode: $('grainType').value,
    w: $('width').value,
    h: $('height').value,
    ratio: $('ratio').value,
  };
}

function checkpoint() {
  past.push(snapshot());
  if (past.length > MAX_HISTORY) past.shift();
  future = [];
  historyUI();
}

function restore(s) {
  ({ colors, pts, settings, seed, texture, textureName } = s);
  $('grainType').value = s.mode;
  $('width').value = s.w;
  $('height').value = s.h;
  $('ratio').value = s.ratio;
  textureUI();
  buildSliders();
  buildPalette();
  schedule();
  historyUI();
}

function undo() { if (past.length) { future.push(snapshot()); restore(past.pop()); } }
function redo() { if (future.length) { past.push(snapshot()); restore(future.pop()); } }

/* ----------------------------------------------------------
   Archivos: paleta desde imagen, textura, exportación
   ---------------------------------------------------------- */

// k-means simple (5 centros) sobre una miniatura de 80×80
async function extractPalette(file) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = c.height = 80;
  const cx = c.getContext('2d');
  cx.drawImage(bmp, 0, 0, 80, 80);
  bmp.close();

  const d = cx.getImageData(0, 0, 80, 80).data;
  const px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) throw Error('imagen vacía');

  const dist = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
  let centers = [px[0]];
  while (centers.length < 5) {
    let best = px[0], max = -1;
    for (const p of px) {
      const v = Math.min(...centers.map((c) => dist(p, c)));
      if (v > max) { max = v; best = p; }
    }
    centers.push(best);
  }
  for (let t = 0; t < 12; t++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      const ds = centers.map((c) => dist(p, c));
      const s = sums[ds.indexOf(Math.min(...ds))];
      p.forEach((v, i) => (s[i] += v));
      s[3]++;
    }
    centers = centers.map((c, i) => (sums[i][3] ? sums[i].slice(0, 3).map((v) => v / sums[i][3]) : c));
  }
  return [...new Set(centers.map(rgbToHex))];
}

async function loadTexture(file) {
  const b = await createImageBitmap(file);
  const c = document.createElement('canvas');
  const scale = Math.min(1, 1024 / Math.max(b.width, b.height));
  c.width = Math.max(1, Math.round(b.width * scale));
  c.height = Math.max(1, Math.round(b.height * scale));
  const cx = c.getContext('2d');
  cx.filter = 'grayscale(1)';
  cx.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c;
}

function exportImage() {
  const btn = $('export');
  const done = () => { btn.disabled = false; btn.textContent = 'Exportar ↓'; };
  btn.disabled = true;
  btn.textContent = 'Generando…';

  setTimeout(() => {
    try {
      const c = document.createElement('canvas');
      render(c, true);
      const jpg = $('format').value === 'JPG';
      c.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'chroma-' + dimensions().join('x') + (jpg ? '.jpg' : '.png');
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
        }
        done();
      }, jpg ? 'image/jpeg' : 'image/png', 0.95);
    } catch {
      done();
      alert('No se pudo exportar. Prueba una resolución menor.');
    }
  }, 30);
}

/* ----------------------------------------------------------
   Eventos
   ---------------------------------------------------------- */

function bindEvents() {
  $('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  $('undo').onclick = undo;
  $('redo').onclick = redo;
  $('export').onclick = exportImage;

  $('random').onclick = () => {
    applyPreset(Math.floor(Math.random() * PRESETS.length));
    seed = Math.floor(Math.random() * 999999);
    randomizePositions();
    settings.warp = Math.floor(Math.random() * 65);
    settings.grain = Math.floor(Math.random() * 6); // grano siempre muy suave (0–5)
    buildSliders();
    buildPalette();
    schedule();
  };

  $('add').onclick = () => {
    if (colors.length >= MAX_COLORS) return;
    colors.push('#' + Math.floor(Math.random() * 16777216).toString(16).padStart(6, '0'));
    pts.push([Math.random(), Math.random()]);
    buildPalette();
    schedule();
  };

  $('shuffle').onclick = () => { seed++; randomizePositions(); buildPalette(); schedule(); };
  $('reset').onclick = () => applyPreset(0);

  $('toggle').onclick = () => {
    pointsVisible = !pointsVisible;
    drawPoints();
    $('toggle').textContent = pointsVisible ? 'Ocultar puntos' : 'Mostrar puntos';
  };

  // Destellos
  $('sparkColor').onchange = (e) => { settings.sparkColor = e.target.value; schedule(); };
  $('sparkShuffle').onclick = () => {
    settings.sparkSeed++;
    if (!settings.spark) { settings.spark = 35; buildSliders(); }
    schedule();
  };

  // Tamaño de exportación
  $('ratio').onchange = (e) => {
    const [w, h] = e.target.value.split(',');
    $('width').value = w;
    $('height').value = h;
    schedule();
  };
  $('width').onchange = $('height').onchange = schedule;
  $('grainType').onchange = schedule;

  // Paleta desde imagen
  $('file').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const extracted = await extractPalette(f);
      checkpoint();
      colors = extracted;
      if (colors.length < 2) colors.push('#ffffff');
      randomizePositions();
      buildPalette();
      schedule();
      $('status').textContent = 'Paleta extraída · ' + f.name;
    } catch {
      $('status').textContent = 'No se pudo leer la imagen.';
    }
    e.target.value = '';
  };

  // Textura personalizada
  $('textureFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const tex = await loadTexture(f);
      checkpoint();
      texture = tex;
      textureName = f.name;
      if (!settings.grain) settings.grain = 45;
      buildSliders();
      textureUI();
      schedule();
    } catch {
      $('textureStatus').textContent = 'No se pudo abrir la textura.';
    }
    e.target.value = '';
  };

  $('clearTexture').onclick = () => {
    checkpoint();
    texture = null;
    textureName = '';
    textureUI();
    schedule();
  };

  // Guardar estado en el historial antes de cada cambio
  for (const id of ['random', 'shuffle', 'reset', 'add', 'presets', 'swatches', 'sparkShuffle']) {
    $(id).addEventListener('click', (e) => { if (e.target.closest('button')) checkpoint(); }, true);
  }
  for (const id of ['controls', 'sparkControls', 'sparkColor', 'points', 'swatches', 'ratio', 'width', 'height', 'grainType']) {
    $(id).addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) checkpoint(); }, true);
  }

  // Atajos: Ctrl/Cmd+Z y Ctrl/Cmd+Shift+Z
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !['INPUT', 'SELECT'].includes(e.target.tagName)) {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    }
  });
}

/* ----------------------------------------------------------
   Inicio
   ---------------------------------------------------------- */

setTheme(document.documentElement.dataset.theme || 'light', false);
buildPresets();
bindEvents();
applyPreset(0);
textureUI();
historyUI();
