// Postgres 19 v8 — Lens Edition, part 3: scenes s14..s20
// (3 rakes gone, scale ceiling removed, observability, ASH/AAS & gaps.wait.events)
// Every scene is a pure function of time: seek(lt) fully determines what is on screen.
(function () {
  'use strict';
  const S = (window.SCENES = window.SCENES || {});
  const K = window.PRISM;
  const { clamp, prog, easeOut, easeInOut, easeOutBack, lerp, esc } = K;
  const W = 1776, H = 678;

  // ------------------------------------------------------------------ shared CSS (scoped with s3-)
  const css = document.createElement('style');
  css.textContent = `
  .s3-a { position: absolute; }
  .s3-bt { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
  .s3-layer { position: absolute; inset: 0; background: var(--panel); }
  .s3-kick { font: 700 20px/1 var(--sans); letter-spacing: .14em; text-transform: uppercase; color: var(--ink-faint); white-space: nowrap; }
  .s3-kick.red { color: #ff8d9a; } .s3-kick.green { color: #8fd486; } .s3-kick.blue { color: #8fb8ff; } .s3-kick.orange { color: #ffa46b; }
  .s3-card { position: absolute; border-radius: 20px;
    background: linear-gradient(158deg, #151a26 0%, #0d1018 55%, #090b11 100%);
    border: 1.5px solid rgba(255,255,255,.09);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 24px 60px rgba(0,0,0,.45); }
  .s3-card.red { border-color: rgba(242,73,92,.55); }
  .s3-card.green { border-color: rgba(115,191,105,.55); }
  .s3-chip { display: inline-flex; align-items: center; gap: 10px; height: 42px; padding: 0 18px; border-radius: 999px;
    font: 700 20px/1 var(--mono); letter-spacing: .04em; white-space: nowrap; border: 1.5px solid #2a3142; color: #aeb7c7; background: rgba(255,255,255,.03); }
  .s3-chip.red { border-color: rgba(242,73,92,.8); background: rgba(242,73,92,.13); color: #ff8d9a; box-shadow: 0 0 22px rgba(242,73,92,.18); }
  .s3-chip.green { border-color: rgba(115,191,105,.8); background: rgba(115,191,105,.13); color: #9be08f; box-shadow: 0 0 22px rgba(115,191,105,.18); }
  .s3-chip.blue { border-color: rgba(87,148,242,.8); background: rgba(87,148,242,.13); color: #9cc0ff; }
  .s3-chip.orange { border-color: rgba(255,122,51,.8); background: rgba(255,122,51,.13); color: #ffa46b; }
  .s3-mono { font-family: var(--mono); font-variant-ligatures: none; letter-spacing: -.02em; }
  .s3-faint { color: var(--ink-faint); }
  .s3-soft { color: var(--ink-soft); }
  .s3-hl { position: relative; }
  .s3-hl > .p-ring { left: -10px; top: -4px; right: -10px; bottom: -4px; }
  .s3-type { display: inline-block; overflow: hidden; vertical-align: bottom; white-space: pre; }
  .s3-caret { display: inline-block; width: .55em; height: 1.05em; margin-left: 2px; vertical-align: -0.16em; background: #f6f7f9; border-radius: 2px; }
  .p-pill.c { --px: calc(50% - 8px); }
  .s3-pane { position: absolute; overflow: hidden; }
  `;
  document.head.appendChild(css);

  // ------------------------------------------------------------------ helpers
  const $ = (r, s) => r.querySelector(s);
  const $$ = (r, s) => Array.from(r.querySelectorAll(s));
  const sty = (el, k, v) => { if (!el) return; v = String(v); if (el['__' + k] !== v) { el['__' + k] = v; el.style[k] = v; } };
  const txt = (el, v) => { v = String(v); if (el.__t !== v) { el.__t = v; el.textContent = v; } };
  const att = (el, k, v) => { v = String(v); if (el['__a' + k] !== v) { el['__a' + k] = v; el.setAttribute(k, v); } };
  const fin = (lt, t, d = 0.45) => easeOut(prog(lt, t, t + d));
  const fout = (lt, t, d = 0.3) => 1 - easeInOut(prog(lt, t, t + d));
  const win = (lt, a, b, din = 0.45, dout = 0.3) => Math.min(fin(lt, a, din), fout(lt, b, dout));
  // fade/rise reveal
  function rise(el, p, dy = 16, dx = 0, s0 = 1) {
    if (!el) return;
    sty(el, 'opacity', p.toFixed(3));
    sty(el, 'visibility', p <= 0.001 ? 'hidden' : 'visible');
    const s = lerp(s0, 1, p);
    sty(el, 'transform', `translate(${((1 - p) * dx).toFixed(2)}px, ${((1 - p) * dy).toFixed(2)}px)${s0 !== 1 ? ` scale(${s.toFixed(4)})` : ''}`);
  }
  // pills: p in 0..1; centered pills use translateX(-50%)
  function pill(el, p, centered = true) {
    if (!el) return;
    const s = lerp(0.86, 1, easeOutBack(p));
    sty(el, 'opacity', clamp(p * 1.4).toFixed(3));
    sty(el, 'visibility', p <= 0.001 ? 'hidden' : 'visible');
    sty(el, 'transform', `${centered ? 'translateX(-50%) ' : ''}scale(${s.toFixed(4)})`);
  }
  function ring(el, p, s0 = 1.06) {
    if (!el) return;
    sty(el, 'opacity', p.toFixed(3));
    sty(el, 'visibility', p <= 0.001 ? 'hidden' : 'visible');
    sty(el, 'transform', `scale(${lerp(s0, 1, easeOut(p)).toFixed(4)})`);
  }
  // horizontal beat slide: a leaves to the left, b arrives from the right
  function slidePair(a, b, p) {
    const e = easeInOut(p);
    if (a) { sty(a, 'transform', `translateX(${(-W * e).toFixed(2)}px)`); sty(a, 'visibility', e >= 1 ? 'hidden' : 'visible'); }
    if (b) { sty(b, 'transform', `translateX(${(W * (1 - e)).toFixed(2)}px)`); sty(b, 'visibility', e <= 0 ? 'hidden' : 'visible'); }
  }
  // set beat panels given ordered switch times (each slide lasts dur)
  function beats(panels, starts, lt, dur = 0.75) {
    let idx = 0;
    for (let i = 0; i < starts.length; i++) if (lt >= starts[i]) idx = i + 1;
    panels.forEach((p, i) => { if (i !== idx && i !== idx - 1) { sty(p, 'visibility', 'hidden'); sty(p, 'transform', `translateX(${W}px)`); } });
    if (idx === 0) { sty(panels[0], 'visibility', 'visible'); sty(panels[0], 'transform', 'translateX(0px)'); return; }
    slidePair(panels[idx - 1], panels[idx], prog(lt, starts[idx - 1], starts[idx - 1] + dur));
  }
  const inWin = (lt, wins) => wins.some(([a, b]) => lt >= a && lt <= b);
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, x) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(x)))).join(',')})`; };
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // memoized narration-synced times per scene
  const TT = {};
  const times = (sc, fn) => TT[sc.id] || (TT[sc.id] = fn((rx, fb, nth = 0) => K.wordTime(sc, rx, fb, nth)));
  // a typed line: full highlighted HTML revealed by ch-width
  const typeSpan = (html, n) => `<span class="s3-type" data-n="${n}" style="width:0ch">${html}</span>`;
  function typeSet(el, p) { const n = +el.dataset.n; sty(el, 'width', `${Math.round(n * clamp(p))}ch`); }
  const kw = s => `<span class="kw">${s}</span>`;
  const tabbar = (name, tag = '', tagCls = '') => `<div class="p-tabbar"><i class="dot r"></i><i class="dot y"></i><i class="dot g"></i><b>${name}</b>${tag ? `<span class="rtag ${tagCls}">${tag}</span>` : ''}</div>`;
  function setImg(img, z, x, y) { sty(img, 'transform', `translate(${(-x).toFixed(2)}px, ${(-y).toFixed(2)}px) scale(${z.toFixed(4)})`); }

  // ==================================================================================
  // s14 — Rake #1: jit = off by default
  // Grafana-style latency panel: organic noisy OLTP baseline + jagged LLVM compile spikes (jit = on),
  // then a prism sweep to the same workload with jit = off. Linear Y axis from 0, explicit ms units.
  // ==================================================================================
  {
    const N = 120, X0 = 150, X1 = 1076, YT = 92, YB = 512, VMAX = 90;
    const xOf = i => X0 + (X1 - X0) * i / (N - 1);
    const yOf = v => YB - (YB - YT) * v / VMAX;
    // deterministic PRNG (mulberry32) -> every frame is reproducible
    const rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    // autocorrelated drift + white jitter, rescaled to exactly [lo, hi] ms
    function noisy(seed, lo, hi) {
      const r = rng(seed), raw = [];
      let ar = 0;
      for (let i = 0; i < N; i++) { ar = 0.5 * ar + (r() - 0.5); raw.push(0.7 * ar + 1.7 * (r() - 0.5)); }
      const mn = Math.min(...raw), mx = Math.max(...raw);
      return raw.map(v => lo + (hi - lo) * (v - mn) / (mx - mn));
    }
    // LLVM compile spikes: [sample, peak ms, optional jagged shoulder ms on the next sample]
    const SPK = [[7, 62], [19, 48, 14], [26, 74], [41, 86, 33], [52, 57], [63, 79, 47], [71, 46], [84, 68, 21], [97, 81], [108, 53, 9], [115, 66]];
    const ON = noisy(19, 1.6, 2.8);
    SPK.forEach(([i, v, sh]) => { ON[i] = v; if (sh) ON[i + 1] = sh; });
    const OFF = noisy(77, 1.6, 2.6);
    const PMAX = [], PMIN = [];
    ON.forEach((v, i) => { PMAX[i] = Math.max(v, i ? PMAX[i - 1] : v); PMIN[i] = Math.min(v, i ? PMIN[i - 1] : v); });
    const TOP = SPK.reduce((a, b) => (b[1] > a[1] ? b : a));
    const ms = v => `${v >= 10 ? v.toFixed(0) : v.toFixed(1)} ms`;
    const pts = a => a.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
    const T14 = sc => times(sc, w => ({
      jit: w(/^JIT/i, 0.34, 1), llvm: w(/^LLVM/i, 0.41), spikes: w(/^spikes/i, 0.63),
      rule: w(/^PostgresAI/i, 0.70) - 0.3, click: w(/^off\b/i, 0.76, 1),        // "we turned JIT off on every production server"
      now: w(/^19/i, 0.89, 1) - 0.35, ships: w(/^off\b/i, 0.92, 2), opt: w(/^box/i, 0.935), hooray: w(/^Hooray/i, 0.97),
    }));
    function chart(on) {
      const data = on ? ON : OFF, P = pts(data), id = on ? 's14on' : 's14off';
      const grid = [0, 30, 60, 90].map(v => `<line x1="${X0}" x2="${X1}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="${v ? '#1a2030' : '#3a4559'}" stroke-width="${v ? 1.5 : 2}"/>
        <text x="${X0 - 16}" y="${yOf(v) + 7}" text-anchor="end" font-family="JetBrains Mono" font-size="20" fill="#7d8799">${v} ms</text>`).join('');
      const clock = ['10:00', '10:05', '10:10', '10:15', '10:20', '10:25', '10:30'].map((t, k) =>
        `<text x="${(X0 + (X1 - X0) * k / 6).toFixed(1)}" y="${YB + 34}" text-anchor="middle" font-family="JetBrains Mono" font-size="20" fill="#5d6779">${t}</text>`).join('');
      const stroke = on
        ? `<stop offset="0" stop-color="#5794F2"/><stop offset=".08" stop-color="#5794F2"/><stop offset=".36" stop-color="#F2495C"/><stop offset="1" stop-color="#F2495C"/>`
        : `<stop offset="0" stop-color="#73BF69"/><stop offset="1" stop-color="#73BF69"/>`;
      const fill = on
        ? `<stop offset="0" stop-color="#5794F2" stop-opacity=".05"/><stop offset=".3" stop-color="#F2495C" stop-opacity=".12"/><stop offset="1" stop-color="#F2495C" stop-opacity=".30"/>`
        : `<stop offset="0" stop-color="#73BF69" stop-opacity=".10"/><stop offset="1" stop-color="#73BF69" stop-opacity=".30"/>`;
      return `<svg class="s3-a" style="left:0;top:0" width="1124" height="606" viewBox="0 0 1124 606">
        <defs>
          <linearGradient id="${id}_s" gradientUnits="userSpaceOnUse" x1="0" y1="${YB}" x2="0" y2="${YT}">${stroke}</linearGradient>
          <linearGradient id="${id}_f" gradientUnits="userSpaceOnUse" x1="0" y1="${YB}" x2="0" y2="${YT}">${fill}</linearGradient>
          ${on ? `<clipPath id="s14clip"><rect class="clip" x="0" y="0" width="0" height="606"/></clipPath>` : ''}
        </defs>
        ${grid}${clock}
        <text transform="translate(42 ${(YT + YB) / 2}) rotate(-90)" text-anchor="middle" font-family="Inter" font-weight="600" font-size="21" fill="#9aa6b8">Latency (ms)</text>
        <g ${on ? 'clip-path="url(#s14clip)"' : ''}>
          <polygon points="${X0},${YB} ${P} ${X1},${YB}" fill="url(#${id}_f)"/>
          ${on ? `<polyline points="${P}" fill="none" stroke="url(#${id}_s)" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" opacity=".2"/>` : ''}
          <polyline points="${P}" fill="none" stroke="url(#${id}_s)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
        </g>
        ${on ? `<circle class="head" r="6" fill="#fff"/>
        <g class="call" opacity="0"><circle cx="${xOf(TOP[0]).toFixed(1)}" cy="${yOf(TOP[1]).toFixed(1)}" r="6" fill="none" stroke="#fff" stroke-width="2.5"/>
          <text x="${(xOf(TOP[0]) + 20).toFixed(1)}" y="${(yOf(TOP[1]) + 8).toFixed(1)}" font-family="JetBrains Mono" font-weight="700" font-size="22" fill="#ff8d9a">${ms(TOP[1])}<tspan fill="#c0c9d8" font-weight="500"> · LLVM JIT compile</tspan></text></g>` : ''}
      </svg>`;
    }
    const legend = on => `<div class="s3-a" style="left:${X0}px;top:566px;display:flex;align-items:center;gap:14px;font:500 20px/1 var(--mono);color:#7d8799;white-space:nowrap">
        <i style="flex:none;width:26px;height:4px;border-radius:2px;background:${on ? '#5794F2' : '#73BF69'}"></i><span style="color:#c0c9d8">query latency</span>
        <span style="margin-left:22px">min <b class="s14-mn" style="color:#dfe4ec">${ms(Math.min(...(on ? ON : OFF)))}</b></span>
        <span style="margin-left:22px">max <b class="s14-mx" style="display:inline-block;transform-origin:0 60%;color:${on ? '#ff8d9a' : '#9be08f'}">${ms(Math.max(...(on ? ON : OFF)))}</b></span></div>`;
    const panel = on => `<div class="s3-layer ${on ? 's14-before' : 's14-after'}">
          <div class="s3-card" style="left:36px;top:36px;width:1124px;height:606px">
            ${chart(on)}
            <div class="s3-kick s3-a" style="left:36px;top:30px">OLTP query latency · linear, from 0</div>
            <div class="s3-a ${on ? 's14-on' : 's14-off'}" style="right:28px;top:18px"><span class="s3-chip ${on ? 'red' : 'green'}">${on ? 'jit = on · PG 12–18 default' : 'jit = off · same workload'}</span></div>
            ${legend(on)}
            ${on ? '' : `<div class="s3-a s14-calm" style="left:${X0}px;width:${X1 - X0}px;top:214px;text-align:center">
              <div style="font:800 48px/1 var(--sans);letter-spacing:-.03em;color:#e9edf3">Zero LLVM compile spikes</div>
              <div style="margin-top:20px;font:500 24px/1 var(--mono);color:#9be08f">steady ${Math.min(...OFF).toFixed(1)}–${ms(Math.max(...OFF))} · same workload</div></div>`}
          </div></div>`;
    // setting card: plain-English tag "LLVM expression compilation · off for OLTP, opt-in for analytics" (two crisp lines)
    const JIT_TAG = ['LLVM expression compilation', 'off for OLTP, opt-in for analytics'];
    const TOG_H = 272, TRACK_Y = 66, LOW_Y = 36 + TOG_H + 26, LOW_H = 642 - LOW_Y;
    S.s14 = {
      mount(wrap) {
        const body = `
          ${panel(false)}${panel(true)}
          <div class="s3-card s14-tog" style="left:1196px;top:36px;width:544px;height:${TOG_H}px;z-index:3">
            <div class="s3-kick s3-a" style="left:32px;top:28px">Setting</div>
            <div class="s3-a s3-mono" style="left:30px;top:${TRACK_Y + 2}px;font:700 56px/1 var(--mono);color:#e9edf3;white-space:nowrap">jit = <span class="s14-val" style="color:#F2495C">on</span></div>
            <div class="s3-a s14-track" style="left:378px;top:${TRACK_Y}px;width:132px;height:68px;border-radius:34px;border:2px solid #F2495C;background:rgba(242,73,92,.22)">
              <i class="s14-knob" style="position:absolute;left:4px;top:4px;width:56px;height:56px;border-radius:50%;background:#f6f7f9;box-shadow:0 4px 12px rgba(0,0,0,.5)"></i>
            </div>
            <div class="s3-a s14-tag" style="left:32px;top:152px;font:500 21px/1.32 var(--sans);letter-spacing:-.005em;white-space:nowrap">
              <div style="font-weight:700;color:#dfe4ec">${JIT_TAG[0]}</div>
              <div style="color:#9aa6b8">${JIT_TAG[1]}</div>
            </div>
            <div class="s3-a s14-st" style="left:32px;top:224px;font:600 24px/1.2 var(--sans);color:#ff8d9a;white-space:nowrap">PG 12–18 default</div>
          </div>
          <div class="s3-card green s14-rule" style="left:1196px;top:${LOW_Y}px;width:544px;height:${LOW_H}px;z-index:3">
            <div class="s3-kick orange s3-a" style="left:32px;top:36px">PostgresAI production rule</div>
            <div class="s3-a s3-mono" style="left:30px;top:102px;font:800 72px/1 var(--mono);color:#8fd486;white-space:nowrap">jit = off</div>
            <div class="s3-a" style="left:32px;top:212px;font:700 34px/1.1 var(--sans);color:#e9edf3;white-space:nowrap">on every instance</div>
          </div>
          <div class="s3-card s14-rk" style="left:1196px;top:${LOW_Y}px;width:544px;height:${LOW_H}px;z-index:3">
            <div class="s3-kick orange s3-a" style="left:32px;top:28px">Rake #1 · JIT on OLTP</div>
            <div class="s3-a" style="left:92px;top:36px">${K.makePrismRakeSVG('s14rake', 360, 205)}</div>
          </div>
          <div class="p-pill c s14-pill" style="left:1468px;top:584px">Hooray · OLTP rake gone</div>`;
        const r = K.mountShell(wrap, {
          h1Html: 'Production rake removed: <em class="green">jit = off.</em>',
          subHtml: 'Off out of the box in Postgres 19. Analytics clusters can still opt in.',
          bodyHtml: body, withSweep: true, withCursor: true,
        });
        wrap.__r = {
          ...r, before: $(wrap, '.s14-before'), clip: $(wrap, '.clip'), head: $(wrap, '.head'), call: $(wrap, '.call'),
          mn: $(wrap, '.s14-before .s14-mn'), mx: $(wrap, '.s14-before .s14-mx'), on: $(wrap, '.s14-on'), calm: $(wrap, '.s14-calm'),
          tog: $(wrap, '.s14-tog'), tag: $(wrap, '.s14-tag'), val: $(wrap, '.s14-val'), track: $(wrap, '.s14-track'), knob: $(wrap, '.s14-knob'), st: $(wrap, '.s14-st'),
          rule: $(wrap, '.s14-rule'), rk: $(wrap, '.s14-rk'), rake: $(wrap, '#s14rake'), pill: $(wrap, '.s14-pill'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T14(sc);
        // live trace: constant-speed monitor sweep, finished as the narrator names JIT
        const rp = clamp((lt - 0.5) / (Math.max(4, T.jit) - 0.5));
        const xr = lerp(X0, X1 + 6, rp);
        att(r.clip, 'width', xr.toFixed(2));
        const hi = clamp((xr - X0) / (X1 - X0)) * (N - 1), i0 = Math.floor(hi), i1 = Math.min(N - 1, i0 + 1);
        att(r.head, 'cx', Math.min(xr, X1).toFixed(1));
        att(r.head, 'cy', yOf(lerp(ON[i0], ON[i1], hi - i0)).toFixed(1));
        att(r.head, 'opacity', rp > 0 && rp < 1 ? 1 : 0);
        txt(r.mn, ms(PMIN[i0])); txt(r.mx, ms(PMAX[i0]));                   // legend stats follow the revealed window
        sty(r.mx, 'transform', `scale(${(1 + 0.16 * Math.sin(Math.PI * prog(lt, T.spikes, T.spikes + 0.6))).toFixed(4)})`);
        att(r.call, 'opacity', fin(lt, T.llvm, 0.45).toFixed(3));
        rise(r.on, fin(lt, 1.0, 0.5), 8);
        // toggle card
        rise(r.tog, fin(lt, 0.9, 0.5), 18);
        rise(r.tag, fin(lt, 1.5, 0.5), 8);
        const ko = easeInOut(prog(lt, T.click, T.click + 0.25));          // on -> off
        sty(r.knob, 'transform', `translateX(${((1 - ko) * 68).toFixed(2)}px)`);
        sty(r.track, 'borderColor', mix('#F2495C', '#73BF69', ko));
        sty(r.track, 'background', ko > 0.5 ? 'rgba(115,191,105,.22)' : 'rgba(242,73,92,.22)');
        txt(r.val, ko > 0.5 ? 'off' : 'on');
        sty(r.val, 'color', ko > 0.5 ? '#73BF69' : '#F2495C');
        txt(r.st, lt < T.click ? 'PG 12–18 default' : lt < T.now ? 'off on every PostgresAI instance' : lt < T.opt ? 'off by default in Postgres 19' : 'analytics can opt in: SET jit = on');
        sty(r.st, 'color', lt < T.click ? '#ff8d9a' : '#9be08f');
        // cursor glides to the knob and clicks
        const kx = 1196 + 378 + 4 + 28 + 68, ky = 36 + TRACK_Y + 4 + 28;
        const cm = easeInOut(prog(lt, T.click - 1.25, T.click - 0.08));
        const co = Math.min(fin(lt, T.click - 1.35, 0.25), fout(lt, T.click + 0.85, 0.3));
        K.updateCursor(r.cursor, lerp(820, kx, cm), lerp(470, ky, cm), co, lt >= T.click ? prog(lt, T.click, T.click + 0.6) : 0);
        // the click sweeps the panel: same workload, jit = off, no compile spikes
        K.updateSweep(r.sweep, r.before, easeInOut(prog(lt, T.click + 0.15, T.click + 1.35)));
        rise(r.calm, fin(lt, T.click + 1.0, 0.5), 14);
        // rule card, then rake card in the same slot
        rise(r.rule, win(lt, T.rule, T.now - 0.25, 0.45, 0.25), 22);
        rise(r.rk, fin(lt, T.now, 0.45), 22);
        K.updatePrismRake(r.rake, prog(lt, T.ships, T.ships + 0.9));
        pill(r.pill, fin(lt, T.hooray - 0.1, 0.45));
      },
      isMoving(lt, dur, sc) {
        const T = T14(sc);
        return inWin(lt, [[T.click - 1.3, T.click + 1.4], [T.ships, T.ships + 0.8], [T.rule, T.rule + 0.5], [T.now - 0.4, T.now + 0.5]]);
      },
      sfx(sc) {
        const T = T14(sc);
        return [
          { t: 1.0, name: 'pop', gain: 0.22 }, { t: T.llvm, name: 'alert', gain: 0.2 }, { t: T.rule, name: 'pop', gain: 0.26 },
          { t: T.click, name: 'click', gain: 0.4 }, { t: T.click + 0.15, name: 'whoosh', gain: 0.3 },
          { t: T.ships, name: 'thud', gain: 0.4 }, { t: T.hooray - 0.1, name: 'chime', gain: 0.24 },
        ];
      },
    };
  }

  // ==================================================================================
  // s15 — Rake #2: vacuumdb analyzes partitioned parents
  // ==================================================================================
  {
    const T15 = sc => times(sc, w => ({
      c1: w(/--analyze-only/i, 0.17), c2: w(/--analyze-in-stages/i, 0.27), skip: w(/^skip/i, 0.42), without: w(/^without/i, 0.64),
      pg: w(/^Fixed/i, 0.82) - 0.35,              // parent card flips green just before "Fixed in Postgres 19."
      analyzed: w(/^Fixed/i, 0.82) - 0.05,        // rake snaps on "Fixed"
    }));
    const kids = ['events_2026_09', 'events_2026_10', 'events_2026_11'];
    S.s15 = {
      mount(wrap) {
        const l1 = `<span class="cmt">$</span> vacuumdb -j 8 <span class="kw-o">--analyze-only</span>`;
        const l2 = `<span class="cmt">$</span> vacuumdb -j 8 <span class="kw-o">--analyze-in-stages</span>`;
        const kidX = [906, 1191, 1476];
        const body = `
          <div class="p-term s3-a" style="left:36px;top:36px;width:820px;height:300px">
            ${tabbar('bash · after pg_upgrade', 'POST-UPGRADE', '')}
            <div class="p-code" style="padding:26px 30px;font-size:28px;line-height:1.75"><span class="cmt"># refresh planner stats</span>
${typeSpan(l1, 30)}<i class="s3-caret c1"></i>
${typeSpan(l2, 35)}<i class="s3-caret c2"></i></div>
          </div>
          <div class="s3-card s15-rk" style="left:36px;top:366px;width:820px;height:276px">
            <div class="s3-a" style="left:22px;top:30px">${K.makePrismRakeSVG('s15rake', 380, 216)}</div>
            <div class="s3-kick orange s3-a" style="left:440px;top:52px">Rake #2</div>
            <div class="s3-a" style="left:440px;top:92px;width:350px;font:700 30px/1.2 var(--sans);color:#e9edf3">Parents skipped unless listed explicitly</div>
            <div class="s3-a s15-fixed" style="left:440px;top:196px"><span class="s3-chip green">FIXED IN PG 19</span></div>
          </div>
          <svg class="s3-a s15-tree" style="left:0;top:0" width="${W}" height="${H}">
            <path d="M1318 226 V330 M1033 330 H1603 M1033 330 V440 M1318 330 V440 M1603 330 V440" stroke="#2f3a50" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          </svg>
          <div class="s3-card red s15-par" style="left:1038px;top:36px;width:560px;height:190px">
            <div class="s3-kick s3-a" style="left:32px;top:28px">Partitioned table</div>
            <div class="s3-a s3-mono" style="left:30px;top:66px;font:700 42px/1 var(--mono);color:#e9edf3">events_parent</div>
            <div class="s3-a s15-bad" style="left:30px;top:128px"><span class="s3-chip red">STATS MISSING (PG ≤ 18)</span></div>
            <div class="s3-a s15-good" style="left:30px;top:128px"><span class="s3-chip green">PARENT ANALYZED IN PG 19</span></div>
          </div>
          <i class="p-ring soft s15-ring s3-a" style="left:1028px;top:26px;width:580px;height:210px"></i>
          ${kids.map((k, i) => `<div class="s3-card s15-kid" style="left:${kidX[i]}px;top:440px;width:254px;height:156px">
            <div class="s3-kick s3-a" style="left:20px;top:24px">Partition</div>
            <div class="s3-a s3-mono" style="left:18px;top:58px;font:600 24px/1 var(--mono);color:#dfe4ec">${k}</div>
            <div class="s3-a s15-ok" style="left:18px;top:98px"><span class="s3-chip green" style="height:36px;font-size:20px">✓ analyzed</span></div>
          </div>`).join('')}`;
        const r = K.mountShell(wrap, {
          h1Html: 'Post-upgrade rake fixed: <em class="blue">vacuumdb.</em>',
          subHtml: 'Partitioned parent tables are finally analyzed too.',
          bodyHtml: body,
        });
        wrap.__r = {
          ...r, types: $$(wrap, '.s3-type'), c1: $(wrap, '.c1'), c2: $(wrap, '.c2'), rk: $(wrap, '.s15-rk'), rake: $(wrap, '#s15rake'),
          fixed: $(wrap, '.s15-fixed'), tree: $(wrap, '.s15-tree'), par: $(wrap, '.s15-par'), bad: $(wrap, '.s15-bad'), good: $(wrap, '.s15-good'),
          ring: $(wrap, '.s15-ring'), kids: $$(wrap, '.s15-kid'), oks: $$(wrap, '.s15-ok'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T15(sc);
        const p1 = prog(lt, T.c1 - 1.1, T.c1 + 0.4), p2 = prog(lt, T.c2 - 0.5, T.c2 + 0.9);
        typeSet(r.types[0], p1); typeSet(r.types[1], p2);
        const blink = (Math.floor(lt / 0.53) % 2) === 0;
        sty(r.c1, 'opacity', p1 > 0 && p2 <= 0 && (p1 < 1 || blink) ? 1 : 0);
        sty(r.c2, 'opacity', p2 > 0 && (p2 < 1 || blink) ? 1 : 0);
        // partition tree
        rise(r.par, fin(lt, 0.3, 0.5), 16);
        rise(r.tree, fin(lt, 0.6, 0.5), 0);
        r.kids.forEach((k, i) => rise(k, fin(lt, 0.7 + i * 0.15, 0.5), 18));
        r.oks.forEach((k, i) => rise(k, fin(lt, T.c1 + 0.3 + i * 0.22, 0.35), 0, 0, 0.8));
        // parent card: red badge, ring, then a clean flip to green
        const fl = prog(lt, T.pg, T.pg + 0.5);
        const flipped = fl >= 0.5;
        const sy = fl <= 0 || fl >= 1 ? 1 : Math.abs(Math.cos(fl * Math.PI));
        if (lt > 0.8) sty(r.par, 'transform', `scaleY(${Math.max(0.02, sy).toFixed(4)})`);
        sty(r.par, 'borderColor', flipped ? 'rgba(115,191,105,.75)' : 'rgba(242,73,92,.55)');
        sty(r.par, 'boxShadow', flipped ? '0 0 40px rgba(115,191,105,.22), 0 24px 60px rgba(0,0,0,.45)' : '0 24px 60px rgba(0,0,0,.45)');
        rise(r.bad, flipped ? 0 : fin(lt, T.skip, 0.4), 0, 0, 0.85);
        rise(r.good, flipped ? 1 : 0, 0);
        ring(r.ring, win(lt, T.skip + 0.4, T.pg - 0.3, 0.4, 0.3));
        // rake
        rise(r.rk, fin(lt, T.skip - 0.2, 0.5), 22);
        K.updatePrismRake(r.rake, prog(lt, T.analyzed, T.analyzed + 0.8));
        rise(r.fixed, fin(lt, T.analyzed + 0.1, 0.35), 0, 0, 0.85);
      },
      isMoving(lt, dur, sc) {
        const T = T15(sc);
        return inWin(lt, [[T.pg - 0.05, T.pg + 0.55], [T.analyzed, T.analyzed + 0.7]]);
      },
      sfx(sc) {
        const T = T15(sc);
        return [
          { t: T.c1 - 1.1, name: 'type', gain: 0.22, dur: 1.4 }, { t: T.c2 - 0.5, name: 'type', gain: 0.22, dur: 1.3 },
          { t: T.skip, name: 'alert', gain: 0.24 }, { t: T.pg, name: 'whoosh', gain: 0.24 }, { t: T.analyzed, name: 'thud', gain: 0.4 },
        ];
      },
    };
  }

  // ==================================================================================
  // s16 — Rake #3: NOT IN (correctness unchanged, performance fixed) + Lukas Eder
  // ==================================================================================
  {
    const T16 = sc => times(sc, w => ({
      notin: w(/^NOT$/, 0.03), trap: w(/^correctness/i, 0.19), nulls: w(/^NULL/i, 0.30, 1), hasnt: w(/^hasn.t/i, 0.21),
      unknown: w(/^match/i, 0.32), rows: w(/^dropped/i, 0.37),
      lukas: w(/^Lukas/i, 0.42), wrote: w(/^wrote/i, 0.44), yes: w(/^joined/i, 0.51), pfm: w(/^PostgresFM/i, 0.52), linked: w(/^Link/i, 0.58),
      what: w(/^What$/i, 0.64), prove: w(/^proves/i, 0.77), both: w(/^neither/i, 0.78), sides: w(/^side/i, 0.79), cant: w(/^NULL/i, 0.805, 2),
      turns: w(/^becomes/i, 0.855), hash: w(/^real/i, 0.87), anti: w(/^anti-join/i, 0.88), instead: w(/^instead/i, 0.91),
    }));
    // Mozilla-style lowercase SQL: root keywords left-aligned, arguments indented 2 spaces, explicit "as" aliases,
    // opening paren ends the line, closing paren aligns with the line that opened it
    const SQL = [
      `<span class="cmt">-- both columns are not null -&gt; anti-join in Postgres 19</span>`,
      `${kw('select')}`,
      `  ord.id`,
      `${kw('from')} orders ${kw('as')} ord`,
      `${kw('where')}`,
      `  ord.customer_id <span class="s3-hl s16-hl"><span class="kw-r">not in</span><i class="p-ring nodim s16-r0"></i></span> (`,
      `    ${kw('select')}`,
      `      blocked.customer_id`,
      `    ${kw('from')} blocked_customers ${kw('as')} blocked`,
      `  );`,
    ].join('\n');
    // real EXPLAIN output (planner text, not SQL): scan filters print bare columns, join quals print alias-qualified ones
    const PLAN_OLD = [
      `Seq Scan on orders ord`,
      `  Filter: (NOT (ANY (customer_id = (SubPlan 1).col1)))`,
      `  <span class="s3-hl"><span class="kw-r">SubPlan 1</span><i class="p-ring nodim s16-r2"></i></span>`,
      `    ->  Materialize`,
      `          ->  Seq Scan on blocked_customers blocked`,
    ].join('\n');
    const PLAN_NEW = [
      `<span class="s3-hl"><span class="kw-g">Hash Anti Join</span><i class="p-ring nodim green s16-r3"></i></span>`,
      `  Hash Cond: (ord.customer_id = blocked.customer_id)`,
      `  ->  Seq Scan on orders ord`,
      `  ->  Hash`,
      `        ->  Seq Scan on blocked_customers blocked`,
    ].join('\n');
    const FOOT = 'Requires btree/hash operator · no cast on subquery output';
    const row = (l, r, cls) => `<div class="s16-row s3-a" style="left:40px;width:690px;height:64px;display:flex;align-items:center;justify-content:space-between;border-radius:12px;padding:0 22px;background:rgba(255,255,255,.03);border:1.5px solid #1e2533">
      <span class="s3-mono" style="font:600 36px/1 var(--mono);color:#dfe4ec">${l}</span><span class="s3-mono ${cls}" style="font:800 34px/1 var(--mono)">${r}</span></div>`;
    S.s16 = {
      mount(wrap) {
        const A = `
          <div class="s3-bt s16-A">
            <div class="s3-kick red s3-a" style="left:40px;top:30px">1 · Correctness trap · unchanged</div>
            <div class="p-term s3-a" style="left:36px;top:70px;width:900px;height:572px">
              ${tabbar('query.sql')}
              <div class="p-code" style="padding:20px 30px;font-size:25px;line-height:1.52">${SQL}</div>
              <div class="s3-a s16-data" style="left:30px;bottom:26px;right:30px;border-top:1.5px solid #1a2030;padding-top:20px;display:flex;align-items:center;gap:14px">
                <span class="s3-faint" style="font:600 22px/1 var(--sans);white-space:nowrap">The trap, if <span class="s3-mono" style="font:600 22px/1 var(--mono);color:#aeb7c7">blocked.customer_id</span> is nullable:</span>
                <span class="s3-chip" style="margin-left:6px">3</span><span class="s3-chip">5</span><span class="s3-chip red s16-null">NULL</span>
              </div>
            </div>
            <div class="s3-card s3-a" style="left:970px;top:70px;width:770px;height:572px;border:1px solid rgba(242,73,92,0.36)">
              <div class="s3-kick s3-a" style="left:40px;top:36px">Three-valued logic · customer_id = 7</div>
              <div class="s16-rows">
                ${row('7 &lt;&gt; 3', '→ true', 'kw-g').replace('class="s16-row s3-a" style="', 'class="s16-row s3-a" style="top:92px;')}
                ${row('7 &lt;&gt; 5', '→ true', 'kw-g').replace('class="s16-row s3-a" style="', 'class="s16-row s3-a" style="top:172px;')}
                ${row('7 &lt;&gt; null', '→ unknown', 'kw-r').replace('class="s16-row s3-a" style="', 'class="s16-row s3-a" style="top:252px;border-color:rgba(242,73,92,.6);background:rgba(242,73,92,.08);')}
              </div>
              <div class="s3-a s3-mono s16-res" style="left:42px;top:348px;font:600 25px/1 var(--mono);color:#9aa6b8;white-space:nowrap">true <span class="kw">and</span> true <span class="kw">and</span> unknown → <span class="kw-r">unknown</span></div>
              <div class="p-pill s16-pill" style="left:40px;top:410px;--px:300px">No match + NULL → UNKNOWN (row dropped)</div>
              <div class="s3-a s16-std" style="left:40px;top:494px"><span class="s3-chip">Standard SQL · unchanged</span></div>
            </div>
          </div>`;
        const B = `
          <div class="s3-bt s16-B">
            <div class="s3-a" style="left:36px;top:24px;width:836px;height:540px">${K.makeShotFrame('shots/blog_jooq_notin.png', 'blog.jooq.org/sql-incompatibilities-not-in-and-null-values/', 'LUKAS EDER · jOOQ')}</div>
            <div class="s3-a" style="left:904px;top:24px;width:836px;height:540px">${K.makeShotFrame('shots/pfm_lukas.png', 'postgres.fm/episodes/jooq', 'POSTGRESFM GUEST')}</div>
            <div class="p-pill c s16-pill2" style="left:888px;top:590px">And yes, we had Lukas on PostgresFM too · linked below</div>
          </div>`;
        const C = `
          <div class="s3-bt s16-C">
            <div class="s3-layer s16-after">
              <div class="s3-a" style="left:40px;top:58px;display:flex;align-items:center;gap:18px"><span class="s3-chip green">PG 19</span><span style="font:800 36px/1 var(--sans);letter-spacing:-.02em;color:#e9edf3">Hash / Merge Anti Join</span></div>
              <div class="p-term s3-a" style="left:36px;top:124px;width:1074px;height:330px">
                ${tabbar('explain', 'PG 19', 'green')}
                <div class="p-code" style="padding:22px 28px;font-size:26px;line-height:1.6">${PLAN_NEW}</div>
              </div>
              <div class="p-pill c green s16-pill3" style="left:573px;top:488px">PG 19 changes the plan, not SQL semantics</div>
            </div>
            <div class="s3-layer s16-before">
              <div class="s3-a" style="left:40px;top:58px;display:flex;align-items:center;gap:18px"><span class="s3-chip red">PG ≤ 18</span><span style="font:800 36px/1 var(--sans);letter-spacing:-.02em;color:#e9edf3">SubPlan (re-checked per row)</span></div>
              <div class="p-term s3-a" style="left:36px;top:124px;width:1074px;height:330px">
                ${tabbar('explain', 'PG ≤ 18', 'red')}
                <div class="p-code" style="padding:22px 28px;font-size:26px;line-height:1.6">${PLAN_OLD}</div>
              </div>
            </div>
            <div class="s3-kick s3-a" style="left:1150px;top:30px;z-index:3">2 · Performance fix in PG 19</div>
            <div class="s3-a s16-foot" style="left:36px;top:578px;width:1074px;display:flex;justify-content:center;z-index:3"><span class="s3-chip" style="height:44px;font-size:20px;color:#9aa6b8;border-color:#2a3142">${FOOT}</span></div>
            <div class="s3-card s16-proof" style="left:1146px;top:70px;width:594px;height:250px;z-index:3">
              <div class="s3-kick s3-a" style="left:30px;top:28px">Planner proof</div>
              <div class="s3-a s3-mono s16-nn" style="left:30px;top:70px;font:600 24px/1 var(--mono);color:#dfe4ec;white-space:nowrap">ord.customer_id <span class="kw-g">not null</span></div>
              <div class="s3-a s3-mono s16-nn" style="left:30px;top:112px;font:600 24px/1 var(--mono);color:#dfe4ec;white-space:nowrap">blocked.customer_id <span class="kw-g">not null</span></div>
              <div class="s3-a s16-badge" style="left:30px;top:172px"><span class="s3-chip green">Both sides provably NOT NULL</span></div>
            </div>
            <div class="s3-card s16-rk" style="left:1146px;top:344px;width:594px;height:298px;z-index:3">
              <div class="s3-kick orange s3-a" style="left:30px;top:28px">Rake #3 · NOT IN subplan</div>
              <div class="s3-a" style="left:117px;top:62px">${K.makePrismRakeSVG('s16rake', 360, 205)}</div>
            </div>
          </div>`;
        const r = K.mountShell(wrap, {
          h1Html: 'NOT IN: <em>two separate issues.</em>',
          subHtml: 'Standard SQL NULL semantics stay unchanged. Performance trap fixed in PG 19.',
          bodyHtml: A + B + C, withSweep: true,
        });
        const vps = $$(wrap, '.s16-B .shot-viewport');
        vps[0].insertAdjacentHTML('beforeend', '<i class="p-ring soft s16-rj" style="left:44px;top:0;width:358px;height:56px"></i>');
        vps[1].insertAdjacentHTML('beforeend', '<i class="p-ring soft s16-rp" style="left:86px;top:132px;width:300px;height:94px"></i>');
        wrap.__r = {
          ...r, A: $(wrap, '.s16-A'), B: $(wrap, '.s16-B'), C: $(wrap, '.s16-C'), r0: $(wrap, '.s16-r0'), data: $(wrap, '.s16-data'),
          rows: $$(wrap, '.s16-row'), nul: $(wrap, '.s16-null'), res: $(wrap, '.s16-res'), pill: $(wrap, '.s16-pill'), std: $(wrap, '.s16-std'),
          imgs: $$(wrap, '.s16-B .shot-viewport img'), frames: $$(wrap, '.s16-B .shot-browser'), rj: $(wrap, '.s16-rj'), rp: $(wrap, '.s16-rp'), pill2: $(wrap, '.s16-pill2'),
          before: $(wrap, '.s16-before'), r2: $(wrap, '.s16-r2'), r3: $(wrap, '.s16-r3'), pill3: $(wrap, '.s16-pill3'),
          foot: $(wrap, '.s16-foot'), proof: $(wrap, '.s16-proof'), nn: $$(wrap, '.s16-nn'), badge: $(wrap, '.s16-badge'), rk: $(wrap, '.s16-rk'), rake: $(wrap, '#s16rake'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T16(sc);
        const tB = T.lukas - 0.35, tC = T.what - 0.45;
        beats([r.A, r.B, r.C], [tB, tC], lt);
        // Beat A — correctness (unchanged)
        ring(r.r0, win(lt, T.notin, T.trap - 0.3, 0.35, 0.3));
        rise(r.data, fin(lt, T.trap - 0.5, 0.4), 10);
        sty(r.nul, 'transform', `scale(${(1 + 0.14 * Math.sin(Math.PI * prog(lt, T.nulls, T.nulls + 0.5))).toFixed(3)})`);
        [T.trap, T.trap + 0.4, T.nulls + 0.1].forEach((t, i) => rise(r.rows[i], fin(lt, t, 0.4), 0, -18));
        rise(r.std, fin(lt, T.hasnt, 0.4), 10);
        rise(r.res, fin(lt, T.unknown - 0.1, 0.4), 10);
        pill(r.pill, fin(lt, T.rows - 0.15, 0.45), false);
        // Beat B — Lukas Eder's real pages (slow camera pan only, no redesign)
        const pz = easeInOut(prog(lt, tB + 0.8, tB + 5.0));
        setImg(r.imgs[0], 1, 0, 85 * pz);
        setImg(r.imgs[1], 1, 0, 0);
        sty(r.rj, 'top', `${(410 - 85 * pz - 6).toFixed(1)}px`);
        ring(r.rj, win(lt, T.wrote, T.yes - 0.35, 0.4, 0.3));
        ring(r.rp, win(lt, T.pfm, T.linked + 0.3, 0.4, 0.3));
        rise(r.frames[1], fin(lt, tB + 0.25, 0.6), 0, 60);
        pill(r.pill2, fin(lt, T.yes - 0.15, 0.45));
        // Beat C — performance fix: SubPlan -> anti join
        const tS = T.turns - 0.15;                                           // "it turns NOT IN into a hash or merge anti-join"
        const sp = easeInOut(prog(lt, tS, tS + 1.2));
        K.updateSweep(r.sweep, r.before, lt >= tC ? sp : 0);
        ring(r.r2, win(lt, tC + 1.0, tS - 0.1, 0.4, 0.2));
        ring(r.r3, fin(lt, Math.max(T.hash, tS + 0.9), 0.4));
        rise(r.proof, fin(lt, T.prove - 0.3, 0.5), 18);
        rise(r.nn[0], fin(lt, T.both - 0.1, 0.35), 0, -14);
        rise(r.nn[1], fin(lt, T.sides, 0.35), 0, -14);
        rise(r.badge, fin(lt, T.cant + 0.1, 0.4), 0, 0, 0.85);
        rise(r.foot, fin(lt, T.cant + 0.55, 0.45), 10);                      // fine print of the proof, right after "can't be NULL"
        rise(r.rk, fin(lt, tC + 1.2, 0.5), 18);
        K.updatePrismRake(r.rake, prog(lt, T.anti, T.anti + 1.0));
        pill(r.pill3, fin(lt, T.instead, 0.45));
      },
      isMoving(lt, dur, sc) {
        const T = T16(sc), tB = T.lukas - 0.35, tC = T.what - 0.45;
        return inWin(lt, [[tB, tB + 0.85], [tC, tC + 0.8], [T.turns - 0.15, T.turns + 1.05], [T.anti, T.anti + 0.8]]);
      },
      sfx(sc) {
        const T = T16(sc), tB = T.lukas - 0.35, tC = T.what - 0.45;
        return [
          { t: T.trap, name: 'tick', gain: 0.22 }, { t: T.trap + 0.4, name: 'tick', gain: 0.22 }, { t: T.nulls + 0.1, name: 'alert', gain: 0.26 },
          { t: T.rows - 0.15, name: 'pop', gain: 0.3 }, { t: tB, name: 'whoosh', gain: 0.3 }, { t: T.yes - 0.15, name: 'pop', gain: 0.26 },
          { t: tC, name: 'whoosh', gain: 0.3 }, { t: T.turns - 0.15, name: 'whoosh', gain: 0.34 }, { t: T.anti, name: 'thud', gain: 0.4 },
          { t: T.instead, name: 'chime', gain: 0.22 },
        ];
      },
    };
  }

  // ==================================================================================
  // s17 — Scale ceiling removed: 64-bit multixact member offsets (NOT a rake — no rake here)
  // Accuracy: only MultiXactOffset (member space) widened 32 -> 64 bits (uint64).
  // TransactionId (XID) and MultiXactId are still 32-bit (uint32); 64-bit XIDs are a wish, not a promise.
  // ==================================================================================
  {
    const T17 = sc => times(sc, w => ({
      b64: w(/^64-bit/i, 0.34), removing: w(/^ending/i, 0.38), member: w(/^member$/i, 0.39, 1),
      guess: w(/^guess/i, 0.445), yep: w(/^Yep/i, 0.473), cliff: w(/^cliff/i, 0.56), huge: w(/^regular|^note/i, 0.63), next: w(/^moving|^wish/i, 0.83),
    }));
    const WHAT = 'Shared row locks (foreign keys, SELECT FOR SHARE) grouped into multixacts';
    const WISH = '64-bit XIDs remain a community wish — not a guaranteed roadmap item yet';
    S.s17 = {
      mount(wrap) {
        const A = `
          <div class="s3-bt s17-A" style="text-align:center">
            <div class="s3-kick s3-a" style="left:0;right:0;top:44px">Multixact member space</div>
            <div class="s3-a s17-what" style="left:0;right:0;top:86px;font:500 27px/1 var(--sans);letter-spacing:-.01em;color:#c0c9d8;white-space:nowrap">${WHAT}</div>
            <div class="s3-a s17-ceil" style="left:0;right:0;top:158px;display:flex;justify-content:center;align-items:center;gap:26px">
              <span style="font:600 28px/1 var(--sans);color:#9aa6b8">32-bit ceiling · PG ≤ 18</span>
              <span style="position:relative;display:inline-block">
                <span class="s17-cn" style="font:800 54px/1 var(--sans);letter-spacing:-.02em;color:#ff8d9a">32-bit wraparound cliff</span>
                <i class="s17-strike" style="position:absolute;left:-8px;right:-8px;top:50%;height:5px;margin-top:-2px;border-radius:3px;background:#F2495C;box-shadow:0 0 12px rgba(242,73,92,.8);transform-origin:0 50%;transform:scaleX(0)"></i>
              </span>
            </div>
            <div class="s3-a s17-num" style="left:0;right:0;top:276px;font:800 124px/1 var(--sans);letter-spacing:-.04em;white-space:nowrap;color:#f6f7f9">32-bit</div>
            <div class="s3-a s17-cap" style="left:0;right:0;top:436px;font:600 32px/1 var(--sans);color:#c0c9d8;white-space:nowrap"><span style="color:#8fb8ff">64-bit member offsets</span> <span class="s3-mono" style="font:600 28px/1 var(--mono);color:#7d8799">(uint64 MultiXactOffset)</span></div>
            <div class="p-pill c green s17-pill" style="left:${W / 2}px;top:526px">Member-space exhaustion cliff: gone</div>
          </div>`;
        const B = `
          <div class="s3-bt s17-B">
            <div class="s3-a" style="left:36px;top:28px;width:1100px;height:622px">${K.makeShotFrame('shots/pfm_multixact.png', 'postgres.fm/episodes/multixact-member-space-exhaustion', 'PRODUCTION WAR STORY')}</div>
            <div class="s3-card s17-yep" style="left:1176px;top:28px;width:564px;height:206px">
              <div class="s3-kick orange s3-a" style="left:30px;top:26px">And guess what?</div>
              <div class="s3-a" style="left:30px;top:62px;width:500px;font:800 36px/1.14 var(--sans);letter-spacing:-.02em;color:#e9edf3">Yep, another PostgresFM episode</div>
              <div class="s3-a s3-soft" style="left:30px;top:160px;font:500 23px/1.2 var(--sans);white-space:nowrap">Engineers who hit that cliff · linked below</div>
            </div>
            <div class="s3-card green s17-win" style="left:1176px;top:252px;width:564px;height:312px">
              <div class="s3-kick green s3-a" style="left:30px;top:26px">Postgres 19 · what went 64-bit</div>
              <div class="s3-a s17-r64" style="left:30px;top:64px;width:504px">
                <div style="display:flex;align-items:baseline;gap:14px;white-space:nowrap">
                  <span class="s3-mono" style="font:700 29px/1 var(--mono);color:#e9edf3">MultiXactOffset</span>
                  <span style="font:500 22px/1 var(--sans);color:#9aa6b8">member space</span>
                </div>
                <div style="margin-top:16px;display:flex;align-items:center;gap:14px;white-space:nowrap">
                  <span class="s3-mono" style="font:700 27px/1 var(--mono)"><span style="color:#8b96a8">32-bit</span> <span style="color:#5d6779">-&gt;</span> <span style="color:#8fd486">64-bit</span></span>
                  <span class="s3-chip green" style="height:36px;font-size:19px;padding:0 13px;box-shadow:none">uint64</span>
                </div>
                <div style="margin-top:14px;font:700 23px/1 var(--sans);color:#9be08f;white-space:nowrap">Exhaustion cliff gone</div>
              </div>
              <i class="s3-a" style="left:30px;right:30px;top:200px;height:1.5px;background:#232a39"></i>
              <div class="s3-a s17-r32" style="left:30px;top:220px;width:504px">
                <div class="s3-mono" style="font:700 22px/1 var(--mono);color:#c0c9d8;white-space:nowrap">TransactionId (XID) &amp; MultiXactId</div>
                <div style="margin-top:14px;display:flex;align-items:center;gap:14px;white-space:nowrap">
                  <span style="font:600 23px/1 var(--sans);color:#9aa6b8">still <span class="s3-mono" style="font:700 23px/1 var(--mono);color:#c0c9d8">32-bit</span></span>
                  <span class="s3-chip" style="height:36px;font-size:19px;padding:0 13px">uint32</span>
                </div>
              </div>
            </div>
            <div class="s3-a s17-next" style="left:1180px;top:584px;width:556px;font:500 20px/1.34 var(--sans);color:#8b96a8">${WISH}</div>
          </div>`;
        const r = K.mountShell(wrap, {
          h1Html: 'Scale ceiling removed: <em class="blue">64-bit multixact offsets.</em>',
          subHtml: 'No more 32-bit multixact member-space exhaustion cliff. XIDs themselves are still 32-bit.',
          bodyHtml: A + B,
        });
        $(wrap, '.s17-B .shot-viewport').insertAdjacentHTML('beforeend', '<i class="p-ring soft s17-ring" style="left:118px;top:0;width:500px;height:52px"></i>');
        wrap.__r = {
          ...r, A: $(wrap, '.s17-A'), B: $(wrap, '.s17-B'), what: $(wrap, '.s17-what'), r32: $(wrap, '.s17-r32'), ceil: $(wrap, '.s17-ceil'), cn: $(wrap, '.s17-cn'), strike: $(wrap, '.s17-strike'),
          num: $(wrap, '.s17-num'), cap: $(wrap, '.s17-cap'), pill: $(wrap, '.s17-pill'), img: $(wrap, '.s17-B .shot-viewport img'),
          ring: $(wrap, '.s17-ring'), yep: $(wrap, '.s17-yep'), win: $(wrap, '.s17-win'), next: $(wrap, '.s17-next'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T17(sc);
        const tB = T.guess - 0.45;                                           // "And guess what? Yep, another PostgresFM episode"
        beats([r.A, r.B], [tB], lt);
        // Beat A — hero counter rolls past the 32-bit ceiling
        rise(r.what, fin(lt, 0.35, 0.5), 10);
        rise(r.ceil, fin(lt, 0.5, 0.5), 14);
        const tHit = Math.max(1.4, T.b64 - 0.7), tGo = T.b64 + 0.1, tEnd = Math.min(T.removing + 0.6, tB - 1.4);
        txt(r.num, lt < tGo ? '32-bit' : '64-bit');
        const past = prog(lt, tGo, tGo + 0.6);
        const hitP = lt >= tHit && lt < tGo + 0.3 ? 1 - prog(lt, tGo, tGo + 0.3) : 0;
        sty(r.num, 'color', hitP > 0 ? mix('#f6f7f9', '#F2495C', hitP) : mix('#f6f7f9', '#8fb8ff', past));
        sty(r.num, 'textShadow', hitP > 0 ? `0 0 ${(30 * hitP).toFixed(1)}px rgba(242,73,92,.6)` : `0 0 ${(28 * past).toFixed(1)}px rgba(87,148,242,.35)`);
        rise(r.num, fin(lt, 0.6, 0.5), 18);
        sty(r.strike, 'transform', `scaleX(${easeOut(prog(lt, T.b64, T.b64 + 0.45)).toFixed(4)})`);
        sty(r.cn, 'opacity', lerp(1, 0.55, prog(lt, T.b64 + 0.3, T.b64 + 0.8)).toFixed(3));
        rise(r.cap, fin(lt, tEnd, 0.5), 12);
        pill(r.pill, fin(lt, Math.max(T.member, tEnd + 0.1), 0.45));
        // Beat B — the real PostgresFM page (running joke) + wishlist
        const pz = easeInOut(prog(lt, tB + 0.8, tB + 6.5));
        setImg(r.img, 1, 0, 110 * pz);
        sty(r.ring, 'top', `${(188 - 110 * pz - 8).toFixed(1)}px`);
        rise(r.yep, fin(lt, T.yep - 0.1, 0.5), 18);
        ring(r.ring, win(lt, T.yep + 0.5, T.huge - 0.3, 0.4, 0.3));
        rise(r.win, fin(lt, T.huge - 0.1, 0.5), 18);
        rise(r.r32, fin(lt, T.huge + 0.45, 0.45), 10);                       // ...while XIDs and multixact IDs stay 32-bit
        rise(r.next, fin(lt, T.next - 0.2, 0.5), 10);                        // honest note under "can't wait for 64-bit transaction IDs"
      },
      isMoving(lt, dur, sc) {
        const T = T17(sc), tB = T.guess - 0.45;
        return inWin(lt, [[tB, tB + 0.8], [T.b64, T.b64 + 0.5]]);
      },
      sfx(sc) {
        const T = T17(sc), tB = T.guess - 0.45;
        return [
          { t: Math.max(1.4, T.b64 - 0.7), name: 'alert', gain: 0.24 }, { t: T.b64, name: 'whoosh', gain: 0.26 },
          { t: T.member, name: 'pop', gain: 0.26 }, { t: tB, name: 'whoosh', gain: 0.3 }, { t: T.yep - 0.1, name: 'pop', gain: 0.26 },
          { t: T.huge - 0.1, name: 'chime', gain: 0.22 }, { t: T.next - 0.2, name: 'pop', gain: 0.26 },
        ];
      },
    };
  }

  // ==================================================================================
  // s18 — Observability 1: log_lock_waits default, pg_stat_lock, pg_stat_recovery
  // ==================================================================================
  {
    const T18 = sc => times(sc, w => ({
      llw: w(/^log_lock_waits/i, 0.24), on: w(/^on$/i, 0.31), block: w(/^logging/i, 0.37), logs: w(/^deadlock_timeout/i, 0.42),
      two: w(/^Two$/i, 0.56), lock: w(/^pg_stat_lock/i, 0.64), cum: w(/^tracks/i, 0.68), counts: w(/^long/i, 0.70), times: w(/^type/i, 0.74),
      rec: w(/^pg_stat_recovery/i, 0.78), fail: w(/^standby/i, 0.85), lag: w(/^snapshot/i, 0.94),
    }));
    const P = '<span class="cmt">10:42:07.118 UTC [4242]</span>';
    const LOG = [
      `${P} <span class="kw">LOG:</span>  <span class="s3-hl">process 4242 still waiting for ShareLock on transaction 917344 after 1000.07 ms<i class="p-ring soft s18-ring"></i></span>`,
      `${P} <span class="kw">DETAIL:</span>  Process holding the lock: 4177. Wait queue: 4242.`,
      `${P} <span class="kw">CONTEXT:</span>  while updating tuple (0,7) in relation "accounts"`,
      `${P} <span class="kw">STATEMENT:</span>  ${kw('update')} accounts ${kw('set')} balance = balance - 100 ${kw('where')} id = 7;`,
    ];
    // a wait is only counted once it exceeds deadlock_timeout (1 s), so wait_time / waits is always > 1000 ms
    const LOCKS = [['relation', 42, 96318.4], ['transactionid', 317, 1204871.9], ['tuple', 58, 143207.5], ['advisory', 9, 12940.2]];
    const HOT = 1, MAXW = 1204871.9, BARW = 640;
    const REC = [
      ['pause_state', 'not paused', '#9be08f'],
      ['promote_triggered', 'f', '#e9edf3'],
      ['last_replayed_end_lsn', '3A/7F21C8D0', '#e9edf3'],
      ['recovery_last_xact_time', '2026-11-29 10:42:07+00', '#e9edf3'],
    ];
    const hdr = (name, sub, extra = '') => `
      <div class="s3-a" style="left:40px;top:34px;display:flex;align-items:center;gap:22px">
        <span class="s3-mono" style="font:700 50px/1 var(--mono);color:#8fb8ff">${name}</span><span class="s3-chip blue">NEW VIEW · PG 19</span>${extra}</div>
      <div class="s3-a s3-soft" style="left:42px;top:98px;font:500 28px/1 var(--sans);white-space:nowrap">${sub}</div>`;
    S.s18 = {
      mount(wrap) {
        const A = `
          <div class="s3-bt s18-A">
            <div class="s3-card s18-ban" style="left:36px;top:36px;width:1704px;height:170px">
              <div class="s3-kick s3-a" style="left:40px;top:30px">Lock waits in the server log</div>
              <div class="s3-a s3-mono" style="left:38px;top:76px;font:700 60px/1 var(--mono);color:#e9edf3;white-space:nowrap">log_lock_waits = <span class="s18-val" style="display:inline-block;transform-origin:0 70%;color:#8b96a8">off</span></div>
              <div class="s3-a s18-why" style="left:776px;top:84px"><span class="s3-chip" style="height:46px;font-size:21px;padding:0 20px">waits &gt; deadlock_timeout · 1s default</span></div>
              <div class="s3-a s18-def" style="right:40px;top:44px;text-align:right">
                <span class="s3-chip green" style="height:52px;font-size:24px;padding:0 24px">DEFAULT IN PG 19</span>
                <div class="s3-faint" style="margin-top:14px;font:500 22px/1 var(--sans)">was off through PG 18</div>
              </div>
            </div>
            <div class="p-term s3-a s18-term" style="left:36px;top:240px;width:1704px;height:360px">
              ${tabbar('server log', 'deadlock_timeout = 1s', 'blue')}
              <div class="p-code" style="padding:32px 28px;font-size:24px;line-height:2.05">${LOG.map(l => `<div class="s18-ll">${l}</div>`).join('')}</div>
            </div>
          </div>`;
        const B = `
          <div class="s3-bt s18-B">
            ${hdr('pg_stat_lock', 'Cumulative lock waits and wait time, per lock type', '<span class="s3-chip s18-cnt">counts waits &gt; deadlock_timeout</span>')}
            <div class="s3-card s3-a" style="left:36px;top:152px;width:1704px;height:400px">
              <div class="s3-a s3-mono s3-faint" style="left:40px;top:30px;font-size:22px">locktype</div>
              <div class="s3-a s3-mono s3-faint s18-hw" style="left:420px;width:200px;text-align:right;top:30px;font-size:22px">waits</div>
              <div class="s3-a s3-mono s3-faint s18-ht" style="left:660px;width:300px;text-align:right;top:30px;font-size:22px">wait_time (ms)</div>
              <div class="s3-a s3-faint" style="left:1010px;top:30px;font:500 22px/1 var(--sans)">wait time · linear, from 0</div>
              ${LOCKS.map(([n, c, t], i) => `<div class="s3-a s18-lr" style="left:20px;right:20px;top:${78 + i * 78}px;height:70px;border-top:1.5px solid #1a2030">
                <span class="s3-a s3-mono" style="left:20px;top:20px;font:600 30px/1 var(--mono);color:#e9edf3">${n}</span>
                <span class="s3-a s3-mono" style="left:400px;width:200px;text-align:right;top:20px;font:600 30px/1 var(--mono);color:#dfe4ec">${fmt(c)}</span>
                <span class="s3-a s3-mono" style="left:640px;width:300px;text-align:right;top:20px;font:600 30px/1 var(--mono);color:#dfe4ec">${t.toLocaleString('en-US', { minimumFractionDigits: 1 })}</span>
                <i class="s3-a" style="left:990px;top:24px;width:${BARW}px;height:24px;border-radius:6px;background:#141a26"></i>
                <i class="s3-a s18-bar" data-w="${(BARW * t / MAXW).toFixed(1)}" style="left:990px;top:24px;width:0;height:24px;border-radius:6px;background:${n === 'transactionid' ? '#F2495C' : '#5794F2'}"></i>
              </div>`).join('')}
              <i class="p-ring nodim s18-r1 s3-a" style="left:10px;top:${78 + HOT * 78 - 2}px;width:1664px;height:74px"></i>
            </div>
            <div class="s3-a s3-faint s18-note" style="left:42px;top:582px;font:500 22px/1 var(--sans);white-space:nowrap">Shorter waits are not counted · <span class="s3-mono" style="color:#aeb7c7">deadlock_timeout</span> is 1s by default · one row per lock type</div>
          </div>`;
        const C = `
          <div class="s3-bt s18-C">
            ${hdr('pg_stat_recovery', 'Standby recovery status in one clean snapshot')}
            ${REC.map(([k, v, c], i) => `<div class="s3-card s18-tile" style="left:${36 + (i % 2) * 862}px;top:${152 + Math.floor(i / 2) * 210}px;width:842px;height:190px">
              <div class="s3-a s3-mono s3-faint" style="left:34px;top:34px;font-size:24px">${k}</div>
              <div class="s3-a s3-mono" style="left:32px;top:94px;font:700 46px/1 var(--mono);color:${c};white-space:nowrap">${i === 0 ? '<i style="display:inline-block;width:18px;height:18px;border-radius:50%;background:#73BF69;box-shadow:0 0 12px #73BF69;margin-right:18px;vertical-align:4px"></i>' : ''}${v}</div>
            </div>`).join('')}
            <i class="p-ring nodim s18-r2 s3-a" style="left:888px;top:142px;width:862px;height:210px"></i>
            <i class="p-ring nodim s18-r3 s3-a" style="left:888px;top:352px;width:862px;height:210px"></i>
            <div class="p-pill c s18-pill2" style="left:${W / 2}px;top:590px">Built for failovers &amp; lag debugging</div>
          </div>`;
        const r = K.mountShell(wrap, {
          h1Html: 'Observability: <em>defaults &amp; new views.</em>',
          subHtml: 'Lock contention and standby recovery, finally first-class.',
          bodyHtml: A + B + C,
        });
        wrap.__r = {
          ...r, A: $(wrap, '.s18-A'), B: $(wrap, '.s18-B'), C: $(wrap, '.s18-C'), ban: $(wrap, '.s18-ban'), val: $(wrap, '.s18-val'), def: $(wrap, '.s18-def'), why: $(wrap, '.s18-why'), cnt: $(wrap, '.s18-cnt'),
          term: $(wrap, '.s18-term'), ll: $$(wrap, '.s18-ll'), ring: $(wrap, '.s18-ring'), lr: $$(wrap, '.s18-lr'), bars: $$(wrap, '.s18-bar'),
          hw: $(wrap, '.s18-hw'), ht: $(wrap, '.s18-ht'), r1: $(wrap, '.s18-r1'), note: $(wrap, '.s18-note'), tiles: $$(wrap, '.s18-tile'), r2: $(wrap, '.s18-r2'), r3: $(wrap, '.s18-r3'), pill2: $(wrap, '.s18-pill2'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T18(sc);
        const tB = T.two - 0.25, tC = T.rec - 0.45;
        beats([r.A, r.B, r.C], [tB, tC], lt);
        // A — the setting is the hero (centered), then docks to the top as the server log arrives
        const bp = fin(lt, 0.4, 0.5), up = easeInOut(prog(lt, T.llw - 0.55, T.llw + 0.1));
        sty(r.ban, 'opacity', bp.toFixed(3));
        sty(r.ban, 'transform', `translateY(${(lerp(218, 0, up) + (1 - bp) * 18).toFixed(2)}px)`);
        const isOn = lt >= T.on;                                             // "is on by default now"
        txt(r.val, isOn ? 'on' : 'off');
        sty(r.val, 'color', isOn ? '#73BF69' : '#8b96a8');
        sty(r.val, 'transform', `scale(${(1 + 0.2 * Math.sin(Math.PI * prog(lt, T.on, T.on + 0.45))).toFixed(4)})`);
        sty(r.ban, 'borderColor', isOn ? 'rgba(115,191,105,.55)' : 'rgba(255,255,255,.09)');
        rise(r.def, fin(lt, T.on + 0.05, 0.45), 0, 0, 0.8);
        rise(r.why, fin(lt, T.on + 0.5, 0.45), 0, -14);                      // what gets logged: waits longer than deadlock_timeout
        rise(r.term, fin(lt, T.llw - 0.25, 0.5), 18);
        r.ll.forEach((l, i) => rise(l, fin(lt, T.block - 0.4 + i * 0.28, 0.35), 0, -14));
        ring(r.ring, fin(lt, T.logs - 0.15, 0.4));
        // B — pg_stat_lock
        r.lr.forEach((l, i) => rise(l, fin(lt, tB + 0.7 + i * 0.12, 0.4), 12));
        r.bars.forEach((b, i) => sty(b, 'width', `${(+b.dataset.w * easeOut(prog(lt, T.cum + i * 0.12, T.cum + 0.9 + i * 0.12))).toFixed(1)}px`));
        sty(r.hw, 'color', mix('#7d8799', '#e9edf3', fin(lt, T.counts - 0.1, 0.3)));
        sty(r.ht, 'color', mix('#7d8799', '#e9edf3', fin(lt, T.times - 0.1, 0.3)));
        ring(r.r1, win(lt, T.times - 0.1, tC - 0.15, 0.4, 0.2));
        rise(r.note, fin(lt, T.lock + 0.2, 0.45), 10);
        rise(r.cnt, fin(lt, T.counts - 0.25, 0.4), 0, -14);
        // C — pg_stat_recovery
        r.tiles.forEach((t, i) => rise(t, fin(lt, tC + 0.7 + i * 0.14, 0.45), 16));
        ring(r.r2, win(lt, T.fail - 0.3, T.lag - 0.15, 0.35, 0.2));
        ring(r.r3, fin(lt, T.lag - 0.1, 0.35));
        pill(r.pill2, fin(lt, T.fail - 0.5, 0.45));
      },
      isMoving(lt, dur, sc) {
        const T = T18(sc), tB = T.two - 0.25, tC = T.rec - 0.45;
        return inWin(lt, [[tB, tB + 0.8], [tC, tC + 0.8], [T.llw - 0.55, T.llw + 0.1]]);
      },
      sfx(sc) {
        const T = T18(sc), tB = T.two - 0.25, tC = T.rec - 0.45;
        return [
          { t: 0.4, name: 'pop', gain: 0.2 }, { t: T.on, name: 'click', gain: 0.3 }, { t: T.block - 0.4, name: 'tick', gain: 0.24 },
          { t: tB, name: 'whoosh', gain: 0.3 }, { t: T.times - 0.1, name: 'pop', gain: 0.22 },
          { t: tC, name: 'whoosh', gain: 0.3 }, { t: T.fail - 0.5, name: 'pop', gain: 0.26 },
        ];
      },
    };
  }

  // ==================================================================================
  // s19 — Observability 2: vacuum progress, pg_stat_statements, EXPLAIN (ANALYZE, IO, WAL)
  // ==================================================================================
  {
    const T19 = sc => times(sc, w => ({
      r1: w(/^VACUUM/i, 0.16), sb: w(/^triggered/i, 0.24), mode: w(/^mode/i, 0.31),
      r2: w(/^pg_stat_statements/i, 0.37), gen: w(/^generic/i, 0.48), cus: w(/^custom/i, 0.53),
      r3: w(/^EXPLAIN/i, 0.63), pre: w(/^Prefetch/i, 0.75), waits: w(/^Distance/i, 0.78), fpw: w(/^Full-Page/i, 0.90),
    }));
    const RH = 226, GEN = 8412, CUS = 1906, SBW = 960;
    const hl = (s, k) => `<span class="s19-h${k}" style="border-radius:6px;padding:0 4px;margin:0 -4px">${s}</span>`;
    S.s19 = {
      mount(wrap) {
        const name = (i, n, sub) => `<div class="s3-a" style="left:40px;top:62px;display:flex;align-items:center;gap:22px">
            <span style="flex:none;width:52px;height:52px;border-radius:50%;border:2px solid #2f3a50;display:flex;align-items:center;justify-content:center;font:800 26px/1 var(--sans);color:#9aa6b8">${i + 1}</span>
            <div><div class="s3-mono" style="font:700 34px/1 var(--mono);color:#e9edf3;white-space:nowrap">${n}</div>
            <div class="s3-faint" style="margin-top:14px;font:500 22px/1 var(--sans);white-space:nowrap">${sub}</div></div></div>`;
        const genW = Math.round(SBW * GEN / (GEN + CUS));
        const body = `
          ${[0, 1].map(i => `<i class="s3-a" style="left:36px;right:36px;top:${(i + 1) * RH}px;height:1.5px;background:#1a2030"></i>`).join('')}
          <div class="s3-a s19-row" style="left:0;top:0;width:${W}px;height:${RH}px">
            ${name(0, 'pg_stat_progress_vacuum', 'new columns')}
            <div class="s3-a s19-sb" style="left:700px;top:52px"><span class="s3-chip green" style="height:54px;font-size:26px;padding:0 22px">started_by = autovacuum</span></div>
            <div class="s3-a s19-md" style="left:1160px;top:52px"><span class="s3-chip orange" style="height:54px;font-size:26px;padding:0 22px">mode = aggressive</span></div>
            <div class="s3-a s19-who s3-soft" style="left:702px;top:136px;font:600 30px/1 var(--sans);white-space:nowrap">Who triggered it &amp; how aggressive</div>
          </div>
          <div class="s3-a s19-row" style="left:0;top:${RH}px;width:${W}px;height:${RH}px">
            ${name(1, 'pg_stat_statements', 'plan cache split')}
            <div class="s3-a s3-mono" style="left:700px;top:50px;font:600 24px/1 var(--mono);color:#8fb8ff;white-space:nowrap">generic_plan_calls <b style="color:#e9edf3">${fmt(GEN)}</b></div>
            <div class="s3-a s3-mono" style="left:${700 + SBW}px;top:50px;transform:translateX(-100%);font:600 24px/1 var(--mono);color:#ffa46b;white-space:nowrap">custom_plan_calls <b style="color:#e9edf3">${fmt(CUS)}</b></div>
            <i class="s3-a" style="left:700px;top:96px;width:${SBW}px;height:56px;border-radius:10px;background:#141a26"></i>
            <i class="s3-a s19-g" data-w="${genW}" style="left:700px;top:96px;width:0;height:56px;border-radius:10px 0 0 10px;background:#5794F2"></i>
            <i class="s3-a s19-c" data-w="${SBW - genW - 4}" style="left:${700 + genW + 4}px;top:96px;width:0;height:56px;border-radius:0 10px 10px 0;background:#FF7A33"></i>
            <div class="s3-a s3-faint" style="left:700px;top:172px;font:500 22px/1 var(--sans)">calls per plan type · linear</div>
          </div>
          <div class="s3-a s19-row" style="left:0;top:${2 * RH}px;width:${W}px;height:${RH}px">
            ${name(2, 'EXPLAIN (ANALYZE, IO, WAL)', 'prefetch distance · I/O waits · WAL FPI bytes')}
            <div class="s3-a p-term" style="left:700px;top:16px;width:1040px;height:194px">
              <div class="s3-mono" style="padding:17px 26px;font:500 24px/1.66 var(--mono);color:#cbd5e1;white-space:pre">${[
                `<span class="cmt">=#</span> ${kw('explain')} (${kw('analyze')}, ${kw('io')}, ${kw('wal')}) ${kw('update')} <span class="cmt">...</span>`,
                `Prefetch: ${hl('avg=12.40 max=64', 0)} capacity=64    <span class="cmt">&lt;- prefetch distance</span>`,
                `I/O: count=1840 ${hl('waits=37', 1)} size=15.91 in-progress=3.12`,
                `WAL: records=5210 fpi=412 bytes=3981240 ${hl('fpi bytes=3301888', 2)}`,
              ].join('\n')}</div>
            </div>
          </div>
          <i class="p-ring soft s19-ring s3-a" style="left:16px;width:1744px;height:${RH - 20}px"></i>`;
        const r = K.mountShell(wrap, {
          h1Html: 'Three existing tools, <em class="blue">sharper in 19.</em>',
          subHtml: 'Better visibility into vacuum, plan caching, and I/O + WAL.',
          bodyHtml: body,
        });
        wrap.__r = {
          ...r, rows: $$(wrap, '.s19-row'), sb: $(wrap, '.s19-sb'), md: $(wrap, '.s19-md'), who: $(wrap, '.s19-who'), g: $(wrap, '.s19-g'), c: $(wrap, '.s19-c'),
          h: [0, 1, 2].map(k => $(wrap, '.s19-h' + k)), ring: $(wrap, '.s19-ring'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T19(sc);
        const starts = [T.r1, T.r2, T.r3];
        r.rows.forEach((row, i) => {
          const on = fin(lt, starts[i] - 0.3, 0.5);
          sty(row, 'opacity', lerp(0.22, 1, on).toFixed(3));
          sty(row, 'transform', `translateX(${((1 - on) * 14).toFixed(2)}px)`);
        });
        // spotlight ring glides from row to row as each tool is named
        const k = lt < T.r2 - 0.4 ? prog(lt, T.r1 - 0.3, T.r1 + 0.3) * 0 : lt < T.r3 - 0.4 ? easeInOut(prog(lt, T.r2 - 0.4, T.r2 + 0.2)) : 1 + easeInOut(prog(lt, T.r3 - 0.4, T.r3 + 0.2));
        sty(r.ring, 'top', `${(10 + k * RH).toFixed(2)}px`);
        ring(r.ring, fin(lt, T.r1 - 0.4, 0.4), 1.02);
        rise(r.sb, fin(lt, T.sb - 0.1, 0.4), 0, 0, 0.85);
        rise(r.md, fin(lt, T.mode - 0.1, 0.4), 0, 0, 0.85);
        rise(r.who, fin(lt, T.mode + 0.25, 0.45), 10);
        sty(r.g, 'width', `${(+r.g.dataset.w * easeOut(prog(lt, T.gen - 0.1, T.gen + 1.0))).toFixed(1)}px`);
        sty(r.c, 'width', `${(+r.c.dataset.w * easeOut(prog(lt, T.cus - 0.1, T.cus + 0.8))).toFixed(1)}px`);
        [T.pre, T.waits, T.fpw].forEach((t, i) => {
          const p = fin(lt, t - 0.1, 0.35);
          sty(r.h[i], 'background', `rgba(255,122,51,${(0.3 * p).toFixed(3)})`);
          sty(r.h[i], 'color', p > 0.5 ? '#ffd0b0' : '#cbd5e1');
        });
      },
      isMoving(lt, dur, sc) {
        const T = T19(sc);
        return inWin(lt, [[T.r2 - 0.4, T.r2 + 0.2], [T.r3 - 0.4, T.r3 + 0.2], [T.gen - 0.1, T.gen + 0.8]]);
      },
      sfx(sc) {
        const T = T19(sc);
        return [
          { t: T.r1 - 0.3, name: 'tick', gain: 0.26 }, { t: T.sb - 0.1, name: 'pop', gain: 0.22 }, { t: T.mode - 0.1, name: 'pop', gain: 0.22 },
          { t: T.r2 - 0.4, name: 'tick', gain: 0.26 }, { t: T.gen - 0.1, name: 'whoosh', gain: 0.18 },
          { t: T.r3 - 0.4, name: 'tick', gain: 0.26 }, { t: T.pre - 0.1, name: 'pop', gain: 0.18 }, { t: T.waits - 0.1, name: 'pop', gain: 0.18 }, { t: T.fpw - 0.1, name: 'pop', gain: 0.18 },
        ];
      },
    };
  }

  // ==================================================================================
  // s20 — Honest ASH / AAS & gaps.wait.events
  // Opens with a wide-audience explainer (what ASH and AAS mean) in the right-hand sidebar, which then morphs into the legend.
  // Exact canonical ASH colors (K.ASH_COLORS) + a dedicated gray uninstrumented band from frame one,
  // plus a dashed "CPU cores (4 vCPU)" reference line at y = 4: quiet load sits under it, the COPY surge goes over it.
  // ==================================================================================
  {
    const C = K.ASH_COLORS;
    const NB = 30, PX0 = 112, PX1 = 1050, PYT = 96, PYB = 546, VM = 8, CORES = 4;
    const step = (PX1 - PX0) / NB, BW = 22;
    const yv = v => (PYB - PYT) * v / VM;                    // linear, 0-based
    const Y4 = PYB - yv(CORES);                              // the 4 vCPU reference line
    const ramp = i => clamp(Math.min(i - 9, 27 - i) / 2);  // COPY job active ~buckets 10..26
    // baseline load stays under the 4 vCPU line; the COPY job pushes active sessions well above it
    const DATA = Array.from({ length: NB }, (_, i) => ({
      CPU: 1.3 + 0.24 * Math.sin(i * 0.9) + 0.14 * Math.sin(i * 2.3),
      IO: 0.6 + 0.16 * Math.sin(i * 1.3 + 1),
      Buffer: 0.26 + 0.09 * Math.sin(i * 0.7 + 2),
      Lock: 0.2 + 0.07 * Math.sin(i) + (i >= 17 && i <= 21 ? 0.6 * Math.sin((i - 16) / 6 * Math.PI) : 0),
      LWLock: 0.17 + 0.06 * Math.sin(i * 1.9),
      COPY: ramp(i) * (2.5 + 0.35 * Math.sin(i * 1.1)),
      REST: 0.5 + 0.15 * Math.sin(i * 1.5 + 0.5),
    }));
    const ORDER = ['CPU', 'IO', 'Buffer', 'Lock', 'LWLock', 'COPY', 'REST'];
    function chartSVG(after) {
      const ticks = [0, 2, 4, 6, 8].map(v => `<line x1="${PX0}" x2="${PX1}" y1="${PYB - yv(v)}" y2="${PYB - yv(v)}" stroke="${v ? '#1a2030' : '#3a4559'}" stroke-width="${v ? 1.5 : 2}"/><text x="${PX0 - 16}" y="${PYB - yv(v) + 7}" text-anchor="end" font-family="JetBrains Mono" font-size="20" fill="#7d8799">${v}</text>`).join('');
      const bars = DATA.map((d, i) => {
        let acc = 0;
        const segs = ORDER.map(k => {
          const h = yv(d[k]);
          const col = k === 'COPY' ? (after ? C.IO : C.Uninstrumented) : k === 'REST' ? C.Uninstrumented : C[k];
          const rr = `<rect x="0" y="${(-acc - h).toFixed(2)}" width="${BW}" height="${Math.max(0, h - 0.6).toFixed(2)}" fill="${col}"/>`;
          acc += h;
          return rr;
        }).join('');
        return `<g class="bar" data-x="${(PX0 + step * i + (step - BW) / 2).toFixed(2)}" transform="translate(${(PX0 + step * i + (step - BW) / 2).toFixed(2)} ${PYB}) scale(1 0)">${segs}</g>`;
      }).join('');
      return `<svg class="s3-a" style="left:0;top:0" width="1084" height="606" viewBox="0 0 1084 606">${ticks}
        <text transform="translate(42 ${(PYT + PYB) / 2}) rotate(-90)" text-anchor="middle" font-family="Inter" font-weight="600" font-size="21" fill="#9aa6b8">Active sessions (AAS)</text>
        <text x="${PX1}" y="${PYB + 40}" text-anchor="end" font-family="Inter" font-weight="500" font-size="20" fill="#7d8799">time →</text>${bars}
        <defs><clipPath id="s20cores${after ? 1 : 0}"><rect class="corec" x="${PX0 - 2}" y="${Y4 - 44}" width="0" height="60"/></clipPath></defs>
        <g clip-path="url(#s20cores${after ? 1 : 0})">
          <line x1="${PX0}" x2="${PX1}" y1="${Y4}" y2="${Y4}" stroke="#0b0e14" stroke-width="6" opacity=".6"/>
          <line x1="${PX0}" x2="${PX1}" y1="${Y4}" y2="${Y4}" stroke="#f6f7f9" stroke-width="2.5" stroke-dasharray="12 8"/>
          <g font-family="Inter" font-weight="700" font-size="20" fill="#f6f7f9" stroke="#0d1018" stroke-width="5" stroke-linejoin="round" paint-order="stroke">
            <text x="${PX0 + 12}" y="${Y4 - 13}">${CORE_LABEL}</text>
            <text x="${PX1 - 6}" y="${Y4 - 13}" text-anchor="end">${CORES} vCPU</text>
          </g>
        </g></svg>`;
    }
    const sw = c => `<i style="flex:none;width:22px;height:22px;border-radius:5px;background:${c}"></i>`;
    const li = (top, c, name, sub = '', cls = '') => `<div class="s3-a ${cls}" style="left:0;top:${top}px;display:flex;align-items:flex-start;gap:16px">${sw(c)}
      <div><div style="font:700 24px/1 var(--sans);color:#e9edf3;white-space:nowrap">${name}</div>${sub ? `<div style="margin-top:10px;font:500 21px/1.2 var(--sans);color:#9aa6b8;white-space:nowrap">${sub}</div>` : ''}</div></div>`;
    const GRAY_SUB = '(wait_event IS NULL · most tools paint green as CPU)';
    const CORE_LABEL = 'CPU cores · rough capacity reference';
    // wide-audience definitions shown in the sidebar before it morphs into the legend
    const DEFS = [
      ['ASH', 'Active Session History', 'Periodic snapshots by observability tools', '(e.g., every 1 s · what busy queries wait on)', '#ffa46b'],
      ['AAS', 'Average Active Sessions', 'Average busy sessions over time', '', '#8fb8ff'],
    ];
    const EX_Y = [66, 290], EX_H = [206, 164];
    const explainer = `<div class="s3-a s20-exp" style="left:1160px;top:36px;width:580px;height:500px;z-index:4">
        <div class="s3-kick s3-a s20-ek" style="left:0;top:30px">How to read this chart</div>
        ${DEFS.map(([abbr, full, what, sub, col], i) => `<div class="s3-card s20-ec" style="left:0;top:${EX_Y[i]}px;width:580px;height:${EX_H[i]}px;box-shadow:inset 0 1px 0 rgba(255,255,255,.07)">
          <div class="s3-a" style="left:30px;top:28px;display:flex;align-items:baseline;gap:16px;white-space:nowrap">
            <span style="font:800 46px/1 var(--sans);letter-spacing:-.02em;color:${col}">${abbr}</span>
            <span style="font:600 24px/1 var(--sans);color:#9aa6b8">${full}</span></div>
          <div class="s3-a" style="left:30px;top:100px;font:600 25px/1.2 var(--sans);letter-spacing:-.01em;color:#e9edf3;white-space:nowrap">${what}</div>
          ${sub ? `<div class="s3-a" style="left:30px;top:146px;font:500 23px/1.2 var(--sans);color:#9aa6b8;white-space:nowrap">${sub}</div>` : ''}
        </div>`).join('')}
      </div>`;
    // always-visible legend entry for the dashed reference line (same spot in both layers)
    const coreLi = `<i class="s3-a s20-cdiv" style="left:0;right:0;top:532px;height:1.5px;background:#1a2030"></i>
      <div class="s3-a s20-coreli" style="left:0;top:554px;display:flex;align-items:center;gap:16px;white-space:nowrap">
        <svg width="22" height="22" viewBox="0 0 22 22" style="flex:none"><line x1="0" y1="11" x2="22" y2="11" stroke="#f6f7f9" stroke-width="2.5" stroke-dasharray="7 4"/></svg>
        <span style="font:700 24px/1 var(--sans);color:#e9edf3">CPU cores (${CORES} vCPU)<span style="font-weight:500;font-size:21px;color:#9aa6b8"> · rough capacity guide</span></span></div>`;
    function layer(after) {
      const leg = after
        ? li(70, C.Uninstrumented, 'Uninstrumented', GRAY_SUB) +
          li(236, C.IO, '<span class="s3-mono" style="font-size:22px">IO:CopyFromRead · IO:CopyToWrite</span>', '<span style="color:#9be08f;font-weight:700">NEW IN PG 19</span> · COPY FROM / TO', 's20-copyli') +
          li(322, C.LWLock, 'LWLock') + li(364, C.Lock, 'Lock') + li(406, C.Buffer, 'Buffer') + li(448, C.IO, 'IO') + li(490, C.CPU, 'CPU')
        : li(70, C.Uninstrumented, 'Uninstrumented', GRAY_SUB) +
          li(236, C.LWLock, 'LWLock') + li(284, C.Lock, 'Lock') + li(332, C.Buffer, 'Buffer') + li(380, C.IO, 'IO') + li(428, C.CPU, 'CPU');
      return `<div class="s3-layer ${after ? 's20-after' : 's20-before'}">
        <div class="s3-card" style="left:36px;top:36px;width:1084px;height:606px">${chartSVG(after)}
          <div class="s3-kick s3-a" style="left:36px;top:30px">ASH · active sessions by wait event · linear, from 0</div></div>
        <div class="s3-a" style="left:1160px;top:36px;width:580px;height:606px">
          <div class="s3-a s20-leg" style="left:0;top:0;width:580px;height:520px">
            <div class="s3-kick s3-a" style="left:0;top:30px">Wait event (top → bottom)</div>${leg}
            ${after ? '<div class="p-pill green s20-pill2" style="left:2px;top:166px;--px:16px">Smaller blind spot in Postgres 19</div>'
                    : '<i class="p-ring nodim s20-rl s3-a" style="left:-16px;top:60px;width:592px;height:82px"></i><div class="p-pill s20-pill1" style="left:2px;top:166px;--px:16px">Uninstrumented blind spot — not CPU</div>'}
          </div>${coreLi}
        </div></div>`;
    }
    const T20 = sc => times(sc, w => ({
      ash: w(/^ASH/i, 0.08, 1), avg: w(/^Average/i, 0.27), compare: w(/^Compare/i, 0.36),
      split: w(/^split/i, 0.53), unins: w(/^Uninstrumented/i, 0.61), paint: w(/^painted/i, 0.64),
      most: w(/^most$/i, 0.66), closes: w(/^closes/i, 0.73), list: w(/^list$/i, 0.78),
      copy: w(/^COPY$/, 0.84), commit: w(/^commit/i, 0.86), wal: w(/^WAIT$/, 0.89),
      open: w(/^open$/i, 0.94), still: w(/^still$/i, 0.95), coverage: w(/^honest/i, 0.985),
    }));
    // screenshot camera (eff. scale 0.776 of the 2x capture; column centred in the 1077 px viewport)
    const ZOOM = 1.96, SX = 517, VH = 536, DY = 18;
    S.s20 = {
      mount(wrap) {
        const A = `<div class="s3-bt s20-A">${layer(true)}${layer(false)}${explainer}</div>`;
        const item = (top, c, ev, sub, cls) => `<div class="s3-a ${cls}" style="left:30px;top:${top}px;width:540px">
          <div style="display:flex;align-items:center;gap:14px">${sw(c)}<span class="s3-mono" style="font:700 22px/1 var(--mono);color:#e9edf3;white-space:nowrap">${ev}</span></div>
          <div style="margin:12px 0 0 36px;font:500 22px/1.25 var(--sans);color:#9aa6b8">${sub}</div></div>`;
        const B = `
          <div class="s3-bt s20-B">
            <div class="s3-a" style="left:36px;top:28px;width:1080px;height:${VH + 36}px">${K.makeShotFrame('shots/site_gaps_wait.png', 'gaps.wait.events', 'UNINSTRUMENTED WAIT EVENTS LIST')}</div>
            <div class="p-pill c s20-badge" style="left:576px;top:614px">More open gaps remain · gaps.wait.events</div>
            <div class="s3-card s3-a" style="left:1146px;top:28px;width:594px;height:622px">
              <div class="s3-kick green s3-a" style="left:30px;top:30px">Gaps closed in Postgres 19</div>
              ${item(72, C.IO, 'IO:CopyFromRead · IO:CopyToWrite', 'COPY FROM / TO on pipes, files, programs', 's20-i0')}
              ${item(168, C.Timeout, 'Timeout:CommitDelay', '<span class="s3-mono" style="font:500 21px/1 var(--mono);color:#aeb7c7">commit_delay</span> waits', 's20-i1')}
              <i class="s3-a" style="left:30px;right:30px;top:258px;height:1.5px;background:#232a39"></i>
              <div class="s3-kick blue s3-a s20-k2" style="left:30px;top:282px">New in 19 · instrumented day 1</div>
              ${item(324, C.IPC, 'IPC:WaitForWalReplay · Write · Flush', 'WAIT FOR LSN command', 's20-i2')}
              <i class="s3-a" style="left:30px;right:30px;top:414px;height:1.5px;background:#232a39"></i>
              <div class="s3-a s20-open" style="left:30px;top:440px;width:534px">
                <div class="s3-kick orange">Ongoing effort</div>
                <div style="margin-top:16px;font:700 30px/1.2 var(--sans);color:#e9edf3">Postgres 19 moves coverage meaningfully forward</div>
              </div>
            </div>
          </div>`;
        const r = K.mountShell(wrap, {
          h1Html: 'ASH &amp; AAS: <em>closing wait-event blind spots.</em>',
          subHtml: 'Tracked on gaps.wait.events (maintained by Nik) — real wins in 19, with more gaps still open.',
          bodyHtml: A + B, withSweep: true,
        });
        const vp = $(wrap, '.s20-B .shot-viewport');
        vp.insertAdjacentHTML('beforeend', `<img src="shots/site_gaps_wait_table.png" alt="gaps.wait.events" style="position:absolute;left:0;top:0;width:100%;height:auto;transform-origin:0 0">
          <i class="p-ring soft s20-rf" style="left:94px;top:${70 - DY}px;width:908px;height:54px"></i>
          <i class="p-ring soft s20-ro" style="left:62px;top:${186 - DY}px;width:968px;height:358px"></i>`);
        const imgs = $$(vp, 'img');
        sty(imgs[0], 'position', 'absolute'); sty(imgs[0], 'left', '0'); sty(imgs[0], 'top', '0');
        wrap.__r = {
          ...r, A: $(wrap, '.s20-A'), B: $(wrap, '.s20-B'), before: $(wrap, '.s20-before'),
          bars: $$(wrap, '.s20-A .bar'), exp: $(wrap, '.s20-exp'), ek: $(wrap, '.s20-ek'), ecs: $$(wrap, '.s20-ec'), legs: $$(wrap, '.s20-leg'),
          corec: $$(wrap, '.s20-A .corec'), coreli: $$(wrap, '.s20-coreli'), cdiv: $$(wrap, '.s20-cdiv'), k2: $(wrap, '.s20-k2'), rl: $(wrap, '.s20-rl'), pill1: $(wrap, '.s20-pill1'), pill2: $(wrap, '.s20-pill2'), copyli: $(wrap, '.s20-copyli'),
          imgs, rf: $(wrap, '.s20-rf'), ro: $(wrap, '.s20-ro'), badge: $(wrap, '.s20-badge'),
          items: [0, 1, 2].map(i => $(wrap, '.s20-i' + i)), open: $(wrap, '.s20-open'),
        };
      },
      seek(lt, dur, sc, kit, root) {
        const r = root.__r, T = T20(sc);
        const tB = T.list - 0.2;                                             // "...gaps.wait.events, | the list of uninstrumented wait events Nik maintains..."
        beats([r.A, r.B], [tB], lt);
        // A — stacked ASH bars grow in (linear 0..8); the gray uninstrumented band is there from the very beginning
        const n = r.bars.length / 2;
        r.bars.forEach((b, j) => {
          const i = j % n;
          const g = easeOut(prog(lt, 0.4 + i * 0.05, 1.0 + i * 0.05));
          att(b, 'transform', `translate(${b.dataset.x} ${PYB}) scale(1 ${g.toFixed(4)})`);
        });
        // the dashed 4 vCPU reference line draws in left -> right on "Compare AAS to your CPU core count..."
        const cl = easeInOut(prog(lt, T.compare - 0.15, T.compare + 0.95));
        r.corec.forEach(c => att(c, 'width', ((PX1 - PX0 + 4) * cl).toFixed(1)));
        r.coreli.forEach(l => rise(l, fin(lt, T.compare + 0.4, 0.45), 8));
        r.cdiv.forEach(l => sty(l, 'opacity', fin(lt, T.compare + 0.4, 0.45).toFixed(3)));
        // wide-audience explainer first (what ASH / AAS mean), then morphs into wait-event legend on "split by wait event"
        const tM = T.split - 0.15, xo = easeInOut(prog(lt, tM, tM + 0.3)), li2 = easeOut(prog(lt, tM + 0.24, tM + 0.66));
        rise(r.ek, fin(lt, 0.3, 0.4), 8);
        rise(r.ecs[0], fin(lt, 0.45, 0.5), 16);
        rise(r.ecs[1], fin(lt, Math.min(T.avg - 0.2, 1.2), 0.5), 16);
        sty(r.exp, 'opacity', (1 - xo).toFixed(3));
        sty(r.exp, 'visibility', xo >= 0.999 ? 'hidden' : 'visible');
        sty(r.exp, 'transform', `translateY(${(-14 * xo).toFixed(2)}px)`);
        r.legs.forEach(l => rise(l, li2, 14));
        ring(r.rl, win(lt, T.paint - 0.15, T.closes - 0.4, 0.4, 0.25));        // "...gets painted green as CPU"
        pill(r.pill1, fin(lt, T.unins - 0.15, 0.45), false);                 // "Uninstrumented work..."
        const tS = T.closes - 0.2;                                           // "Postgres 19 closes real gaps"
        const sp = easeInOut(prog(lt, tS, tS + 1.4));
        K.updateSweep(r.sweep, r.before, lt < tB ? sp : 1);
        if (lt >= tB) { sty(r.sweep, 'display', 'none'); }
        pill(r.pill2, fin(lt, tS + 1.45, 0.45), false);
        const cp = Math.sin(Math.PI * prog(lt, T.copy - 0.1, T.copy + 1.4));
        sty(r.copyli, 'filter', `drop-shadow(0 0 ${(14 * cp).toFixed(1)}px rgba(87,148,242,.9))`);
        // B — the real gaps.wait.events pages: intro, then the I/O gaps table
        const t1 = tB + 0.9, t2 = tB + 2.1, tI = tB + 2.4;
        const pan = easeInOut(prog(lt, t1, t2));
        const sw2 = easeInOut(prog(lt, tI, tI + 0.8));
        setImg(r.imgs[0], ZOOM, SX, lerp(60, 740, pan) + VH * sw2);
        setImg(r.imgs[1], ZOOM, SX, 103.5 + DY - VH * (1 - sw2));
        sty(r.imgs[1], 'visibility', sw2 > 0 ? 'visible' : 'hidden');
        ring(r.rf, win(lt, tI + 0.9, T.open - 0.3, 0.4, 0.3));
        ring(r.ro, fin(lt, T.open - 0.1, 0.45));
        pill(r.badge, fin(lt, T.open - 0.1, 0.45));
        [T.copy - 0.1, T.commit - 0.1, T.wal - 0.1].forEach((t, i) => rise(r.items[i], fin(lt, t, 0.45), 0, 20));
        rise(r.k2, fin(lt, T.wal - 0.3, 0.4), 0, 14);
        rise(r.open, fin(lt, T.coverage - 0.9, 0.5), 14);
      },
      isMoving(lt, dur, sc) {
        const T = T20(sc), tB = T.list - 0.2, tS = T.closes - 0.2;
        return inWin(lt, [[0.4, 2.6], [T.compare - 0.15, T.compare + 1.0], [tS, tS + 1.4], [tB, tB + 0.8], [tB + 0.9, tB + 2.1], [tB + 2.4, tB + 3.2]]);
      },
      sfx(sc) {
        const T = T20(sc), tB = T.list - 0.2, tS = T.closes - 0.2;
        return [
          { t: 0.4, name: 'whoosh', gain: 0.18 }, { t: T.compare - 0.1, name: 'tick', gain: 0.18 },
          { t: T.split - 0.15, name: 'tick', gain: 0.18 }, { t: T.unins - 0.15, name: 'pop', gain: 0.26 },
          { t: T.paint - 0.15, name: 'tick', gain: 0.22 }, { t: tS, name: 'whoosh', gain: 0.34 },
          { t: tS + 1.45, name: 'pop', gain: 0.26 }, { t: tB, name: 'whoosh', gain: 0.3 },
          { t: tB + 2.4, name: 'whoosh', gain: 0.2 }, { t: T.copy - 0.1, name: 'tick', gain: 0.2 },
          { t: T.commit - 0.1, name: 'tick', gain: 0.2 }, { t: T.wal - 0.1, name: 'tick', gain: 0.2 },
          { t: T.open - 0.1, name: 'pop', gain: 0.26 }, { t: T.coverage - 0.9, name: 'chime', gain: 0.2 },
        ];
      },
    };
  }

})();
