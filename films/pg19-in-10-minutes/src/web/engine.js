// Postgres 19 v8 — pgPrism Product-Launch Lens Engine (1920x1080 @ 60fps + selective shutter motion blur)
window.SCENES = window.SCENES || {};
window.sceneErrors = [];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const prog = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = x => { const c = clamp(x); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
const easeOutBack = x => { const t = clamp(x) - 1; return 1 + 2.1 * t * t * t + 1.1 * t * t; };
const lerp = (a, b, x) => a + (b - a) * x;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Exact canonical ASH wait-event color palette from rules/visualization__ash-colors.mdc
const ASH_COLORS = {
  CPU: '#73BF69',
  IO: '#5794F2',
  Lock: '#F2495C',
  LWLock: '#C4162A',
  IPC: '#FADE2A',
  Client: '#FFF899',
  Timeout: '#6f450c',
  Buffer: '#FF9830',
  Activity: '#B877D9',
  Extension: '#CA95E5',
  InjectionPoint: '#FFC0CB',
  Uninstrumented: '#7D8590',
};

const SQL_RE = /^(INSERT|ON|CONFLICT|DO|UPDATE|SELECT|RETURNING|VACUUM|FULL|CLUSTER|REPACK|CONCURRENTLY|ACCESS|EXCLUSIVE|GROUP|BY|ALL|FOR|SEQUENCES|EXCEPT|ALTER|SUBSCRIPTION|REFRESH|WAIT|LSN|LAST_VALUE|FIRST_VALUE|NTH_VALUE|LAG|LEAD|IGNORE|NULLS|NULL|NOT|IN|IS|WHERE|COPY|FROM|TO|FORMAT|JSON|FORCE_ARRAY|ON_ERROR|SET_NULL|EXPLAIN|ANALYZE|PLAN_ADVICE|WAL|DDL|JIT|SQL\/PGQ|ASH|AAS|SIMD|LZ4|--analyze-only|--analyze-in-stages|--continue-on-error|pg_[a-z_]+|autovacuum_[a-z_]+|effective_wal_level|wal_level|log_lock_waits|io_workers|io_min_workers|io_max_workers|max_locks_per_transaction|standard_conforming_strings|btree_gist|vacuumdb|pgbench|commit_delay|started_by|postgres_fdw|gaps\.wait\.events|Buffer[A-Za-z]+|JSON_ARRAY|IO:CopyFromRead|IO:CopyToWrite|generic_plan_calls|custom_plan_calls)$/;
function isSqlWord(w) {
  const core = w.replace(/^[("'`.]+|[,.;:?!)"'`]+$/g, '');
  return SQL_RE.test(core);
}

function wordTime(scene, needle, fallbackFrac = 0.5, nth = 0) {
  if (!window.__SLIDES) return scene.dur * fallbackFrac;
  const rx = needle instanceof RegExp ? needle : new RegExp(needle, 'i');
  let seen = 0;
  for (const w of window.__SLIDES.words) {
    if (w.start >= scene.t0 - 0.05 && w.start <= scene.t1 + 0.05 && rx.test(w.word)) {
      if (seen === nth) return Math.max(0, w.start - scene.t0);
      seen++;
    }
  }
  return scene.dur * fallbackFrac;
}

// Authentic pgPrism 4-corner atmospheric glow canvas + deterministic static grain
function drawBg() {
  const c = document.getElementById('bg');
  const g = c.getContext('2d');
  const W = c.width, H = c.height, kx = W / 1920, ky = H / 1080;
  g.fillStyle = '#070a13';
  g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => {
    const gr = g.createRadialGradient(x * kx, y * ky, 0, x * kx, y * ky, r * kx);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  };
  glow(0, -60, 1180, 'rgba(58,80,255,0.44)');
  glow(1940, 20, 960, 'rgba(150,72,255,0.34)');
  glow(1940, 1120, 1120, 'rgba(255,104,40,0.40)');
  glow(-40, 1120, 940, 'rgba(22,190,170,0.25)');
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  let s = 1234567;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = ((s >>> 24) / 255 - 0.5) * 5.5;
    d[i] = clamp(d[i] + v, 0, 255);
    d[i + 1] = clamp(d[i + 1] + v, 0, 255);
    d[i + 2] = clamp(d[i + 2] + v, 0, 255);
  }
  g.putImageData(img, 0, 0);
}

// Helper: authentic real-site browser container (zero redesign of the embedded screenshot!)
function makeShotFrame(src, url, tagText = '', id = '') {
  return `<div class="shot-browser" ${id ? `id="${id}"` : ''} style="width:100%;height:100%">
    <div class="shot-bar"><i></i><i></i><i></i><span class="shot-url">${esc(url)}</span>${tagText ? `<span class="shot-tag">${esc(tagText)}</span>` : ''}</div>
    <div class="shot-viewport"><img src="${src}" alt="${esc(url)}"></div>
  </div>`;
}

// Helper: pgPrism 4-ray diagonal refraction sweep DOM + update
function makeSweepHTML(id = 'sw') {
  return `<div class="p-sweep" id="${id}"><i class="tail t1"></i><i class="tail t2"></i><i class="tail t3"></i><i class="tail t4"></i><i class="edge"></i></div>`;
}
function updateSweep(sweepEl, beforeWrap, p, W = 1776, H = 678) {
  if (!sweepEl) return;
  if (p <= 0 || p >= 1) {
    sweepEl.style.display = 'none';
    sweepEl.style.opacity = '0';
    if (beforeWrap) beforeWrap.style.clipPath = p >= 1 ? 'inset(0 0 0 100%)' : 'none';
    return;
  }
  const lean = 260;
  const x0 = -80 + (W + lean + 160) * p;
  const xb = x0 - lean;
  if (beforeWrap) {
    beforeWrap.style.clipPath = `polygon(${x0.toFixed(2)}px 0px, ${W + 40}px 0px, ${W + 40}px ${H}px, ${xb.toFixed(2)}px ${H}px)`;
  }
  sweepEl.style.display = 'block';
  sweepEl.style.transform = `translate(${x0.toFixed(2)}px, 0px) skewX(${(-Math.atan(lean / H) * 180 / Math.PI).toFixed(4)}deg)`;
  sweepEl.style.opacity = String(clamp(Math.min(p, 1 - p) * 14, 0, 1));
}

// Helper: cursor HTML + position/click state
function makeCursorHTML(id = 'cur') {
  return `<div class="p-cursor" id="${id}" style="opacity:0"><svg viewBox="0 0 28 40" width="38" height="54"><path d="M3 2.5v27.2l6.9-6.3 4.6 10.9 4.7-2-4.6-10.6h9.6z" fill="#0b0d12" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg><i class="p-ripple"></i></div>`;
}
function updateCursor(el, x, y, opacity = 1, clickProgress = 0) {
  if (!el) return;
  el.style.opacity = String(clamp(opacity));
  const press = clickProgress > 0 && clickProgress < 0.25 ? lerp(1, 0.84, clickProgress / 0.25) : clickProgress >= 0.25 && clickProgress < 0.5 ? lerp(0.84, 1, (clickProgress - 0.25) / 0.25) : 1;
  el.style.transform = `translate(${(x - 4).toFixed(2)}px, ${(y - 3.4).toFixed(2)}px) scale(${press.toFixed(3)})`;
  const rip = el.querySelector('.p-ripple');
  if (rip) {
    if (clickProgress > 0.05 && clickProgress < 1) {
      const rp = prog(clickProgress, 0.05, 1);
      rip.style.setProperty('--rs', lerp(0.15, 1.15, easeOut(rp)).toFixed(3));
      rip.style.setProperty('--ro', (1 - rp).toFixed(3));
    } else {
      rip.style.setProperty('--rs', '0');
      rip.style.setProperty('--ro', '0');
    }
  }
}

// Helper: Sleek obsidian-and-ember geometric vector rake (ONLY for genuine production rakes!)
function makePrismRakeSVG(id = 'prake', w = 440, h = 250) {
  return `<svg id="${id}" viewBox="0 0 440 250" width="${w}" height="${h}" style="overflow:visible">
    <defs>
      <linearGradient id="${id}_h" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#3a4559"/><stop offset="100%" stop-color="#64748b"/></linearGradient>
      <linearGradient id="${id}_t" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff8c42"/><stop offset="100%" stop-color="#FF6112"/></linearGradient>
    </defs>
    <g class="rk-l" style="transform-origin:200px 125px">
      <line x1="48" y1="78" x2="194" y2="122" stroke="url(#${id}_h)" stroke-width="14" stroke-linecap="round"/>
      <rect x="44" y="67" width="32" height="14" rx="5" transform="rotate(17 60 74)" fill="#ff7a33"/>
      <path d="M192,115 L200,122 L193,128 L199,134" fill="none" stroke="#ff7a33" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g class="rk-r" style="transform-origin:230px 135px">
      <line x1="214" y1="128" x2="292" y2="152" stroke="url(#${id}_h)" stroke-width="14" stroke-linecap="round"/>
      <polygon points="282,140 314,136 306,174 282,162" fill="#475569"/>
      <g transform="translate(324,162) rotate(-32)">
        <rect x="-66" y="-8" width="132" height="14" rx="4" fill="url(#${id}_t)"/>
        <polygon points="-58,6 -52,6 -55,50" fill="#ff7a33"/>
        <polygon points="-40,6 -34,6 -37,52" fill="#ff7a33"/>
        <polygon points="-22,6 -16,6 -19,54" fill="#ff7a33"/>
        <polygon points="-4,6 2,6 -1,54" fill="#ff7a33"/>
        <polygon points="14,6 20,6 17,54" fill="#ff7a33"/>
        <polygon points="32,6 38,6 35,52" fill="#ff7a33"/>
        <polygon points="50,6 56,6 53,50" fill="#ff7a33"/>
      </g>
    </g>
    <g class="rk-flash" style="opacity:0">
      <line x1="226" y1="76" x2="180" y2="176" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <polygon points="168,78 176,66 179,82" fill="#FF6112"/>
      <polygon points="212,62 222,52 220,70" fill="#73BF69"/>
      <polygon points="246,90 262,84 252,100" fill="#5794F2"/>
      <polygon points="154,148 140,158 158,158" fill="#F2495C"/>
      <polygon points="240,174 252,188 236,184" fill="#FF6112"/>
    </g>
  </svg>`;
}
function updatePrismRake(svgEl, snapP) {
  if (!svgEl) return;
  const p = easeOut(clamp(snapP));
  const l = svgEl.querySelector('.rk-l');
  const r = svgEl.querySelector('.rk-r');
  const f = svgEl.querySelector('.rk-flash');
  if (l) l.style.transform = `translate(${(-p * 26).toFixed(1)}px, ${(-p * 10).toFixed(1)}px) rotate(${(-p * 11).toFixed(1)}deg)`;
  if (r) r.style.transform = `translate(${(p * 28).toFixed(1)}px, ${(p * 12).toFixed(1)}px) rotate(${(p * 13).toFixed(1)}deg)`;
  if (f) {
    const fp = snapP > 0.02 && snapP < 0.75 ? Math.sin(prog(snapP, 0.02, 0.75) * Math.PI) : 0;
    f.style.opacity = fp.toFixed(3);
  }
}

// Camera transform helper inside lens (x, y in page px, s = scale)
function setCam(el, { x = 0, y = 0, s = 1 }) {
  if (!el) return;
  el.style.transform = `translate(${(-x * s).toFixed(2)}px, ${(-y * s).toFixed(2)}px) scale(${s.toFixed(4)})`;
}

// Standard scene shell builder (headline + lens card + optional sweep + optional cursor)
function mountShell(wrap, { h1Html, subHtml = '', bodyHtml = '', withSweep = false, withCursor = false }) {
  wrap.innerHTML = `
    <div class="p-hdr">
      <h1 class="p-h1">${h1Html}</h1>
      ${subHtml ? `<p class="p-sub">${subHtml}</p>` : ''}
    </div>
    <section class="p-card">
      <div class="p-lens">
        ${bodyHtml}
        ${withSweep ? makeSweepHTML() : ''}
        ${withCursor ? makeCursorHTML() : ''}
      </div>
    </section>`;
  return {
    hdr: wrap.querySelector('.p-hdr'),
    h1: wrap.querySelector('.p-h1'),
    sub: wrap.querySelector('.p-sub'),
    lens: wrap.querySelector('.p-lens'),
    sweep: wrap.querySelector('.p-sweep'),
    cursor: wrap.querySelector('.p-cursor'),
  };
}

window.PRISM = {
  clamp, prog, easeOut, easeInOut, easeOutBack, lerp, esc, wordTime,
  ASH_COLORS, makeShotFrame, makeSweepHTML, updateSweep,
  makeCursorHTML, updateCursor, makePrismRakeSVG, updatePrismRake,
  setCam, mountShell,
};

let SLIDES = null;
const mounted = new Map();
let activeSceneId = null;

function getSceneIndex(t) {
  const arr = SLIDES.scenes;
  for (let i = arr.length - 1; i >= 0; i--) if (t >= arr[i].t0) return i;
  return 0;
}

function updateCaptions(t) {
  const capEl = document.getElementById('cap');
  const caps = SLIDES.captions;
  let cur = null;
  for (let i = 0; i < caps.length; i++) {
    const c = caps[i];
    if (t >= c.start - 0.04 && t <= c.end + 0.22) { cur = c; break; }
  }
  if (!cur) { capEl.style.opacity = '0'; return; }
  capEl.style.opacity = '1';
  let html = '<div class="cp">';
  for (const w of cur.words) {
    const sql = isSqlWord(w.word) ? ' sql' : '';
    let st = '';
    if (t >= w.start && t <= w.end + 0.06) st = ' now';
    else if (t > w.end + 0.06) st = ' on';
    html += `<span class="w${sql}${st}">${esc(w.word)}</span>`;
  }
  html += '</div>';
  capEl.innerHTML = html;
}

window.seek = function seek(t) {
  if (!SLIDES) return;
  const dur = SLIDES.dur;
  const ct = clamp(t, 0, dur);
  document.getElementById('prog').style.width = `${(ct / dur * 100).toFixed(3)}%`;

  const idx = getSceneIndex(ct);
  const scene = SLIDES.scenes[idx];
  const def = window.SCENES[scene.id];

  if (activeSceneId !== scene.id) {
    if (activeSceneId && mounted.has(activeSceneId)) mounted.get(activeSceneId).classList.remove('active');
    const el = mounted.get(scene.id);
    if (el) el.classList.add('active');
    activeSceneId = scene.id;
    document.getElementById('chap-pill').textContent = scene.chapter;
    document.getElementById('scene-num').textContent = `${String(idx + 1).padStart(2, '0')} / ${SLIDES.scenes.length}`;
  }

  const lt = Math.max(0, ct - scene.t0);
  const el = mounted.get(scene.id);

  // Subtle scene entrance glide (Frame 0 of s00 is a designed 100%-opaque cover frame for X/social!)
  if (el) {
    const h1 = el.querySelector('.p-h1');
    const sub = el.querySelector('.p-sub');
    const ep = idx === 0 ? 1 : easeOut(prog(lt, 0, 0.42));
    if (h1) { h1.style.transform = `translateY(${((1 - ep) * 24).toFixed(2)}px)`; h1.style.opacity = ep.toFixed(3); }
    const sp = idx === 0 ? 1 : easeOut(prog(lt, 0.1, 0.48));
    if (sub) { sub.style.transform = `translateY(${((1 - sp) * 14).toFixed(2)}px)`; sub.style.opacity = sp.toFixed(3); }
  }

  if (def && def.seek) {
    try { def.seek(lt, scene.dur, scene, window.PRISM, el); }
    catch (e) { window.sceneErrors.push(`${scene.id}@${ct.toFixed(2)}: ${e.message}`); }
  }
  updateCaptions(ct);
};

// Tell smart motion-blur renderer when fast sweeps/transitions/camera zooms are happening!
window.__isMoving = function isMoving(t) {
  if (!SLIDES) return false;
  const ct = clamp(t, 0, SLIDES.dur);
  const idx = getSceneIndex(ct);
  const scene = SLIDES.scenes[idx];
  const lt = ct - scene.t0;
  if (lt < 0.65) return true; // scene entrance headline & panel slide
  const def = window.SCENES[scene.id];
  if (def && typeof def.isMoving === 'function') {
    try { return Boolean(def.isMoving(lt, scene.dur, scene, window.PRISM)); } catch (_) {}
  }
  // Also blur during active sweep elements
  const el = mounted.get(scene.id);
  const sw = el && el.querySelector('.p-sweep');
  if (sw && sw.style.display === 'block') return true;
  return false;
};

function preloadImg(src) {
  return new Promise(res => {
    const i = new Image();
    i.onload = () => res(true);
    i.onerror = () => { window.sceneErrors.push('img load fail: ' + src); res(false); };
    i.src = src;
  });
}

async function init() {
  if (window.gsap) {
    gsap.config({ force3D: false, nullTargetWarn: false });
    gsap.ticker.lagSmoothing(0);
  }
  drawBg();
  const fonts = [
    '800 72px "Inter"', '700 28px "Inter"', '500 30px "Inter"',
    '500 28px "JetBrains Mono"', '700 28px "JetBrains Mono"',
    '400 36px "Instrument Serif"',
  ];
  const [slidesResp] = await Promise.all([
    fetch('../audio/slides.json'),
    Promise.all(fonts.map(f => document.fonts.load(f, 'Postgres 19 REPACK DO SELECT <= 0'))),
  ]);
  await document.fonts.ready;
  SLIDES = await slidesResp.json();
  window.__SLIDES = SLIDES;

  const host = document.getElementById('scene-host');
  const sfx = [];
  SLIDES.scenes.forEach((sc, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'scene-wrap';
    wrap.id = `scene-${sc.id}`;
    host.appendChild(wrap);
    mounted.set(sc.id, wrap);
    const def = window.SCENES[sc.id];
    if (def && def.mount) {
      try { def.mount(wrap, sc, window.PRISM); }
      catch (e) { window.sceneErrors.push(`mount ${sc.id}: ${e.message}`); }
    }
    sfx.push({ t: round3(idx === 0 ? 0.08 : sc.t0), name: idx === 0 ? 'chime' : 'whoosh', gain: 0.36, dur: 0.35 });
    if (def && typeof def.sfx === 'function') {
      try { for (const ev of def.sfx(sc, window.PRISM)) sfx.push({ ...ev, t: round3(sc.t0 + ev.t) }); } catch (_) {}
    } else {
      sfx.push({ t: round3(sc.t0 + Math.min(1.8, sc.dur * 0.2)), name: 'pop', gain: 0.28 });
    }
  });

  // Ensure every embedded <img> screenshot in all scenes finishes decoding before frame 0!
  const imgs = Array.from(host.querySelectorAll('img')).map(im => im.getAttribute('src')).filter(Boolean);
  await Promise.all([...new Set(imgs)].map(preloadImg));

  window.sfxEvents = sfx.filter(e => e.t >= 0 && e.t < SLIDES.dur - 0.1).sort((a, b) => a.t - b.t);
  window.__film.duration = SLIDES.dur;
  window.seek(0);
  window.ready = true;
}

function round3(x) { return Math.round(x * 1000) / 1000; }
window.__film = { fps: 60, duration: 0, seek: window.seek, ready: null };
window.__film.ready = init().catch(e => { window.sceneErrors.push(`init: ${e.message}`); console.error(e); });
