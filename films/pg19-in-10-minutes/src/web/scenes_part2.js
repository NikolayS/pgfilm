// Postgres 19 v8 — Lens Edition, Part 2: scenes s08..s13 (Replication + Developer SQL).
// Every frame is a pure function of local scene time: seek(lt) sets the whole state for second lt.
// Beats are anchored to spoken words (K.wordTime); fallbacks scale with the scene's real duration.
(function () {
  'use strict';
  const K = window.PRISM;
  const { clamp, prog, easeOut, easeInOut, easeOutBack, lerp, esc } = K;
  const LW = 1776, LH = 678, SLIDE = 1840, BAR = 46;
  const ST = {};                                   // per-scene state, built in mount()

  // ------------------------------------------------------------------ scoped styles (Part 2 only)
  // Rule: no colored left borders / left accent stripes anywhere. Cards use uniform 1px borders.
  const CSS = `
.p2 .p-tabbar{height:54px;font-size:21px;gap:10px;padding:0 22px;white-space:nowrap}
.p2 .p-tabbar i.dot{width:12px;height:12px;flex:none}
.p2 .p-tabbar b{margin-left:12px}
.p2 .p-tabbar b.ttl{font:700 23px/1 var(--sans);letter-spacing:-.012em;color:#e9edf3}
.p2 .p-tabbar .rtag{font:700 20px/1 var(--mono);padding:6px 12px 7px;border-radius:8px}
.p2 .p-tabbar .rnote{font:500 21px/1 var(--mono);color:var(--ink-faint)}
.p2 .p-term{background:linear-gradient(180deg,#0c1017 0%,#090b10 100%);border:1px solid rgba(255,255,255,.09);box-shadow:0 22px 56px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.04)}
.p2 .p-pill.noarrow::before{display:none}
.p2-abs{position:absolute}
.p2-page{width:${LW}px;height:${LH}px}
.p2-code{position:relative;font-family:var(--mono);font-weight:500;color:#d8dee9;white-space:pre;font-variant-ligatures:none;letter-spacing:0}
.p2-code .ln{display:block;position:relative}
.p2-code.nums .ln::before{content:attr(data-n);position:absolute;left:calc(-1 * var(--gut));width:calc(var(--gut) - 34px);text-align:right;color:#343d4f;font-weight:400}
.p2-code .old{color:#ff8d9a}
.p2-caret{position:absolute;left:0;top:0;width:.5em;height:1.2em;border-radius:3px;background:#f6f7f9;opacity:0;pointer-events:none}
.p2-kick{font:700 20px/1 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-faint);white-space:nowrap}
.p2-kick .id{text-transform:none;font:600 22px/1 var(--mono);letter-spacing:0;color:#aeb7c7}

/* shared dark glass */
.p2-glass{position:absolute;border-radius:20px;background:linear-gradient(180deg,rgba(21,27,39,.95) 0%,rgba(12,15,22,.95) 100%);border:1px solid rgba(255,255,255,.09);box-shadow:0 22px 56px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.05);white-space:nowrap}
.p2-badge{display:inline-flex;align-items:center;flex:none;height:38px;padding:0 18px;border-radius:999px;font:800 18px/1 var(--sans);letter-spacing:.16em;white-space:nowrap}
.p2-badge.amber{background:rgba(255,176,59,.13);border:1px solid rgba(255,176,59,.42);color:#ffc163}
.p2-badge.blue{background:rgba(87,148,242,.13);border:1px solid rgba(87,148,242,.42);color:#8cb6ff}
.p2-badge.green{background:rgba(115,191,105,.14);border:1px solid rgba(115,191,105,.45);color:#8fd486}
.p2-badge.red{background:rgba(242,73,92,.13);border:1px solid rgba(242,73,92,.42);color:#ff8d9a}
.p2-hr{height:1px;background:rgba(255,255,255,.07);margin:24px 0}

/* real screenshots: unmodified images inside a dark-glass browser frame */
.p2 .shot-browser{background:#0d1119;border:1px solid rgba(255,255,255,.13);box-shadow:0 26px 64px rgba(0,0,0,.55)}
.p2 .shot-bar{height:${BAR}px;padding:0 16px;gap:8px;background:linear-gradient(180deg,#171c27,#11151e);border-bottom:1px solid rgba(255,255,255,.07)}
.p2 .shot-bar i{width:12px;height:12px;flex:none}
.p2 .shot-url{height:32px;font-size:20px;line-height:32px;border-radius:8px;padding:0 14px;background:rgba(255,255,255,.06);color:#c3ccda}
.p2 .shot-tag{font-size:20px;padding:6px 12px;border-radius:8px}

/* heap page tuples (s10, s11) */
.p2-hc{padding:28px}
.p2-hc .hh{display:flex;align-items:center;gap:14px;height:40px}
.p2-hc .hh b{font:800 30px/1 var(--sans);letter-spacing:-.02em;color:#f1f4f8}
.p2-hc .hh span{font:500 22px/1 var(--mono);color:#7d8799}
.p2-hc .hh em{margin-left:auto;font:700 22px/1 var(--mono);font-style:normal;color:#e9edf3;padding:9px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04)}
.p2-tg{display:grid;gap:18px;margin-top:24px}
.p2-tp{position:relative;border-radius:14px;border:1px dashed #2a3142}
.p2-tp .lp{position:absolute;left:14px;top:12px;z-index:2;font:600 17px/1 var(--mono);font-style:normal;color:#5c6679}
.p2-tp .free{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 18px/1 var(--mono);letter-spacing:.14em;color:#3f4a5e}
.p2-tp .lay{position:absolute;inset:-1px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
.p2-tp .lay b{font:700 42px/1 var(--mono);letter-spacing:-.03em}
.p2-tp .lay em{font:700 17px/1 var(--mono);font-style:normal;letter-spacing:.14em;padding:6px 10px;border-radius:6px}
.p2-tp .lay.live{border:1px solid #73BF69;background:#0e1b15;box-shadow:inset 0 0 26px rgba(115,191,105,.14)}
.p2-tp .lay.live b{color:#e6f7e2}
.p2-tp .lay.live em{background:rgba(115,191,105,.2);color:#8fd486}
.p2-tp .lay.dead{border:1px solid #F2495C;background:repeating-linear-gradient(135deg,#2a1119 0 9px,#1e0d14 9px 18px)}
.p2-tp .lay.dead b{color:#ff8d9a}
.p2-tp .lay.dead em{background:rgba(242,73,92,.24);color:#ff8d9a}
.p2-stat{display:flex;gap:14px;margin-top:24px}
.p2-stat > div{flex:1;height:96px;border-radius:14px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);display:flex;flex-direction:column;justify-content:center;gap:12px;padding:0 20px}
.p2-stat span{font:700 16px/1 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:#7d8799}
.p2-stat b{font:800 34px/1 var(--mono);letter-spacing:-.02em;color:#e9edf3;font-variant-numeric:tabular-nums}

/* s08 */
.p2-obj{display:flex;align-items:center;gap:18px;height:60px;padding:0 20px;border-radius:12px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.025);font:600 26px/1 var(--mono);color:#e9edf3}
.p2-obj + .p2-obj{margin-top:10px}
.p2-obj span{font:700 15px/1 var(--sans);letter-spacing:.14em;color:#7d8799}
.p2-obj em{margin-left:auto;font:700 24px/1 var(--mono);font-style:normal;color:#8fd486}
.p2-obj.skip b{color:#6b7587;text-decoration:line-through;text-decoration-color:rgba(255,141,154,.75);text-decoration-thickness:2px}
.p2-obj.skip em{color:#ff8d9a}
.p2-sq{display:flex;align-items:center;justify-content:space-between;height:62px}
.p2-sq span{font:700 19px/1 var(--sans);letter-spacing:.14em;color:#7d8799;text-transform:uppercase}
.p2-sq b{font:800 52px/1 var(--mono);letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:#e9edf3}
.p2-sbar{position:relative;margin-top:14px;height:12px;border-radius:6px;background:#161c28;overflow:hidden}
.p2-sbar i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,#5794F2,#73BF69)}
.p2-sok{margin-top:22px;font:700 26px/1 var(--sans);letter-spacing:-.01em;color:#8fd486;transform-origin:0 50%}
.p2-cav{left:48px;top:56px;width:1680px;height:300px;padding:34px 52px;border:1px solid rgba(255,122,51,.34);background:linear-gradient(180deg,rgba(33,24,20,.96) 0%,rgba(19,14,15,.96) 100%)}
.p2-cav .hd,.p2-qol .hd{display:flex;align-items:center;gap:22px}
.p2-cav .note{margin-left:auto;font:500 26px/1 var(--sans);color:#aeb7c7}
.p2-cav .note b{font-weight:700;color:#f1f4f8}
.p2-cvl{display:flex;align-items:center;gap:22px;margin-top:26px;font:800 42px/1.1 var(--sans);letter-spacing:-.03em;color:#f1f4f8}
.p2-cvl i{width:14px;height:14px;border-radius:50%;background:#ffb03b;flex:none}
.p2-cvl span{font-weight:500;color:#aeb7c7}
.p2-qol{left:48px;top:380px;width:1680px;height:240px;padding:36px 52px;border:1px solid rgba(87,148,242,.34)}
.p2-qol .note{font:500 26px/1 var(--sans);color:#aeb7c7}
.p2-flow{display:flex;align-items:center;gap:20px;margin-top:30px}
.p2-chip{display:flex;align-items:center;gap:16px;height:92px;padding:0 30px;border-radius:16px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);font:700 32px/1 var(--sans);letter-spacing:-.015em;color:#cfd6e2;white-space:nowrap}
.p2-chip.mono{font:600 31px/1 var(--mono);letter-spacing:0}
.p2-chip .p2-badge{height:34px;font-size:16px;padding:0 14px;transform-origin:50% 50%}
.p2-arw{flex:none}

/* s09 */
.p2-node{padding:24px 40px}
.p2-node .nh{display:flex;align-items:center;gap:14px;font:800 21px/1 var(--sans);letter-spacing:.16em}
.p2-node .nh i{width:14px;height:14px;border-radius:50%;background:currentColor}
.p2-node .nv{margin-top:18px;font:800 62px/1 var(--mono);letter-spacing:-.03em;font-variant-numeric:tabular-nums;transform-origin:0 60%}
.p2-node .nl{margin-top:16px;font:500 22px/1 var(--mono);color:#7d8799}
.p2-node.blue .nh{color:#7bb0ff}
.p2-node.green .nh{color:#8fd486}
.p2-pkt{position:absolute;left:0;top:0;height:56px;padding:0 22px;border-radius:14px;border:1px solid rgba(255,122,51,.8);background:#1d130c;box-shadow:0 0 28px rgba(255,122,51,.35);font:700 26px/54px var(--mono);color:#ffb27f;white-space:nowrap}
.p2-wst{display:flex;align-items:center;justify-content:center;gap:14px;height:84px;font:700 28px/1 var(--mono);white-space:nowrap}

/* s10 */
.p2-hook{display:flex;align-items:center;gap:20px;padding:0 28px;font:700 29px/1 var(--sans);letter-spacing:-.015em;color:#7d8799}
.p2-hook .tx{display:flex;gap:10px}
.p2-hook .sep{color:#4b566b}
.p2-glow{position:absolute;inset:-5px;border-radius:20px;border:2px solid #FF7A33;box-shadow:0 0 34px rgba(255,122,51,.55);opacity:0;pointer-events:none}

/* s11 */
.p2-res{padding:20px 30px}
.p2-res pre{margin:12px 0 0;font:500 26px/38px var(--mono);color:#aeb7c7;white-space:pre;font-variant-ligatures:none}
.p2-res pre span{display:block;height:38px}
.p2-res pre .hd{color:#dfe4ec;font-weight:600}
.p2-res pre .sep{color:#4b566b}
.p2-res pre .row{color:#c9efc3}
.p2 .p-nrow > b span{display:inline-block;transform-origin:100% 62%}
.p2 .p-nrow p{margin:0;white-space:nowrap}

/* s12 */
.p2-tbl{position:absolute;border-radius:16px;overflow:hidden;background:#090b10;border:1px solid rgba(255,255,255,.09);box-shadow:0 22px 56px rgba(0,0,0,.4)}
.p2-tr{display:grid;grid-template-columns:var(--cols);align-items:center;border-top:1px solid #1a2030;padding-left:36px;font:600 34px/1 var(--mono);color:#e9edf3;white-space:nowrap}
.p2-tr.hd{border-top:0;background:#0b0d13;font:600 24px/1 var(--mono);color:var(--ink-faint)}
.p2-tr > span{position:relative;display:block}
.p2-null{display:inline-flex;align-items:center;height:44px;padding:0 14px;border-radius:9px;border:1px solid rgba(242,73,92,.7);background:rgba(242,73,92,.14);color:#ff8d9a;font:700 22px/1 var(--mono);letter-spacing:.02em;white-space:nowrap;transform-origin:0 50%}
.p2-null.ok{border-color:rgba(115,191,105,.7);background:rgba(115,191,105,.14);color:#8fd486}
.p2-null.big{height:56px;padding:0 18px;font-size:30px;border-radius:11px}
.p2-fnbar{position:absolute;display:flex;align-items:center;gap:14px}
.p2-fn{height:62px;padding:0 18px;border-radius:12px;border:1px solid #232a39;background:#0d1119;font:700 24px/60px var(--mono);color:#5c6679;white-space:nowrap}
.p2-carry{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}

/* s13 */
.p2-out{padding:30px 36px}
.p2-out .body{position:relative;margin-top:22px;height:310px}
.p2-out pre{position:absolute;left:0;top:0;margin:0;font:500 38px/62px var(--mono);color:#d8dee9;white-space:pre;font-variant-ligatures:none}
.p2-out .jk{color:#7bb0ff}
.p2-out .js{color:#ffa063}
.p2-out .jp{color:#8e9aaf}
.p2-out .fa{color:#ff7a33;font-weight:800;display:inline-block}
.p2-out .txt{color:#8e9aaf}
.p2-out .foot{position:absolute;left:36px;bottom:30px}
.p2-opt{padding:28px 32px}
.p2-opt .o{display:flex;align-items:center;gap:24px;height:64px}
.p2-opt .o + .o{margin-top:18px}
.p2-opt .o b{flex:none;width:240px;height:58px;border-radius:12px;border:1px solid #232a39;background:#0d1119;font:700 25px/56px var(--mono);text-align:center;color:#5c6679}
.p2-opt .o span{font:600 28px/1 var(--sans);letter-spacing:-.012em;color:#7d8799}
.p2-big{padding:34px 36px}
.p2-big b{display:block;font:800 60px/1 var(--mono);letter-spacing:-.03em;color:#8fd486}
.p2-big span{display:block;margin-top:22px;font:600 27px/1 var(--sans);letter-spacing:-.012em;color:#c9efc3}
.p2-cellx{position:relative;height:56px}
.p2-cellx .p2-null{position:absolute;left:0;top:0}
.p2-ghost{position:absolute;left:36px;right:36px;bottom:26px;display:flex;align-items:center;gap:16px;font:500 20px/1 var(--mono);color:#8e6b72;white-space:nowrap}
.p2-ghost s{text-decoration-color:rgba(255,141,154,.7);text-decoration-thickness:2px}
.p2-pt{position:absolute;height:84px;border-radius:14px;border:1px solid #232a39;background:#0d1119;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;font:700 24px/1 var(--mono);color:#5c6679;white-space:nowrap}
.p2-pt small{font:700 14px/1 var(--sans);letter-spacing:.16em;color:#4b566b}
.p2-tree{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.p2-okline{position:absolute;display:flex;align-items:center;gap:20px;white-space:nowrap}
.p2-okline b{font:800 36px/1 var(--sans);color:#8fd486}
.p2-okline span{font:700 30px/1 var(--sans);letter-spacing:-.015em;color:#c9efc3}
.p2-jph{display:flex;align-items:baseline;gap:22px;white-space:nowrap}
.p2-jph b{font:800 42px/1 var(--mono);color:#5794F2;letter-spacing:-.02em}
.p2-jph span{font:700 34px/1 var(--sans);letter-spacing:-.02em;color:#e9edf3}
.p2-jph span em{font-style:normal;display:inline-block;color:#ff7a33;transform-origin:50% 70%}
.p2-mgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:30px}
.p2-m{height:120px;border-radius:18px;border:1px solid #232a39;background:#0d1119;display:flex;align-items:center;justify-content:center;font:700 38px/1 var(--mono);color:#cfd6e2;white-space:nowrap}
.p2-m i{font-style:normal;font-weight:500;color:#4b566b}
`;
  const old = document.getElementById('p2-style');
  if (old) old.remove();
  const styleEl = document.createElement('style');
  styleEl.id = 'p2-style';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  // ------------------------------------------------------------------ tiny helpers
  const mod = (a, n) => ((a % n) + n) % n;
  // word-anchored time; fallback seconds are given at the nominal scene length and scale with sc.dur
  const timer = (sc, nominal) => (rx, sec, nth = 0) => K.wordTime(sc, rx, clamp(sec / nominal), nth);
  const within = (lt, wins) => wins.some(([a, b]) => lt >= a && lt <= b);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mixc = (a, b, p) => { const A = hex(a), B = hex(b), q = clamp(p); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], q))).join(',')})`; };
  const bump = (p) => (p <= 0 || p >= 1 ? 0 : p < 0.2 ? p / 0.2 : 1 - easeOut((p - 0.2) / 0.8));   // quick up, soft settle
  const fmtInt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // cached DOM writes (seek stays a pure function of time; these only skip redundant work)
  const sty = (el, k, v) => { v = String(v); const kk = '__' + k; if (el[kk] !== v) { el[kk] = v; el.style[k] = v; } };
  const txt = (el, v) => { v = String(v); if (el.__t !== v) { el.__t = v; el.textContent = v; } };
  const cls = (el, v) => { if (el.__c !== v) { el.__c = v; el.className = v; } };
  function show(el, o, ty = 0, sc = 1, tx = 0) {
    o = clamp(o);
    sty(el, 'opacity', o.toFixed(3));
    sty(el, 'visibility', o <= 0.001 ? 'hidden' : '');
    sty(el, 'transform', `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${sc.toFixed(4)})`);
  }
  const pop = (el, p, out = 0, tx = 0, ty = 0) => show(el, Math.min(clamp(p * 3), 1 - out), ty, lerp(0.86, 1, easeOutBack(p)), tx);
  const rise = (el, p, d = 16) => { const e = easeOut(p); show(el, e, (1 - e) * d); };
  const ringShow = (el, p, out = 0) => show(el, Math.min(clamp(p * 2), 1 - out), 0, lerp(1.05, 1, easeOut(p)));
  // light a chip: neutral -> colored border, tint and text
  function lightChip(el, p, rgb, ink, base = '#5c6679') {
    sty(el, 'borderColor', `rgba(${rgb},${lerp(0.1, 0.75, p).toFixed(3)})`);
    sty(el, 'backgroundColor', `rgba(${rgb},${(0.13 * p).toFixed(3)})`);
    sty(el, 'color', mixc(base, ink, p));
  }
  function setPages(pgs, pos) {
    pgs.forEach((pg, i) => {
      const d = i - pos, on = Math.abs(d) < 0.999;
      sty(pg, 'visibility', on ? '' : 'hidden');
      if (on) sty(pg, 'transform', `translateX(${(d * SLIDE).toFixed(2)}px)`);
    });
  }
  function withLayout(wrap, fn) {                   // scenes mount hidden; measure with layout forced on
    const prev = wrap.style.display;
    wrap.style.display = 'block';
    try { fn(); } finally { wrap.style.display = prev; }
  }
  function rectOf(el, ref) {
    const a = ref.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height };
  }
  function ringAt(el, r, px = 10, py = 0) {
    Object.assign(el.style, { left: (r.x - px) + 'px', top: (r.y - py) + 'px', width: (r.w + px * 2) + 'px', height: (r.h + py * 2) + 'px' });
  }
  // a callout pill in lens px: its arrow tip points at (ax, ay)
  function placePill(el, ax, ay, o = {}) {
    const pw = el.offsetWidth, ph = el.offsetHeight, gap = o.gap == null ? 16 : o.gap;
    const minL = o.minL == null ? 16 : o.minL, maxL = (o.maxR == null ? LW - 16 : o.maxR) - pw;
    const left = clamp(ax - (o.cx == null ? pw / 2 : o.cx), minL, Math.max(minL, maxL));
    const cx = clamp(ax - left, 28, pw - 28);
    const top = o.up ? ay - gap - ph : ay + gap;
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.setProperty('--px', (cx - 8) + 'px');
    el.style.transformOrigin = `${cx}px ${o.up ? ph : 0}px`;
    return { left, top, w: pw, h: ph };
  }
  const arrowSVG = (w = 58, c = '#3a4559') => `<svg class="p2-arw" width="${w}" height="24" viewBox="0 0 ${w} 24"><line x1="2" y1="12" x2="${w - 12}" y2="12" stroke="${c}" stroke-width="3" stroke-linecap="round"/><polygon points="${w - 14},4 ${w - 2},12 ${w - 14},20" fill="${c}"/></svg>`;

  // ------------------------------------------------------------------ code blocks (per-character, typed)
  const DOTS = '<i class="dot r"></i><i class="dot y"></i><i class="dot g"></i>';
  const tab = (title, tag = '', tcls = '', extra = '') =>
    `<div class="p-tabbar">${DOTS}<b>${title}</b>${extra}${tag ? `<span class="rtag ${tcls}">${tag}</span>` : ''}</div>`;
  // code is lowercase (Mozilla SQL style); keywords are highlighted by lookup, functions stay identifiers
  const SQL_KW = new Set(('create publication for all sequences tables table except alter subscription refresh '
    + 'wait lsn select from where insert into values on conflict do update set excluded returning '
    + 'ignore nulls over order by as copy to stdout stdin format json csv force_array on_error set_null '
    + 'and or not null').split(' '));
  function tokenize(line) {
    const c = new Array(line.length).fill('');
    if (/^\s*(--|#)/.test(line)) return c.fill('cmt');
    const rx = /'[^']*'|[A-Za-z_][A-Za-z_0-9]*/g;
    let m;
    while ((m = rx.exec(line))) {
      const k = m[0][0] === "'" ? 'str' : SQL_KW.has(m[0].toLowerCase()) ? 'kw' : '';
      if (k) for (let i = m.index; i < m.index + m[0].length; i++) c[i] = k;
    }
    return c;
  }
  // marks: { name: { line, text, cls? } } tags a substring so it can be measured / recolored
  function codeHTML(lines, o = {}) {
    const { size = 30, lh = 52, marks = {}, id = '', padT = 22, padL = 28, nums = false } = o;
    const rows = lines.map((line, li) => {
      const c = tokenize(line), mk = new Array(line.length).fill('');
      for (const name of Object.keys(marks)) {
        const m = marks[name];
        if (m.line !== li) continue;
        const at = line.indexOf(m.text);
        if (at < 0) continue;
        for (let i = at; i < at + m.text.length; i++) { mk[i] = mk[i] ? mk[i] + ' ' + name : name; if (m.cls) c[i] = m.cls; }
      }
      let h = '';
      for (let i = 0; i < line.length; i++) h += `<span class="tc${c[i] ? ' ' + c[i] : ''}"${mk[i] ? ` data-m="${mk[i]}"` : ''}>${esc(line[i])}</span>`;
      return `<span class="ln" data-n="${li + 1}" style="height:${lh}px">${h}</span>`;
    }).join('');
    return `<div class="p2-code${nums ? ' nums' : ''}"${id ? ` id="${id}"` : ''} style="font-size:${size}px;line-height:${lh}px;padding:${padT}px 28px ${padT}px ${padL}px;${nums ? `--gut:${padL}px;` : ''}">${rows}<i class="p2-caret"></i></div>`;
  }
  function bindCode(root, sel) {
    const el = root.querySelector(sel);
    const size = parseFloat(el.style.fontSize), lh = parseFloat(el.style.lineHeight);
    const lines = Array.from(el.querySelectorAll('.ln')).map((ln) => {
      const chars = Array.from(ln.querySelectorAll('.tc'));
      const text = chars.map((c) => c.textContent).join('');
      return { el: ln, chars, n: chars.length, lead: text.length - text.trimStart().length };
    });
    return { el, size, lh, lines, caret: el.querySelector('.p2-caret'), cw: size * 0.6, padL: parseFloat(el.style.paddingLeft), padT: parseFloat(el.style.paddingTop) };
  }
  function measureCode(code) {
    const L = code.lines.find((l) => l.chars.length);
    if (L) { const w = L.chars[0].getBoundingClientRect().width; if (w > 1) code.cw = w; }
  }
  function setTyped(code, li, n) {
    const L = code.lines[li];
    n = clamp(Math.round(n), 0, L.chars.length);
    if (L.n === n) return;
    for (let i = Math.min(L.n, n); i < Math.max(L.n, n); i++) L.chars[i].style.visibility = i < n ? '' : 'hidden';
    L.n = n;
  }
  // plan: [{ li, a, b, noCaret? }] in time order; lines outside the plan are always fully shown
  function runTyping(code, plan, lt, on = true) {
    let act = null;
    for (const st of plan) {
      const L = code.lines[st.li];
      setTyped(code, st.li, lt < st.a ? 0 : L.lead + (L.chars.length - L.lead) * prog(lt, st.a, st.b));
      if (!st.noCaret && (lt >= st.a || !act)) act = st;
    }
    if (!act || !on) { sty(code.caret, 'opacity', 0); return; }
    const L = code.lines[act.li];
    const n = lt < act.a ? L.lead : L.n;
    const x = code.padL + n * code.cw, y = code.padT + act.li * code.lh + (code.lh - code.size * 1.2) / 2;
    sty(code.caret, 'transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
    sty(code.caret, 'opacity', (lt >= act.a && lt < act.b) || mod(lt, 1.06) < 0.56 ? 1 : 0);
  }
  function markRect(code, name, ref) {
    const els = code.el.querySelectorAll(`[data-m~="${name}"]`);
    const a = rectOf(els[0], ref), b = rectOf(els[els.length - 1], ref), ln = rectOf(els[0].parentNode, ref);
    return { x: a.x, y: ln.y, w: b.x + b.w - a.x, h: ln.h };
  }

  // ------------------------------------------------------------------ real screenshots (never redrawn; only framed, panned, zoomed)
  function shotHTML(id, src, url, tag, x, y, w, h, extra = '') {
    return `<div class="p2-abs" id="${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${K.makeShotFrame(src, url, tag)}${extra}</div>`;
  }
  function bindShot(root, id, natW, w, h) {
    const box = root.querySelector('#' + id);
    return { box, img: box.querySelector('img'), vp: box.querySelector('.shot-viewport'), natW, Wv: w - 2, Hv: h - 2 - BAR };
  }
  // view = { cx, cy, k }: screenshot pixel (cx, cy) sits at the viewport centre, k = screen px per screenshot px
  function shotView(sh, v) {
    const k0 = sh.Wv / sh.natW;
    sty(sh.img, 'transform', `translate(${(sh.Wv / 2 - v.cx * v.k).toFixed(2)}px, ${(sh.Hv / 2 - v.cy * v.k).toFixed(2)}px) scale(${(v.k / k0).toFixed(5)})`);
  }
  const mixView = (a, b, p) => ({ cx: lerp(a.cx, b.cx, p), cy: lerp(a.cy, b.cy, p), k: a.k * Math.pow(b.k / a.k, p) });

  // heap page tuple slot: lp label, FREE placeholder, optional live / dead layers
  const tupleSlot = (i, live, dead, h) => `<div class="p2-tp" style="height:${h}px"><i class="lp">lp ${i}</i><div class="free">FREE</div>`
    + (live ? `<div class="lay live"><b>v${i}</b><em>LIVE</em></div>` : '')
    + (dead ? `<div class="lay dead"><b>v${i}</b><em>DEAD</em></div>` : '')
    + '</div>';

  // ================================================================== s08 — FOR ALL SEQUENCES, EXCEPT, caveat, live logical slot
  function t08(sc) {
    const w = timer(sc, 32.882);
    const T = {
      forW: w(/^FOR$/, 6.23),
      seqW: w(/^SEQUENCES/, 6.63, 0),
      skip: w(/^skip/, 9.43),
      exc: w(/^(EXCEPT|accept)/i, 10.51),
      cut: w(/^cutover/, 14.55),
      alter: w(/^ALTER/, 11.95),
      refresh: w(/^REFRESH/, 12.93, 0),
      sync: w(/^cutover/i, 14.55),
      syncs: w(/^catch/i, 15.87),
      pub: w(/^publisher/i, 16.63),
      ddl: w(/^DDL/, 21.71),
      but: w(/^helps/i, 18.95),
      second: w(/^Second/, 24.35),
      slot: w(/^slot/, 27.67),
      replica: w(/^replica[,.]?$/, 28.71),
      enables: w(/^enables/, 29.49),
      without: w(/^without/, 31.07),
    };
    T.tB = Math.max(T.sync + 0.55, T.syncs - 0.5);   // slide to the caveat right on "One catch"
    T.tQ = Math.max(T.tB + 2, T.second - 0.3);       // quality-of-life row slides in
    return T;
  }
  window.SCENES.s08 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const body = `
        <div class="pgw" id="s08-a"><div class="pg p2-page">
          <div class="p-term p2-abs" style="left:48px;top:40px;width:1012px;height:598px">
            ${tab('psql', 'Postgres 19', 'green')}
            ${codeHTML([
              '-- on the publisher',
              'create publication prod_pub',
              'for',
              '  all sequences,',
              '  all tables except (table scratch_tmp);',
              '',
              '-- on the subscriber, right before cutover',
              'alter subscription prod_sub',
              '  refresh sequences;',
            ], {
              id: 's08-c', size: 30, lh: 52, padT: 26, padL: 34,
              marks: { seq: { line: 3, text: 'all sequences' }, exc: { line: 4, text: 'except (table scratch_tmp)' }, ref: { line: 8, text: 'refresh sequences', cls: 'kw-o' } },
            })}
          </div>
          <div class="p2-glass" id="s08-card" style="left:1092px;top:40px;width:636px;height:598px;padding:30px 34px">
            <div class="p2-kick">Publication <span class="id">prod_pub</span> · publishes</div>
            <div style="margin-top:18px">
              <div class="p2-obj" id="s08-o1"><b>orders_id_seq</b><span>SEQUENCE</span><em>✓</em></div>
              <div class="p2-obj" id="s08-o2"><b>orders</b><span>TABLE</span><em>✓</em></div>
              <div class="p2-obj skip" id="s08-o3"><b>scratch_tmp</b><span>TABLE</span><em>EXCEPT</em></div>
            </div>
            <div class="p2-hr"></div>
            <div class="p2-kick">Sequence value · <span class="id">orders_id_seq</span></div>
            <div style="margin-top:12px">
              <div class="p2-sq"><span>Publisher</span><b>98,410</b></div>
              <div class="p2-sq"><span>Subscriber</span><b id="s08-n">420</b></div>
            </div>
            <div class="p2-sbar"><i id="s08-bar"></i></div>
            <div class="p2-sok" id="s08-ok">✓ In sync · no ID collisions at cutover</div>
          </div>
          <i class="p-ring nodim" id="s08-r1"></i>
          <i class="p-ring nodim" id="s08-r2"></i>
          <i class="p-ring nodim" id="s08-r3"></i>
        </div></div>
        <div class="pgw" id="s08-b"><div class="pg p2-page">
          <div class="p2-glass p2-cav" id="s08-cav">
            <div class="hd"><span class="p2-badge amber">CAVEAT</span><span class="note" id="s08-note">More road ahead, but <b>a big step for zero-downtime migrations</b></span></div>
            <div class="p2-cvl" id="s08-l1"><i></i>Syncs on REFRESH <span>(not continuous)</span></div>
            <div class="p2-cvl" id="s08-l2" style="margin-top:14px"><i></i>Requires Postgres 19+ publisher <span>(upgrades from 19 onward)</span></div>
            <div class="p2-cvl" id="s08-l3" style="margin-top:14px"><i></i>Schema-change (DDL) replication <span>still not in core</span></div>
          </div>
          <div class="p2-glass p2-qol" id="s08-qol">
            <div class="hd"><span class="p2-badge blue">QUALITY OF LIFE</span><span class="note">Logical decoding, switched on live</span></div>
            <div class="p2-flow">
              <div class="p2-chip mono" id="s08-q1">wal_level = replica</div>
              ${arrowSVG(58)}
              <div class="p2-chip" id="s08-q2">logical slot created</div>
              ${arrowSVG(58)}
              <div class="p2-chip" id="s08-q3">live logical decoding<span class="p2-badge green" id="s08-nr">NO RESTART</span></div>
            </div>
          </div>
        </div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Replication: <em>sequences, EXCEPT, live slots.</em>',
        subHtml: 'Sync sequence values on REFRESH. Skip scratch tables. Logical decoding without a restart.',
        bodyHtml: body,
      });
      const q = (s) => wrap.querySelector(s), qa = (s) => Array.from(wrap.querySelectorAll(s));
      const S = ST.s08 = {
        T: t08(sc), sh, pgs: [q('#s08-a'), q('#s08-b')], term: q('#s08-a .p-term'), card: q('#s08-card'), code: bindCode(wrap, '#s08-c'),
        objs: [q('#s08-o1'), q('#s08-o2'), q('#s08-o3')], n: q('#s08-n'), bar: q('#s08-bar'), ok: q('#s08-ok'),
        r1: q('#s08-r1'), r2: q('#s08-r2'), r3: q('#s08-r3'),
        cav: q('#s08-cav'), note: q('#s08-note'), l1: q('#s08-l1'), l2: q('#s08-l2'), l3: q('#s08-l3'),
        qol: q('#s08-qol'), q1: q('#s08-q1'), q2: q('#s08-q2'), q3: q('#s08-q3'), nr: q('#s08-nr'),
        arws: qa('#s08-qol .p2-arw'),
      };
      withLayout(wrap, () => {
        measureCode(S.code);
        ringAt(S.r1, markRect(S.code, 'seq', sh.lens), 10, -6);
        ringAt(S.r2, markRect(S.code, 'exc', sh.lens), 10, -6);
        ringAt(S.r3, markRect(S.code, 'ref', sh.lens), 10, -6);
      });
    },
    seek(lt) {
      const S = ST.s08; if (!S) return;
      const T = S.T;
      setPages(S.pgs, easeInOut(prog(lt, T.tB, T.tB + 0.6)));
      // beat 1: publication + REFRESH SEQUENCES, live counter sync
      rise(S.term, prog(lt, 0.12, 0.55), 18);
      rise(S.card, prog(lt, 0.3, 0.8), 18);
      const seqA = Math.max(T.forW + 0.1, T.seqW - 0.35), refA = Math.max(T.alter + 0.5, T.refresh - 0.15);
      runTyping(S.code, [
        { li: 0, a: 0.5, b: 1.05 }, { li: 1, a: 1.15, b: 2.05 },
        { li: 2, a: T.forW - 0.3, b: T.forW }, { li: 3, a: seqA, b: T.seqW + 0.4 },
        { li: 4, a: T.skip - 0.15, b: T.exc + 0.5 },
        { li: 6, a: T.alter - 0.75, b: T.alter - 0.18 },
        { li: 7, a: T.alter - 0.15, b: T.alter + 0.45 }, { li: 8, a: refA, b: refA + 0.55 },
      ], lt, lt < T.tB + 0.6);
      const oAt = [T.seqW + 0.1, T.skip + 0.35, T.exc + 0.15];
      S.objs.forEach((el, i) => rise(el, prog(lt, oAt[i], oAt[i] + 0.35), 12));
      ringShow(S.r1, prog(lt, T.seqW - 0.05, T.seqW + 0.3), prog(lt, T.skip - 0.3, T.skip - 0.05));
      ringShow(S.r2, prog(lt, T.exc - 0.05, T.exc + 0.3), prog(lt, T.alter - 0.5, T.alter - 0.25));
      ringShow(S.r3, prog(lt, T.refresh - 0.05, T.refresh + 0.3), prog(lt, T.tB - 0.2, T.tB));
      const cp = easeInOut(prog(lt, T.refresh + 0.15, T.sync + 0.35));
      txt(S.n, fmtInt(lerp(420, 98410, cp)));
      sty(S.n, 'color', mixc('#e9edf3', '#8fd486', prog(cp, 0.85, 1)));
      sty(S.bar, 'width', (lerp(0.43, 100, cp)).toFixed(2) + '%');
      const okp = prog(lt, T.sync + 0.2, T.sync + 0.55);
      show(S.ok, okp * 2.5, 0, lerp(0.92, 1, easeOutBack(okp)));
      // beat 2: honest caveat
      const qm = easeInOut(prog(lt, T.tQ, T.tQ + 0.6));
      show(S.cav, 1, lerp(133, 0, qm));
      const pubAt = T.pub;
      rise(S.l1, prog(lt, T.syncs - 0.15, T.syncs + 0.25), 14);
      rise(S.l2, prog(lt, pubAt - 0.15, pubAt + 0.25), 14);
      rise(S.l3, prog(lt, T.ddl - 0.15, T.ddl + 0.25), 14);
      sty(S.note, 'opacity', easeOut(prog(lt, T.but - 0.1, T.but + 0.35)).toFixed(3));
      // beat 3: compact quality-of-life row
      const qp = easeOut(prog(lt, T.tQ + 0.12, T.tQ + 0.7));
      show(S.qol, qp, (1 - qp) * 60);
      lightChip(S.q1, prog(lt, T.replica - 0.1, T.replica + 0.25), '87,148,242', '#dce8ff', '#aeb7c7');
      lightChip(S.q2, prog(lt, T.slot - 0.15, T.slot + 0.2), '255,122,51', '#ffd2b8', '#aeb7c7');
      lightChip(S.q3, prog(lt, T.enables - 0.1, T.enables + 0.25), '115,191,105', '#e6f7e2', '#aeb7c7');
      const a1 = prog(lt, T.replica, T.replica + 0.3), a2 = prog(lt, T.enables - 0.1, T.enables + 0.2);
      [a1, a2].forEach((p, i) => {
        const c = mixc('#3a4559', i ? '#73BF69' : '#5794F2', p);
        S.arws[i].querySelector('line').setAttribute('stroke', c);
        S.arws[i].querySelector('polygon').setAttribute('fill', c);
      });
      pop(S.nr, prog(lt, T.without - 0.1, T.without + 0.3));
    },
    isMoving(lt) {
      const S = ST.s08; if (!S) return false;
      const T = S.T;
      return within(lt, [[T.tB, T.tB + 0.6], [T.tQ, T.tQ + 0.7]]);
    },
    sfx(sc) {
      const T = t08(sc);
      return [
        { t: 0.5, name: 'type', gain: 0.22 },
        { t: T.forW - 0.3, name: 'type', gain: 0.24 },
        { t: T.exc, name: 'pop', gain: 0.24 },
        { t: T.alter - 0.15, name: 'type', gain: 0.24 },
        { t: T.refresh + 0.15, name: 'tick', gain: 0.3 },
        { t: T.sync + 0.5, name: 'chime', gain: 0.26 },
        { t: T.tB, name: 'whoosh', gain: 0.32 },
        { t: T.ddl - 0.15, name: 'thud', gain: 0.2 },
        { t: T.tQ, name: 'whoosh', gain: 0.28 },
        { t: T.slot - 0.15, name: 'tick', gain: 0.26 },
        { t: T.enables - 0.1, name: 'click', gain: 0.3 },
        { t: T.without - 0.1, name: 'chime', gain: 0.28 },
      ];
    },
  };

  // ================================================================== s09 — read your writes: WAIT FOR LSN
  function t09(sc) {
    const w = timer(sc, 9.601);
    return {
      grab: w(/^Grab/, 3.08),
      lsn: w(/^LSN/, 4.40, 0),
      write: w(/^commit/i, 5.76),
      wait: w(/^WAIT/, 7.52),
      lsn2: w(/^LSN/, 7.92, 1),
      sel: w(/^SELECT/, 9.56),
      catches: w(/^catches/, 10.86),
    };
  }
  window.SCENES.s09 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const body = `
        <div class="pgw"><div class="pg p2-page">
          <div class="p2-glass p2-node blue" id="s09-pn" style="left:48px;top:40px;width:540px;height:188px">
            <div class="nh"><i></i>PRIMARY</div>
            <div class="nv" id="s09-pv">0/04A8E000</div>
            <div class="nl" id="s09-pl">pg_current_wal_insert_lsn()</div>
          </div>
          <svg class="p2-abs" id="s09-wal" style="left:588px;top:40px;overflow:visible" width="600" height="188" viewBox="0 0 600 188">
            <text x="300" y="52" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="20" letter-spacing="3.2" fill="#7d8799">WAL STREAM</text>
            <line id="s09-ln" x1="22" y1="94" x2="566" y2="94" stroke="#3d4c69" stroke-width="3" stroke-dasharray="14 12" stroke-linecap="round"/>
            <polygon points="566,82 586,94 566,106" fill="#5794F2"/>
            <text id="s09-ac" x="300" y="152" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="600" font-size="21" fill="#7d8799">LSN taken after primary COMMIT</text>
          </svg>
          <div class="p2-pkt" id="s09-pkt">WAL 0/04A8F120</div>
          <div class="p2-glass p2-node green" id="s09-sb" style="left:1188px;top:40px;width:540px;height:188px">
            <div class="nh"><i></i>PHYSICAL STANDBY</div>
            <div class="nv" id="s09-sv">0/04A8E000</div>
            <div class="nl">replay LSN</div>
          </div>
          <div class="p-term p2-abs" id="s09-term" style="left:48px;top:248px;width:1680px;height:390px">
            ${tab('standby · psql', 'Postgres 19', 'blue')}
            ${codeHTML([
              "wait for lsn '0/04A8F120';",
              '',
              'select',
              '  id,',
              '  status',
              'from orders',
              'where id = 42;',
            ], { id: 's09-c', size: 29, lh: 42, padT: 20, padL: 40 })}
          </div>
          <div class="p2-glass p2-wst" id="s09-st" style="left:1188px;top:428px;width:500px"></div>
        </div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Read your writes: <em class="blue">WAIT FOR LSN.</em>',
        subHtml: 'The standby query waits until WAL replay catches up.',
        bodyHtml: body,
      });
      const q = (s) => wrap.querySelector(s);
      const S = ST.s09 = {
        T: t09(sc), sh, pn: q('#s09-pn'), wal: q('#s09-wal'), sb: q('#s09-sb'), term: q('#s09-term'),
        code: bindCode(wrap, '#s09-c'), pv: q('#s09-pv'), pl: q('#s09-pl'), sv: q('#s09-sv'),
        ln: q('#s09-ln'), pkt: q('#s09-pkt'), st: q('#s09-st'), ac: q('#s09-ac'),
      };
      withLayout(wrap, () => {
        measureCode(S.code);
        S.pw = S.pkt.offsetWidth;
        S.pkt.style.top = (40 + 94 - 28) + 'px';
      });
    },
    seek(lt) {
      const S = ST.s09; if (!S) return;
      const T = S.T;
      rise(S.pn, prog(lt, 0.08, 0.5), 18);
      sty(S.wal, 'opacity', easeOut(prog(lt, 0.2, 0.6)).toFixed(3));
      rise(S.sb, prog(lt, 0.3, 0.72), 18);
      rise(S.term, prog(lt, 0.45, 0.9), 18);
      // primary: the write moves the WAL insert LSN
      const wrote = lt >= T.grab - 0.1;
      txt(S.pv, wrote ? '0/04A8F120' : '0/04A8E000');
      S.ac.setAttribute('fill', mixc('#5c6679', '#ffb27f', prog(lt, T.grab, T.grab + 0.35)));
      sty(S.pv, 'color', mixc('#8e9aaf', '#f1f4f8', prog(lt, T.grab - 0.1, T.grab + 0.15)));
      sty(S.pv, 'transform', `scale(${(1 + 0.07 * bump(prog(lt, T.grab - 0.1, T.grab + 0.5)) + 0.05 * bump(prog(lt, T.lsn, T.lsn + 0.5))).toFixed(4)})`);
      sty(S.pl, 'color', mixc('#7d8799', '#a9c8ff', prog(lt, T.grab, T.grab + 0.3)));
      sty(S.pn, 'borderColor', `rgba(87,148,242,${lerp(0.09, 0.55, prog(lt, T.grab - 0.1, T.grab + 0.25)).toFixed(3)})`);
      // WAL travels to the standby; replay catches up exactly on "catches up"
      sty(S.ln, 'strokeDashoffset', (-lt * 44).toFixed(2));
      const t0 = T.lsn + 0.3, t1 = T.catches + 0.05;
      const p = prog(lt, t0, t1), tp = lerp(p, easeInOut(p), 0.5);
      const x = lerp(588 + 26, 1188 - 30 - S.pw, tp);
      show(S.pkt, Math.min(prog(lt, t0, t0 + 0.25), 1 - prog(lt, t1, t1 + 0.18)), 0, 1, x);
      const done = lt >= t1;
      txt(S.sv, done ? '0/04A8F120' : '0/04A8E000');
      sty(S.sv, 'color', done ? '#8fd486' : '#8e9aaf');
      sty(S.sv, 'transform', `scale(${(1 + 0.09 * bump(prog(lt, t1, t1 + 0.5))).toFixed(4)})`);
      sty(S.sb, 'borderColor', `rgba(115,191,105,${lerp(0.09, 0.75, prog(lt, t1, t1 + 0.25)).toFixed(3)})`);
      sty(S.sb, 'boxShadow', `0 22px 56px rgba(0,0,0,.4), 0 0 ${(40 * prog(lt, t1, t1 + 0.3)).toFixed(1)}px rgba(115,191,105,.22)`);
      // standby session
      const tw = T.wait - 0.25, twe = T.lsn2 + 0.5;
      const sa = T.sel - 0.25;   // the 5-line select types out in one breath
      runTyping(S.code, [
        { li: 0, a: tw, b: twe },
        { li: 2, a: sa, b: sa + 0.18 }, { li: 3, a: sa + 0.2, b: sa + 0.3 }, { li: 4, a: sa + 0.32, b: sa + 0.46 },
        { li: 5, a: sa + 0.48, b: sa + 0.66 }, { li: 6, a: sa + 0.68, b: sa + 0.9 },
      ], lt, lt > 0.5);
      if (lt < twe) { show(S.st, 0); }
      else if (!done) {
        show(S.st, prog(lt, twe, twe + 0.2));
        txt(S.st, 'waiting for replay' + '.'.repeat(1 + Math.floor(mod(lt * 2.5, 3))));
        sty(S.st, 'color', '#ffb27f'); sty(S.st, 'borderColor', 'rgba(255,122,51,.45)');
      } else {
        show(S.st, 1, 0, 1 + 0.06 * bump(prog(lt, t1, t1 + 0.45)));
        txt(S.st, '✓ fresh read · 1 row');
        sty(S.st, 'color', '#8fd486'); sty(S.st, 'borderColor', 'rgba(115,191,105,.6)');
      }
    },
    isMoving() { return false; },
    sfx(sc) {
      const T = t09(sc);
      return [
        { t: T.grab - 0.1, name: 'tick', gain: 0.3 },
        { t: T.lsn + 0.3, name: 'whoosh', gain: 0.22 },
        { t: T.wait - 0.25, name: 'type', gain: 0.26 },
        { t: T.sel - 0.2, name: 'type', gain: 0.24 },
        { t: T.catches + 0.05, name: 'chime', gain: 0.3 },
      ];
    },
  };

  // ================================================================== s10 — get-or-create before 19 + Haki Benita
  function t10(sc) {
    const w = timer(sc, 30.05);
    const T = {
      first: w(/^First/, 5.89),
      ins: w(/^INSERT/, 10.31),
      confl: w(/^CONFLICT/, 10.93),
      dummy: w(/^dummy/, 12.03),
      doW: w(/^DO$/, 12.33),
      upd: w(/^UPDATE/, 12.51),
      burned: w(/^burned/, 13.17),
      dead: w(/^dead$/, 14.59),
      haki: w(/^Haki/, 16.15),
      joined: w(/^joined/, 19.37),
      conc: w(/^concurrency/, 21.21),
      dl: w(/^deadlocks/, 21.35),
      traps: w(/^gold/i, 23.39),
      pg15: w(/^18$/, 24.49),
      both: w(/^both/, 25.61),
    };
    T.calls = [0, 1, 2, 3, 4].map((i) => T.burned - 0.1 + i * 0.32);
    T.tH = Math.max(T.calls[4] + 0.6, T.haki - 0.45);   // slide to the two real pages
    return T;
  }
  window.SCENES.s10 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const FW = 828, FH = 516;
      const body = `
        <div class="pgw" id="s10-ed"><div class="pg p2-page">
          <div class="p-term p2-abs" style="left:48px;top:40px;width:1040px;height:598px">
            ${tab('get_or_create.sql', 'Postgres 18 or older', 'red')}
            ${codeHTML([
              '-- get or create a tag',
              'insert into tags (name)',
              "values ('postgres')",
              'on conflict (name)',
              'do update set name = excluded.name',
              'returning',
              '  id,',
              '  name;',
            ], {
              id: 's10-c', size: 33, lh: 60, padT: 26, padL: 96, nums: true,
              marks: { upd: { line: 4, text: 'do update set name = excluded.name' }, eq: { line: 4, text: 'name = excluded.name' }, oc: { line: 3, text: 'on conflict (name)' } },
            })}
          </div>
          <div class="p2-glass p2-hc" id="s10-hc" style="left:1120px;top:40px;width:608px;height:598px">
            <div class="hh"><b>8 KiB Heap Page</b><span>tags · page 0</span><em id="s10-run">calls: 0</em></div>
            <div class="p2-tg" style="grid-template-columns:repeat(3,1fr)">${[1, 2, 3, 4, 5, 6].map((i) => tupleSlot(i, true, i <= 5, 166)).join('')}</div>
            <div class="p2-stat">
              <div id="s10-sd"><span>Dead rows</span><b id="s10-nd">0</b></div>
              <div id="s10-sw"><span>WAL writes</span><b id="s10-nw">0</b></div>
            </div>
          </div>
          <i class="p-ring nodim" id="s10-r1"></i>
        </div></div>
        <div class="pgw" id="s10-hk"><div class="pg p2-page">
          ${shotHTML('s10-blog', 'shots/blog_haki.png', 'hakibenita.com/postgresql-get-or-create', 'CLASSIC GUIDE', 40, 28, FW, FH, '<i class="p2-glow"></i>')}
          ${shotHTML('s10-pfm', 'shots/pfm_haki.png', 'postgres.fm/episodes/get-or-create', 'POSTGRESFM GUEST', 908, 28, FW, FH, '<i class="p2-glow"></i>')}
          <div class="p2-glass p2-hook" id="s10-hook" style="left:40px;top:568px;width:1696px;height:84px">
            <span class="p2-badge amber">HAKI BENITA</span>
            <span class="tx"><span class="w">Concurrency races,</span><span class="w">deadlocks</span><span class="w">&amp; subtle traps</span><span class="w">on Postgres 18 or older</span></span>
            <span class="sep">·</span><span class="w">both linked below ↓</span>
          </div>
        </div></div>
        <div class="p-pill up" id="s10-p1">Rewrites the row to itself</div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Get-or-create, <em>before Postgres 19.</em>',
        subHtml: 'The dummy <code>DO UPDATE</code> workaround, and why it’s trickier than it looks.',
        bodyHtml: body,
      });
      const q = (s) => wrap.querySelector(s), qa = (s) => Array.from(wrap.querySelectorAll(s));
      const S = ST.s10 = {
        T: t10(sc), dur: sc.dur, sh, pgs: [q('#s10-ed'), q('#s10-hk')], term: q('#s10-ed .p-term'), hc: q('#s10-hc'),
        code: bindCode(wrap, '#s10-c'), r1: q('#s10-r1'), p1: q('#s10-p1'), run: q('#s10-run'),
        slots: qa('#s10-hc .p2-tp').map((el) => ({ lp: el.querySelector('.lp'), free: el.querySelector('.free'), live: el.querySelector('.lay.live'), dead: el.querySelector('.lay.dead') })),
        nd: q('#s10-nd'), nw: q('#s10-nw'), sd: q('#s10-sd'), sw: q('#s10-sw'),
        blog: bindShot(wrap, 's10-blog', 2560, FW, FH), pfm: bindShot(wrap, 's10-pfm', 2480, FW, FH),
        glows: qa('#s10-hk .p2-glow'), eq: qa('#s10-c [data-m~="eq"]'), hook: q('#s10-hook'), hw: qa('#s10-hook .w'),
      };
      S.bv = [{ cx: 1280, cy: 560, k: S.blog.Wv / 1790 }, { cx: 1280, cy: 640, k: S.blog.Wv / 1790 }];
      S.pv = [{ cx: 1240, cy: 640, k: S.pfm.Wv / 1980 }, { cx: 1240, cy: 672, k: S.pfm.Wv / 1980 }];
      withLayout(wrap, () => {
        measureCode(S.code);
        const lens = sh.lens;
        const R = markRect(S.code, 'upd', lens), E = markRect(S.code, 'eq', lens), OC = markRect(S.code, 'oc', lens);
        ringAt(S.r1, R, 12, -8);
        placePill(S.p1, E.x + E.w / 2, R.y + 8, { up: true, gap: 14, minL: OC.x + OC.w + 30, maxR: 48 + 1040 - 16 });
      });
    },
    seek(lt) {
      const S = ST.s10; if (!S) return;
      const T = S.T;
      setPages(S.pgs, easeInOut(prog(lt, T.tH, T.tH + 0.6)));
      rise(S.term, prog(lt, 0.12, 0.55), 18);
      rise(S.hc, prog(lt, 0.3, 0.8), 18);
      // the old get-or-create is typed out with the narration
      runTyping(S.code, [
        { li: 0, a: 1.0, b: 2.4 },
        { li: 1, a: T.first + 0.1, b: T.first + 1.0 }, { li: 2, a: T.first + 1.1, b: T.first + 1.75 },
        { li: 3, a: T.ins - 0.1, b: T.confl + 0.5 },
        { li: 4, a: T.dummy - 0.15, b: T.upd + 0.45 }, { li: 5, a: T.upd + 0.5, b: T.upd + 0.7 },
        { li: 6, a: T.upd + 0.72, b: T.upd + 0.82 }, { li: 7, a: T.upd + 0.84, b: T.upd + 0.98 },
      ], lt, lt < T.tH);
      const out1 = prog(lt, T.tH - 0.2, T.tH);
      ringShow(S.r1, prog(lt, T.doW - 0.05, T.doW + 0.3), out1);
      pop(S.p1, prog(lt, T.upd + 0.05, T.upd + 0.4), out1);
      const hot = mixc('#d8dee9', '#ffb27f', prog(lt, T.upd + 0.4, T.upd + 0.7));
      for (const c of S.eq) if (!c.classList.contains('kw')) sty(c, 'color', hot);
      // each call writes a new row version: 5 calls, 5 dead tuples, WAL on every one
      let n = 0;
      for (const c of T.calls) if (lt >= c) n++;
      txt(S.run, `calls: ${n}`);
      S.slots.forEach((s, i) => {
        const born = i === 0 ? -1 : T.calls[i - 1], died = T.calls[i];
        const lp = i === 0 ? 1 : prog(lt, born, born + 0.24);
        show(s.live, lp * 3, 0, lerp(0.86, 1, easeOutBack(lp)));
        sty(s.free, 'opacity', (1 - clamp(lp * 4)).toFixed(3));
        if (s.dead) show(s.dead, prog(lt, died, died + 0.18));
        sty(s.lp, 'color', s.dead && lt >= died ? '#ff8d9a' : lt >= born ? '#9aa6b8' : '#5c6679');
      });
      txt(S.nd, n); txt(S.nw, n);
      const hotS = prog(lt, T.calls[0], T.calls[0] + 0.3);
      sty(S.sd, 'borderColor', `rgba(242,73,92,${lerp(0.08, 0.55, hotS).toFixed(3)})`);
      sty(S.sw, 'borderColor', `rgba(255,122,51,${lerp(0.08, 0.5, hotS).toFixed(3)})`);
      sty(S.nd, 'color', mixc('#e9edf3', '#ff8d9a', hotS));
      sty(S.nw, 'color', mixc('#e9edf3', '#ffb27f', hotS));
      const dp = bump(prog(lt, T.dead - 0.05, T.dead + 0.6));
      sty(S.sd, 'transform', `scale(${(1 + 0.05 * dp).toFixed(4)})`);
      // Haki Benita's real guide, then the real PostgresFM episode, side by side
      const jp = easeInOut(prog(lt, T.joined - 0.35, T.joined + 0.3));
      sty(S.blog.box, 'transform', `translateX(${(434 * (1 - jp)).toFixed(2)}px)`);
      show(S.pfm.box, prog(lt, T.joined - 0.35, T.joined - 0.05), 0, 1, 940 * (1 - jp));
      shotView(S.blog, mixView(S.bv[0], S.bv[1], easeInOut(prog(lt, T.tH, S.dur))));
      shotView(S.pfm, mixView(S.pv[0], S.pv[1], easeInOut(prog(lt, T.joined, S.dur))));
      const hp = easeOut(prog(lt, T.conc - 0.3, T.conc + 0.15));
      show(S.hook, hp, (1 - hp) * 18);
      const wAt = [T.conc, T.dl, T.traps, T.pg15 - 0.5, T.both];
      S.hw.forEach((el, i) => {
        const p = prog(lt, wAt[i] - 0.1, wAt[i] + 0.2);
        sty(el, 'color', mixc('#5c6679', i === 4 ? '#ffb27f' : '#f1f4f8', p));
      });
      const p15 = prog(lt, T.pg15 - 0.1, T.pg15 + 0.3);
      if (p15 > 0) sty(S.hw[3], 'color', mixc('#f1f4f8', '#ffc163', p15));
      const gl = bump(prog(lt, T.both - 0.05, T.both + 0.9));
      S.glows.forEach((g) => sty(g, 'opacity', gl.toFixed(3)));
    },
    isMoving(lt) {
      const S = ST.s10; if (!S) return false;
      const T = S.T;
      return within(lt, [[T.tH, T.tH + 0.6], [T.joined - 0.35, T.joined + 0.3]]);
    },
    sfx(sc) {
      const T = t10(sc);
      return [
        { t: 1.0, name: 'type', gain: 0.22 },
        { t: T.first + 0.1, name: 'type', gain: 0.24 },
        { t: T.ins - 0.1, name: 'type', gain: 0.24 },
        { t: T.dummy - 0.15, name: 'type', gain: 0.24 },
        { t: T.upd + 0.05, name: 'pop', gain: 0.3 },
        ...T.calls.map((c, i) => ({ t: c, name: i ? 'thud' : 'click', gain: i ? 0.2 : 0.32 })),
        { t: T.dead - 0.05, name: 'alert', gain: 0.24 },
        { t: T.tH, name: 'whoosh', gain: 0.34 },
        { t: T.joined - 0.3, name: 'whoosh', gain: 0.28 },
        { t: T.conc - 0.3, name: 'pop', gain: 0.28 },
        { t: T.both, name: 'chime', gain: 0.26 },
      ];
    },
  };

  // ================================================================== s11 — ON CONFLICT DO SELECT RETURNING
  function t11(sc) {
    const w = timer(sc, 9.28);
    const T = {
      doW: w(/^DO$/, 1.78),
      ret: w(/^RETURNING/, 2.26),
      gives: w(/^gives/, 3.06),
      no: w(/^Zero/i, 6.46),
      dummy: w(/^dummy/, 6.72),
      dead: w(/^dead$/, 8.10),
      S0: 0, SW: 0,
    };
    T.tN = Math.max(T.gives + 1, T.no - 0.32);
    return T;
  }
  window.SCENES.s11 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const body = `
        <div class="pgw" id="s11-n"><div class="pg p2-page">
          <div class="p-nums">
            <div class="p-nrow"><b style="color:#73BF69"><span>0</span></b><div><p class="l1">dead rows</p><p class="l2">the 8 KiB heap page stays clean</p></div></div>
            <div class="p-nrow"><b style="color:#5794F2"><span>0</span></b><div><p class="l1">WAL writes</p><p class="l2">no row rewritten to itself</p></div></div>
            <div class="p-nrow"><b style="color:#FF7A33"><span>1</span></b><div><p class="l1">atomic query</p><p class="l2">get-or-create in one statement</p></div></div>
          </div>
        </div></div>
        <div class="pgw" id="s11-af"><div class="pg p2-page">
          <div class="p-term p2-abs" style="left:48px;top:40px;width:1000px;height:392px">
            ${tab('get_or_create.sql', 'Postgres 19', 'green')}
            ${codeHTML([
              'insert into tags (name)',
              "values ('postgres')",
              'on conflict (name) do select',
              'returning',
              '  id,',
              '  name;',
            ], {
              id: 's11-c', size: 32, lh: 48, padT: 20, padL: 34, marks: { sel: { line: 2, text: 'do select', cls: 'kw-g' }, ret: { line: 3, text: 'returning' } },
            })}
          </div>
          <div class="p2-glass p2-res" id="s11-res" style="left:48px;top:452px;width:1000px;height:186px">
            <div class="p2-kick">Result · existing row returned</div>
            <pre><span class="hd"> id |   name</span><span class="sep">----+----------</span><span class="row">  1 | postgres</span></pre>
          </div>
          <div class="p2-glass p2-hc" id="s11-hc" style="left:1088px;top:40px;width:640px;height:598px">
            <div class="hh"><b>8 KiB Heap Page</b><span>tags · page 0</span></div>
            <div class="p2-tg" style="grid-template-columns:repeat(2,1fr)">${[1, 2, 3, 4].map((i) => tupleSlot(i, i === 1, false, 150)).join('')}</div>
            <div class="p2-stat">
              <div><span>dirtied</span><b>0</b></div>
              <div><span>Dead rows</span><b>0</b></div>
              <div><span>WAL</span><b>0 B</b></div>
            </div>
          </div>
          <i class="p-ring nodim green" id="s11-r"></i>
        </div></div>
        <div class="pgw" id="s11-bf" style="z-index:3"><div class="pg p2-page" style="background:var(--panel)">
          <div class="p-term p2-abs" style="left:48px;top:40px;width:1680px;height:598px">
            ${tab('get_or_create.sql', 'Postgres 18 or older', 'red')}
            ${codeHTML([
              'insert into tags (name)',
              "values ('postgres')",
              'on conflict (name)',
              'do update set name = excluded.name',
              'returning',
              '  id,',
              '  name;',
            ], {
              size: 42, lh: 70, padT: 22, padL: 44, marks: { old: { line: 3, text: 'do update set name = excluded.name', cls: 'old' } },
            })}
          </div>
        </div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Postgres 19: <em class="green">DO SELECT RETURNING.</em>',
        subHtml: 'True atomic get-or-create. No dummy update, no dead rows.',
        bodyHtml: body, withSweep: true,
      });
      const q = (s) => wrap.querySelector(s), qa = (s) => Array.from(wrap.querySelectorAll(s));
      const S = ST.s11 = {
        T: t11(sc), sh, bf: q('#s11-bf'), af: q('#s11-af'), n: q('#s11-n'), nIn: q('#s11-n .pg'),
        code: bindCode(wrap, '#s11-c'), r: q('#s11-r'), hc: q('#s11-hc'), stats: qa('#s11-hc .p2-stat > div'),
        resCard: q('#s11-res'), res: qa('#s11-res pre span'), resK: q('#s11-res .p2-kick'), rows: qa('#s11-n .p-nrow'), nums: qa('#s11-n .p-nrow > b span'),
        retCh: qa('#s11-c [data-m~="ret"]'),
      };
      withLayout(wrap, () => {
        measureCode(S.code);
        ringAt(S.r, markRect(S.code, 'sel', sh.lens), 10, -8);
      });
    },
    seek(lt) {
      const S = ST.s11; if (!S) return;
      const T = S.T;
      const cut = lt >= T.tN;
      // Start directly on Postgres 19 DO SELECT RETURNING (s10 already showed DO UPDATE for 26.9 s; avoids 0.2 s flash)
      K.updateSweep(S.sh.sweep, S.bf, 1);
      sty(S.bf, 'visibility', 'hidden');
      sty(S.bf, 'opacity', '0');
      sty(S.af, 'visibility', !cut ? '' : 'hidden');
      sty(S.af, 'opacity', (!cut ? easeOut(prog(lt, 0.05, 0.35)) : 0).toFixed(3));
      // DO SELECT is typed onto the existing ON CONFLICT line
      const ty0 = T.doW - 0.5, L = S.code.lines[2];
      setTyped(S.code, 2, 19 + (L.chars.length - 19) * prog(lt, ty0, ty0 + 0.55));
      const cx = S.code.padL + L.n * S.code.cw, cyy = S.code.padT + 2 * S.code.lh + (S.code.lh - S.code.size * 1.2) / 2;
      sty(S.code.caret, 'transform', `translate(${cx.toFixed(1)}px, ${cyy.toFixed(1)}px)`);
      sty(S.code.caret, 'opacity', lt < T.doW + 0.3 && ((lt >= ty0 && lt < ty0 + 0.55) || mod(lt, 1.06) < 0.56) ? 1 : 0);
      ringShow(S.r, prog(lt, T.doW + 0.1, T.doW + 0.45));
      const rp = prog(lt, T.ret - 0.05, T.ret + 0.3);
      S.retCh.forEach((c) => sty(c, 'color', mixc('#5794F2', '#73BF69', rp)));
      S.res.forEach((el, i) => { const p = easeOut(prog(lt, T.ret + 0.25 + i * 0.08, T.ret + 0.55 + i * 0.08)); show(el, p, 0, 1, (1 - p) * -10); });
      sty(S.resK, 'opacity', prog(lt, T.ret + 0.15, T.ret + 0.45).toFixed(3));
      rise(S.resCard, prog(lt, T.ret - 0.05, T.ret + 0.3), 14);
      S.stats.forEach((el, i) => pop(el, prog(lt, T.gives - 0.15 + i * 0.16, T.gives + 0.2 + i * 0.16)));
      sty(S.hc, 'borderColor', `rgba(115,191,105,${lerp(0.09, 0.5, prog(lt, T.gives, T.gives + 0.4)).toFixed(3)})`);
      // payoff: three numbers
      sty(S.n, 'visibility', cut ? '' : 'hidden');
      const np = easeOut(prog(lt, T.tN, T.tN + 0.34));
      show(S.nIn, cut ? np : 0, 0, lerp(1.04, 1, np));
      sty(S.nIn, 'transformOrigin', '50% 50%');
      S.rows.forEach((r, i) => { const p = easeOut(prog(lt, T.tN + 0.05 + i * 0.12, T.tN + 0.45 + i * 0.12)); show(r, p, (1 - p) * 26); });
      txt(S.nums[0], Math.round(lerp(5, 0, easeOut(prog(lt, T.tN + 0.08, T.tN + 0.5)))));
      txt(S.nums[1], Math.round(lerp(5, 0, easeOut(prog(lt, T.tN + 0.2, T.tN + 0.62)))));
      const pulse = (el, a) => sty(el, 'transform', `scale(${(1 + 0.16 * bump(prog(lt, a, a + 0.52))).toFixed(4)})`);
      pulse(S.nums[1], T.dummy); pulse(S.nums[0], T.dead); pulse(S.nums[2], T.tN + 0.5);
    },
    isMoving(lt) {
      const S = ST.s11; if (!S) return false;
      const T = S.T;
      return within(lt, [[T.S0, T.S0 + T.SW], [T.tN, T.tN + 0.5]]);
    },
    sfx(sc) {
      const T = t11(sc);
      return [
        { t: T.S0, name: 'whoosh', gain: 0.4 },
        { t: T.doW - 0.5, name: 'type', gain: 0.26 },
        { t: T.doW + 0.1, name: 'pop', gain: 0.3 },
        { t: T.gives - 0.15, name: 'tick', gain: 0.26 },
        { t: T.tN, name: 'thud', gain: 0.3 },
        { t: T.dummy, name: 'tick', gain: 0.3 },
        { t: T.dead, name: 'chime', gain: 0.3 },
      ];
    },
  };

  // ================================================================== s12 — window functions: IGNORE NULLS
  function t12(sc) {
    const w = timer(sc, 10.54);
    const last = w(/^LAST_VALUE/, 1.64), lag = w(/^LAG/, 2.68), lead = w(/^LEAD/, 3.20);
    return {
      fns: [last, last + 0.34, last + 0.68, lag, lead],
      ign: w(/^IGNORE/, 4.38),
      raw: w(/^raw/, 9.32),
      stays: w(/^without|^raw/i, 8.70),
      nul: w(/^non-null|^NULL[,.]?$/i, 6.44),
      comp: w(/^IGNORE/i, 4.38),
      carries: w(/^carrying|^forward/i, 5.62),
    };
  }
  window.SCENES.s12 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const FN = ['LAST_VALUE', 'FIRST_VALUE', 'NTH_VALUE', 'LAG', 'LEAD'];
      const RH = 116, Y0 = 54 + 64, yc = (i) => Y0 + RH * i + RH / 2;
      const nul = '<span class="p2-null"><b>NULL</b><i style="font-style:normal">&nbsp;· UNCHANGED</i></span>';
      const row = (ts, raw, filled, c) => `<div class="p2-tr" style="height:${RH}px"><span>${ts}</span><span>${raw}</span><span class="fv"${c ? ` style="color:${c}"` : ''}>${filled}</span></div>`;
      const arrow = (y0, y1) => `<path class="cf" d="M 628 ${y0} C 712 ${y0}, 712 ${y1}, 642 ${y1}" fill="none" stroke="#73BF69" stroke-width="3.5" stroke-linecap="round"/><polygon class="ah" points="626,${y1} 644,${y1 - 10} 644,${y1 + 10}" fill="#73BF69"/>`;
      const body = `
        <div class="pgw" id="s12-a"><div class="pg p2-page">
          <div class="p-term p2-abs" style="left:48px;top:36px;width:880px;height:494px">
            ${tab('fill_gaps.sql', 'Postgres 19', 'green')}
            ${codeHTML([
              'select',
              '  ts,',
              '  price as raw_price,',
              '  last_value(price) ignore nulls over (',
              '    order by ts',
              '  ) as filled_price',
              'from ticks;',
            ], {
              id: 's12-c', size: 30, lh: 56, marks: { ign: { line: 3, text: 'ignore nulls', cls: 'kw-o' } },
            })}
          </div>
          <div class="p2-fnbar" style="left:48px;top:560px">${FN.map((f) => `<span class="p2-fn">${f}</span>`).join('')}</div>
          <div class="p2-tbl" id="s12-t" style="left:968px;top:36px;width:760px;--cols:150px 300px 1fr">
            ${tab('ticks', '', '', '<span class="rnote" style="margin-left:auto">4 rows</span>')}
            <div class="p2-tr hd" style="height:64px"><span>ts</span><span>raw_price</span><span id="s12-fh">filled_price</span></div>
            ${row('10:00', '101.20', '101.20', '')}
            ${row('10:01', nul, '101.20', '#8fd486')}
            ${row('10:02', nul, '101.20', '#8fd486')}
            ${row('10:03', '102.45', '102.45', '')}
            <svg class="p2-carry" width="760" height="582" viewBox="0 0 760 582">${arrow(yc(0) + 8, yc(1))}${arrow(yc(1) + 10, yc(2))}</svg>
          </div>
          <i class="p-ring nodim" id="s12-r"></i>
        </div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Window functions: <em class="blue">IGNORE NULLS.</em>',
        subHtml: 'Carry the last non-null value forward without touching raw data.',
        bodyHtml: body,
      });
      const q = (s) => wrap.querySelector(s), qa = (s) => Array.from(wrap.querySelectorAll(s));
      const S = ST.s12 = {
        T: t12(sc), sh, in: q('#s12-a .pg'), code: bindCode(wrap, '#s12-c'), fns: qa('.p2-fn'), r: q('#s12-r'),
        fh: q('#s12-fh'), fv: qa('#s12-t .fv'), nulls: qa('#s12-t .p2-null'), paths: qa('#s12-t .cf'), heads: qa('#s12-t .ah'),
        lines: qa('#s12-c .ln'),
      };
      withLayout(wrap, () => {
        measureCode(S.code);
        ringAt(S.r, markRect(S.code, 'ign', sh.lens), 9, -6);
        S.sufW = S.nulls.map((b) => b.querySelector('i').getBoundingClientRect().width);
        S.len = S.paths.map((p) => p.getTotalLength());
        S.paths.forEach((p, i) => { p.style.strokeDasharray = `${S.len[i].toFixed(1)} ${(S.len[i] + 20).toFixed(1)}`; });
      });
    },
    seek(lt) {
      const S = ST.s12; if (!S) return;
      const T = S.T;
      const e = easeOut(prog(lt, 0.12, 0.55));
      show(S.in, e, (1 - e) * 18);
      S.lines.forEach((ln, i) => { const p = easeOut(prog(lt, 0.45 + i * 0.1, 0.8 + i * 0.1)); sty(ln, 'opacity', p.toFixed(3)); sty(ln, 'transform', `translateX(${((1 - p) * -12).toFixed(2)}px)`); });
      sty(S.code.caret, 'opacity', 0);
      // the five functions light up as they are named
      S.fns.forEach((el, i) => {
        const at = T.fns[i], p = prog(lt, at - 0.05, at + 0.22);
        const again = i === 0 ? bump(prog(lt, T.carries - 0.05, T.carries + 0.6)) : 0;
        sty(el, 'color', mixc('#5c6679', '#dce8ff', p));
        sty(el, 'borderColor', mixc('#232a39', '#5794F2', p));
        sty(el, 'backgroundColor', `rgba(87,148,242,${(0.15 * p + 0.14 * again).toFixed(3)})`);
        sty(el, 'transform', `scale(${(1 + 0.08 * bump(prog(lt, at - 0.05, at + 0.5)) + 0.07 * again).toFixed(4)})`);
      });
      const r1 = Math.min(prog(lt, T.ign - 0.1, T.ign + 0.25), 1 - prog(lt, T.raw - 0.2, T.raw + 0.1));
      const r2 = prog(lt, T.carries - 0.15, T.carries + 0.2);
      ringShow(S.r, Math.max(r1, r2));
      // raw data stays NULL
      S.nulls.forEach((b, i) => {
        const up = prog(lt, T.stays - 0.05 + i * 0.12, T.stays + 0.35 + i * 0.12);
        sty(b, 'clipPath', `inset(-2px ${((1 - easeOut(up)) * S.sufW[i]).toFixed(2)}px -2px -2px round 9px)`);
        sty(b, 'transform', `scale(${(1 + 0.1 * bump(prog(lt, T.nul - 0.05 + i * 0.12, T.nul + 0.5 + i * 0.12))).toFixed(4)})`);
      });
      // the computed column fills in, then carries 101.20 forward across the gap
      sty(S.fh, 'color', mixc('#7d8799', '#8fd486', prog(lt, T.comp - 0.05, T.comp + 0.3)));
      const own = (i, at) => { const p = easeOut(prog(lt, at, at + 0.35)); show(S.fv[i], p, (1 - p) * 10); };
      own(0, T.comp + 0.2); own(3, T.comp + 0.4);
      const c0 = T.carries + 0.05, seg = 0.55;
      S.paths.forEach((p, i) => {
        const a = c0 + i * (seg + 0.15), d = easeInOut(prog(lt, a, a + seg));
        sty(p, 'strokeDashoffset', (S.len[i] * (1 - d)).toFixed(2));
        sty(p, 'opacity', d > 0 ? 1 : 0);
        sty(S.heads[i], 'opacity', prog(d, 0.86, 1).toFixed(3));
        const vp = prog(lt, a + seg - 0.08, a + seg + 0.3);
        show(S.fv[i + 1], vp * 3, 0, lerp(0.8, 1, easeOutBack(vp)));
        sty(S.fv[i + 1], 'transformOrigin', '0 50%');
      });
    },
    isMoving() { return false; },
    sfx(sc) {
      const T = t12(sc);
      return [
        ...T.fns.map((t) => ({ t, name: 'tick', gain: 0.26 })),
        { t: T.ign, name: 'pop', gain: 0.3 },
        { t: T.nul, name: 'thud', gain: 0.2 },
        { t: T.comp + 0.2, name: 'pop', gain: 0.24 },
        { t: T.carries + 0.55, name: 'click', gain: 0.3 },
        { t: T.carries + 1.25, name: 'chime', gain: 0.28 },
      ];
    },
  };

  // ================================================================== s13 — COPY JSON, ON_ERROR SET_NULL, COPY TO partitioned, jsonpath
  function t13(sc) {
    const w = timer(sc, 15.161);
    const T = {
      copy0: w(/^COPY/, 0.68, 0),
      fmt: w(/^FORMAT/, 2.68),
      force: w(/^force_array/i, 3.96),
      onerr: w(/^ON_ERROR/, 3.54),
      dirty: w(/^bad/i, 4.82),
      nul: w(/^NULL[,.]?$/, 6.20),
      instead: w(/^instead/, 8.68),
      copyTo: w(/^COPY/, 10.82, 1),
      part: w(/^partition/, 11.5),
      tables: w(/^tables/, 11.94),
      plus2: w(/^plus/i, 10.2, 0),
      eight: w(/^eight/, 10.7),
      jp: w(/^jsonpath/, 11.1),
      methods: w(/^methods/, 11.9),
      SL: 0.45,
    };
    T.tB = T.onerr - 0.15;
    T.tC = Math.max(T.tB + 1.5, T.copyTo - 0.45);
    T.tD = Math.max(T.tC + 1.2, T.plus2 - 0.25);
    return T;
  }
  window.SCENES.s13 = {
    mount(wrap, sc) {
      wrap.classList.add('p2');
      const M = ['lower', 'upper', 'initcap', 'ltrim', 'rtrim', 'btrim', 'split_part', 'replace'];
      const jrow = (id, item) => `<span class="jp">{</span><span class="jk">"id"</span><span class="jp">:</span>${id}<span class="jp">,</span><span class="jk">"item"</span><span class="jp">:</span><span class="js">"${item}"</span><span class="jp">}</span>`;
      const TW = 740, kids = [['events_2026_q1', 20], ['events_2026_q2', 265], ['events_2026_q3', 510]];
      const body = `
        <div class="pgw" id="s13-p1"><div class="pg p2-page">
          <div class="p-term p2-abs" id="s13-t1" style="left:48px;top:40px;width:820px;height:372px">
            ${tab('psql', 'Postgres 19', 'green')}
            ${codeHTML(['copy events to stdout (', '  format json,', '  force_array', ');'], { id: 's13-c1', size: 38, lh: 66, padT: 30, padL: 34 })}
          </div>
          <div class="p2-glass p2-opt" id="s13-opt" style="left:48px;top:436px;width:820px;height:202px">
            <div class="o"><b>FORMAT JSON</b><span>one JSON object per row</span></div>
            <div class="o"><b>FORCE_ARRAY</b><span>wraps every row in one [ … ]</span></div>
          </div>
          <div class="p2-glass p2-out" id="s13-out" style="left:908px;top:40px;width:820px;height:598px">
            <div class="p2-kick">STDOUT</div>
            <div class="body">
              <pre class="txt" id="s13-txt">\n1\tbook\n2\tlamp\n3\tdesk</pre>
              <pre id="s13-json"><span class="fa">[</span>\n ${jrow(1, 'book')}\n<span class="fa">,</span>${jrow(2, 'lamp')}\n<span class="fa">,</span>${jrow(3, 'desk')}\n<span class="fa">]</span></pre>
            </div>
            <div class="foot"><span class="p2-badge green" id="s13-valid">✓ ONE VALID JSON ARRAY</span></div>
          </div>
        </div></div>
        <div class="pgw" id="s13-p2"><div class="pg p2-page">
          <div class="p-term p2-abs" style="left:48px;top:40px;width:820px;height:372px">
            ${tab('psql', 'Postgres 19', 'green')}
            ${codeHTML(['copy readings from stdin (', '  format csv,', '  on_error set_null', ');'], { id: 's13-c2', size: 38, lh: 66, padT: 30, padL: 34, marks: { oe: { line: 2, text: 'on_error set_null', cls: 'kw-o' } } })}
          </div>
          <div class="p2-glass p2-big" id="s13-ok" style="left:48px;top:436px;width:820px;height:202px">
            <b>COPY 3</b><span>✓ Dirty value becomes NULL · the load keeps going</span>
          </div>
          <div class="p2-tbl" id="s13-csv" style="left:908px;top:40px;width:820px;height:598px;--cols:240px 1fr">
            ${tab('readings.csv → TABLE readings')}
            <div class="p2-tr hd" style="height:64px"><span>id</span><span>temp</span></div>
            <div class="p2-tr dr" style="height:120px"><span>1</span><span>21.4</span></div>
            <div class="p2-tr dr" style="height:120px"><span>2</span><span class="p2-cellx"><span class="p2-null big" id="s13-bad">'bad'</span><span class="p2-null big ok" id="s13-nul">NULL</span></span></div>
            <div class="p2-tr dr" style="height:120px"><span>3</span><span>22.1</span></div>
            <div class="p2-ghost" id="s13-ghost"><span class="p2-badge red">BEFORE</span><s>ERROR: invalid input syntax for type numeric: "bad"</s></div>
          </div>
        </div></div>
        <div class="pgw" id="s13-p3"><div class="pg p2-page">
          <div class="p-term p2-abs" id="s13-old" style="left:48px;top:40px;width:900px;height:266px">
            ${tab('psql', 'Postgres 18', 'red')}
            ${codeHTML(['copy (', '  select *', '  from partitioned_events', ') to stdout;'], {
              id: 's13-c3o', size: 28, lh: 44, padT: 18, padL: 34,
              marks: { wa: { line: 0, text: '(', cls: 'old' }, wb: { line: 1, text: 'select *', cls: 'old' }, wc: { line: 2, text: 'from partitioned_events', cls: 'old' }, wd: { line: 3, text: ')', cls: 'old' } },
            })}
          </div>
          <div class="p-term p2-abs" id="s13-new" style="left:48px;top:330px;width:900px;height:176px">
            ${tab('psql', 'Postgres 19', 'green')}
            ${codeHTML(['copy partitioned_events to stdout;'], { id: 's13-c3', size: 38, lh: 64, padT: 28, padL: 34 })}
          </div>
          <div class="p2-okline" id="s13-good" style="left:52px;top:548px"><b>✓</b><span>Reads every partition directly · no SELECT wrapper</span></div>
          <div class="p2-glass" id="s13-tree" style="left:988px;top:40px;width:${TW}px;height:598px">
            <svg class="p2-tree" width="${TW}" height="598" viewBox="0 0 ${TW} 598">
              ${kids.map(([, x]) => `<path class="e1" d="M 370 150 C 370 200, ${x + 105} 190, ${x + 105} 246" fill="none" stroke="#2a3142" stroke-width="3"/>`).join('')}
              ${kids.map(([, x]) => `<path class="e2" d="M ${x + 105} 330 C ${x + 105} 390, 370 380, 370 442" fill="none" stroke="#2a3142" stroke-width="3"/>`).join('')}
            </svg>
            <div class="p2-pt" id="s13-root" style="left:200px;top:66px;width:340px;color:#dce8ff;border-color:rgba(87,148,242,.6)"><span>partitioned_events</span><small>PARTITIONED TABLE</small></div>
            ${kids.map(([k, x]) => `<div class="p2-pt kid" style="left:${x}px;top:246px;width:210px;font-size:21px"><span>${k}</span><small>PARTITION</small></div>`).join('')}
            <div class="p2-pt" id="s13-so" style="left:220px;top:442px;width:300px"><span>STDOUT</span><small>ALL ROWS</small></div>
          </div>
        </div></div>
        <div class="pgw" id="s13-p4"><div class="pg p2-page">
          <div class="p2-abs" style="left:48px;top:40px;width:1680px">
            <div class="p2-jph" id="s13-jph"><b>jsonpath</b><span><em id="s13-eight">8</em> new string methods</span></div>
            <div class="p2-mgrid">${M.map((m) => `<div class="p2-m"><span><b>.${m}</b><i>()</i></span></div>`).join('')}</div>
          </div>
          <div class="p-term p2-abs" id="s13-t4" style="left:48px;top:414px;width:1680px;height:224px">
            ${tab('psql', 'Postgres 19', 'green')}
            ${codeHTML([`select jsonb_path_query('"  pOSTGRES  "', '$.btrim().initcap()');`, '-- result: "Postgres"'], { id: 's13-c4', size: 34, lh: 60, padT: 24, padL: 34 })}
          </div>
        </div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'COPY &amp; jsonpath: <em>less glue code.</em>',
        subHtml: 'JSON arrays out, dirty CSV in, partitioned COPY TO, and 8 string methods.',
        bodyHtml: body,
      });
      const q = (s) => wrap.querySelector(s), qa = (s) => Array.from(wrap.querySelectorAll(s));
      const S = ST.s13 = {
        T: t13(sc), sh, pgs: [q('#s13-p1'), q('#s13-p2'), q('#s13-p3'), q('#s13-p4')],
        t1: q('#s13-t1'), opt: q('#s13-opt'), opts: qa('#s13-opt .o'), out: q('#s13-out'), valid: q('#s13-valid'),
        c1: bindCode(wrap, '#s13-c1'), c2: bindCode(wrap, '#s13-c2'), c3: bindCode(wrap, '#s13-c3'), c4: bindCode(wrap, '#s13-c4'),
        txtL: q('#s13-txt'), json: q('#s13-json'), fa: qa('#s13-json .fa'),
        ok: q('#s13-ok'), rows: qa('#s13-csv .dr'), bad: q('#s13-bad'), nul: q('#s13-nul'), ghost: q('#s13-ghost'),
        old: q('#s13-old'), oldW: qa('#s13-c3o .tc.old'), good: q('#s13-good'), root: q('#s13-root'), kids: qa('#s13-tree .kid'), so: q('#s13-so'),
        e1: qa('#s13-tree .e1'), e2: qa('#s13-tree .e2'),
        jph: q('#s13-jph'), eight: q('#s13-eight'), ms: qa('.p2-m'),
      };
      withLayout(wrap, () => {
        [S.c1, S.c2, S.c3, S.c4].forEach(measureCode);
        S.len1 = S.e1.map((p) => p.getTotalLength());
        S.len2 = S.e2.map((p) => p.getTotalLength());
        [...S.e1, ...S.e2].forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L.toFixed(1)} ${(L + 20).toFixed(1)}`; });
      });
    },
    seek(lt) {
      const S = ST.s13; if (!S) return;
      const T = S.T;
      setPages(S.pgs, easeInOut(prog(lt, T.tB, T.tB + T.SL)) + easeInOut(prog(lt, T.tC, T.tC + T.SL)) + easeInOut(prog(lt, T.tD, T.tD + T.SL)));
      // beat 1: FORMAT JSON + FORCE_ARRAY
      rise(S.t1, prog(lt, 0.12, 0.55), 18);
      rise(S.out, prog(lt, 0.3, 0.8), 18);
      rise(S.opt, prog(lt, 0.45, 0.95), 18);
      runTyping(S.c1, [
        { li: 0, a: T.copy0 - 0.1, b: T.copy0 + 0.8 }, { li: 3, a: T.copy0 + 0.8, b: T.copy0 + 0.8, noCaret: true },
        { li: 1, a: T.fmt - 0.4, b: T.fmt + 0.2 }, { li: 2, a: T.force - 0.4, b: T.force + 0.15 },
      ], lt, lt < T.tB + T.SL);
      const optAt = [T.fmt, T.force];
      S.opts.forEach((o, i) => {
        const p = prog(lt, optAt[i] - 0.1, optAt[i] + 0.25);
        lightChip(o.querySelector('b'), p, '255,122,51', '#ffd2b8');
        sty(o.querySelector('span'), 'color', mixc('#5c6679', '#e9edf3', p));
      });
      const txP = prog(lt, T.copy0 + 0.8, T.copy0 + 1.1), jsonP = prog(lt, T.fmt + 0.15, T.fmt + 0.45);
      sty(S.txtL, 'opacity', (txP * (1 - jsonP)).toFixed(3));
      sty(S.json, 'opacity', jsonP.toFixed(3));
      S.fa.forEach((el, i) => {
        const p = prog(lt, T.force + 0.15 + i * 0.06, T.force + 0.4 + i * 0.06);
        sty(el, 'opacity', clamp(p * 2).toFixed(3));
        sty(el, 'transform', `scale(${lerp(1.7, 1, easeOut(p)).toFixed(4)})`);
      });
      pop(S.valid, prog(lt, T.force + 0.45, T.force + 0.8));
      // beat 2: ON_ERROR SET_NULL keeps the load alive
      runTyping(S.c2, [{ li: 2, a: T.onerr - 0.1, b: T.onerr + 0.75 }], lt, lt > T.tB && lt < T.tC + T.SL);
      const rt = [T.onerr + 0.85, T.dirty - 0.1, T.dirty + 0.5];
      S.rows.forEach((r, i) => rise(r, prog(lt, rt[i], rt[i] + 0.3), 14));
      const fl = easeInOut(prog(lt, T.nul - 0.12, T.nul + 0.26));
      const sk = prog(lt, T.dirty + 0.05, T.dirty + 0.5);
      show(S.bad, 1 - fl, -14 * fl, 1, Math.sin(sk * Math.PI * 5) * 5 * (1 - sk));
      show(S.nul, fl, 14 * (1 - fl), 1 + 0.1 * bump(prog(lt, T.nul + 0.2, T.nul + 0.7)));
      rise(S.ghost, prog(lt, T.instead - 0.1, T.instead + 0.3), 10);
      const kp = prog(lt, T.nul + 0.35, T.nul + 0.75);
      show(S.ok, clamp(kp * 2.5), (1 - easeOut(kp)) * 14);
      // beat 3: COPY TO straight from a partitioned table
      sty(S.old, 'opacity', lerp(1, 0.55, prog(lt, T.copyTo - 0.1, T.copyTo + 0.4)).toFixed(3));
      const wp = prog(lt, T.tC + T.SL, T.tC + T.SL + 0.3);
      S.oldW.forEach((c) => sty(c, 'textDecoration', wp > 0.5 ? 'line-through' : 'none'));
      runTyping(S.c3, [{ li: 0, a: T.copyTo - 0.1, b: T.copyTo + 0.6 }], lt, lt > T.tC && lt < T.tD + T.SL);
      const tr = prog(lt, T.part - 0.1, T.part + 0.6);
      S.e1.forEach((p, i) => {
        const d = easeInOut(prog(tr, i * 0.15, 0.55 + i * 0.15));
        sty(p, 'strokeDashoffset', (S.len1[i] * (1 - d)).toFixed(2));
        sty(p, 'stroke', mixc('#2a3142', '#5794F2', d));
      });
      S.kids.forEach((k, i) => lightChip(k, prog(tr, 0.4 + i * 0.15, 0.7 + i * 0.15), '87,148,242', '#dce8ff'));
      const tr2 = prog(lt, T.tables - 0.1, T.tables + 0.45);
      S.e2.forEach((p, i) => {
        const d = easeInOut(prog(tr2, i * 0.12, 0.6 + i * 0.12));
        sty(p, 'strokeDashoffset', (S.len2[i] * (1 - d)).toFixed(2));
        sty(p, 'stroke', mixc('#2a3142', '#73BF69', d));
      });
      lightChip(S.so, prog(tr2, 0.7, 1), '115,191,105', '#e6f7e2');
      const gp = prog(lt, T.tables + 0.1, T.tables + 0.45);
      show(S.good, clamp(gp * 2.5), (1 - easeOut(gp)) * 10);
      // beat 4: the eight jsonpath string methods
      const hp = easeOut(prog(lt, T.tD + 0.3, T.tD + 0.7));
      show(S.jph, hp, (1 - hp) * 16);
      sty(S.eight, 'transform', `scale(${(1 + 0.35 * bump(prog(lt, T.eight - 0.05, T.eight + 0.55))).toFixed(4)})`);
      S.ms.forEach((el, i) => {
        const a = T.eight - 0.25 + i * 0.07, p = prog(lt, a, a + 0.3);
        const lc = T.methods - 0.25 + i * 0.05, l = bump(prog(lt, lc, lc + 0.6));
        show(el, p * 3, (1 - easeOut(p)) * 18, lerp(0.9, 1, easeOutBack(p)) * (1 + 0.05 * l));
        sty(el, 'borderColor', mixc('#232a39', '#5794F2', Math.max(l, 0.35 * prog(lt, a + 0.3, a + 0.6))));
        sty(el, 'backgroundColor', mixc('#0d1119', '#13233f', l));
      });
      runTyping(S.c4, [{ li: 0, a: T.tD + 0.3, b: T.jp + 0.2 }, { li: 1, a: T.jp + 0.25, b: T.jp + 0.55, noCaret: true }], lt, lt > T.tD + T.SL);
    },
    isMoving(lt) {
      const S = ST.s13; if (!S) return false;
      const T = S.T;
      return within(lt, [[T.tB, T.tB + T.SL], [T.tC, T.tC + T.SL], [T.tD, T.tD + T.SL]]);
    },
    sfx(sc) {
      const T = t13(sc);
      return [
        { t: T.copy0 - 0.1, name: 'type', gain: 0.24 },
        { t: T.fmt - 0.4, name: 'type', gain: 0.22 },
        { t: T.force + 0.15, name: 'pop', gain: 0.3 },
        { t: T.tB, name: 'whoosh', gain: 0.32 },
        { t: T.onerr - 0.1, name: 'type', gain: 0.22 },
        { t: T.dirty + 0.05, name: 'alert', gain: 0.22 },
        { t: T.nul - 0.1, name: 'click', gain: 0.32 },
        { t: T.tC, name: 'whoosh', gain: 0.32 },
        { t: T.copyTo - 0.1, name: 'type', gain: 0.22 },
        { t: T.tables, name: 'chime', gain: 0.24 },
        { t: T.tD, name: 'whoosh', gain: 0.28 },
        { t: T.eight, name: 'pop', gain: 0.3 },
        { t: T.methods - 0.25, name: 'tick', gain: 0.26 },
      ];
    },
  };
})();
