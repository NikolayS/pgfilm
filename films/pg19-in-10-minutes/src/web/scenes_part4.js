// Postgres 19 v8 — part 4: s21..s26 (Engine speedups, pgbench, breaking changes, upgrade advice, outro)
// Every scene is a pure function of local time: seek(lt) fully determines the frame.
(function () {
  'use strict';
  window.SCENES = window.SCENES || {};
  const SC = window.SCENES;
  const K = window.PRISM;
  const { clamp, prog, easeOut, easeInOut, easeOutBack, lerp } = K;

  // ------------------------------------------------------------------ scoped styles (part 4 only)
  const CSS = `
  .s4-mono { font-family: var(--mono); font-variant-ligatures: none; letter-spacing: -0.02em; }
  .s4-noarrow::before { display: none !important; }

  /* ---------- s21: major engine speedups grid ---------- */
  .s21-grid { position: absolute; left: 40px; top: 36px; right: 40px; bottom: 36px; display: grid;
    grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); gap: 28px; }
  .s21-c { position: relative; border-radius: 20px; padding: 26px 30px 0;
    background: linear-gradient(160deg, #141a27 0%, #0e121b 60%, #0c0f16 100%);
    border: 1.5px solid rgba(255,255,255,0.08); box-shadow: inset 0 1px 0 rgba(255,255,255,0.06); }
  .s21-hl { position: absolute; inset: -1.5px; border-radius: 20px; border: 2px solid #ff7a33; opacity: 0; pointer-events: none;
    box-shadow: 0 0 26px 2px rgba(255,122,51,0.38), inset 0 0 22px rgba(255,122,51,0.12); }
  .s21-c.blue .s21-hl { border-color: #5794F2; box-shadow: 0 0 26px 2px rgba(87,148,242,0.4), inset 0 0 22px rgba(87,148,242,0.12); }
  .s21-n { font: 700 20px/1 var(--mono); letter-spacing: 0.06em; color: #7d8799; }
  .s21-t { margin-top: 12px; font: 800 33px/1.05 var(--sans); letter-spacing: -0.032em; color: #f6f7f9; white-space: nowrap; }
  .s21-d { margin-top: 10px; font: 500 20px/1.2 var(--sans); color: #9aa6b8; text-wrap: balance; }
  .s21-d code { white-space: nowrap; }
  .s21-d code, .s21-t code { font: 600 0.92em/1 var(--mono); letter-spacing: -0.03em; color: #dfe4ec; }
  .s21-v { position: absolute; left: 30px; right: 30px; bottom: 24px; height: 112px; }
  /* 1: io bars */
  .io-bars { position: absolute; left: 0; bottom: 0; display: flex; gap: 12px; align-items: flex-end; height: 100px; }
  .io-bars i { position: relative; width: 30px; height: 100px; border-radius: 7px; background: #161c29; border: 1.5px solid #232a39; overflow: hidden; }
  .io-bars i b { position: absolute; left: 0; right: 0; bottom: 0; height: 100%; background: linear-gradient(180deg, #7fb0ff, #5794F2); transform-origin: 50% 100%; }
  .io-lbl { position: absolute; right: 0; bottom: 0; text-align: right; }
  .io-lbl b { display: block; font: 800 58px/1 var(--sans); letter-spacing: -0.04em; color: #5794F2; font-variant-numeric: tabular-nums; }
  .io-lbl span { display: block; margin-top: 8px; font: 600 20px/1 var(--mono); color: #9aa6b8; }
  /* 2: visibility map */
  .vm { position: absolute; left: 0; top: 4px; display: flex; gap: 10px; }
  .vm i { position: relative; width: 36px; height: 36px; border-radius: 7px; border: 1.5px solid #2a3142; background: #121722; }
  .vm i b { position: absolute; inset: -1.5px; border-radius: 7px; border: 1.5px solid #73BF69; background: rgba(115,191,105,0.32); opacity: 0; }
  .vm-tag { position: absolute; left: 0; bottom: 6px; display: flex; align-items: center; gap: 14px; }
  .vm-tag em { font: 700 20px/1 var(--mono); font-style: normal; letter-spacing: 0.08em; padding: 9px 12px; border-radius: 8px;
    background: rgba(115,191,105,0.16); color: #8fd486; border: 1.5px solid rgba(115,191,105,0.5); }
  .vm-tag span { font: 500 20px/1 var(--sans); color: #9aa6b8; }
  /* 3: plan tree */
  .pt { position: absolute; left: 0; top: 0; width: 100%; height: 112px; }
  .pt svg { position: absolute; left: 0; top: 0; }
  .pt-n { position: absolute; width: 128px; height: 42px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
    font: 700 21px/1 var(--mono); letter-spacing: 0.02em; }
  .pt-n.agg { background: rgba(255,122,51,0.16); border: 1.5px solid #ff7a33; color: #ffa46b; z-index: 2; }
  .pt-n.join { background: rgba(87,148,242,0.14); border: 1.5px solid #5794F2; color: #9cc2ff; }
  .pt-n.scan { background: #121722; border: 1.5px solid #2a3142; color: #8e9aaf; }
  /* 4: FK bars */
  .fk { position: absolute; left: 0; right: 0; top: 2px; display: grid; grid-template-columns: 118px 1fr; row-gap: 18px; align-items: center; }
  .fk em { font: 700 21px/1 var(--mono); font-style: normal; color: #9cc2ff; padding: 9px 0; text-align: center; border-radius: 8px;
    background: rgba(87,148,242,0.12); border: 1.5px solid rgba(87,148,242,0.45); }
  .fk .tr { position: relative; height: 22px; margin-left: 16px; border-radius: 6px; background: #161c29; border: 1.5px dashed #2a3142; }
  .fk .tr b { position: absolute; left: 0; top: -1.5px; bottom: -1.5px; border-radius: 6px; background: linear-gradient(90deg, #5fae56, #73BF69); }
  .fk .tr span { position: absolute; top: 50%; margin-top: -11px; font: 800 22px/22px var(--sans); color: #8fd486; }
  /* 5: TOAST */
  .tz { position: absolute; left: 0; right: 0; top: 18px; display: flex; align-items: center; gap: 26px; }
  .tz .old { position: relative; font: 600 40px/1 var(--mono); color: #7d8799; }
  .tz .old i { position: absolute; left: -6px; right: -6px; top: 52%; height: 4px; border-radius: 2px; background: #F2495C;
    box-shadow: 0 0 10px rgba(242,73,92,0.7); transform-origin: 0 50%; }
  .tz .arr { font: 700 40px/1 var(--sans); color: #ff7a33; }
  .tz .new { font: 800 52px/1 var(--mono); color: #ff7a33; letter-spacing: -0.03em; text-shadow: 0 0 22px rgba(255,122,51,0.45); }
  /* 6: SIMD sort */
  .sd { position: absolute; left: 0; bottom: 0; width: 300px; height: 104px; }
  .sd i { position: absolute; bottom: 0; width: 26px; border-radius: 5px 5px 2px 2px; }
  .sd .lane { position: absolute; bottom: -6px; height: 116px; border-radius: 9px; border: 2px solid #ff7a33; background: rgba(255,122,51,0.1); }
  .sd-chips { position: absolute; right: 0; bottom: 0; display: flex; flex-direction: column; gap: 10px; align-items: flex-end; }
  .sd-chips em { font: 700 20px/1 var(--mono); font-style: normal; padding: 9px 12px; border-radius: 8px; white-space: nowrap; }
  .sd-chips em.a { background: rgba(255,122,51,0.14); color: #ffa46b; border: 1.5px solid rgba(255,122,51,0.5); }
  .sd-chips em.b { background: rgba(87,148,242,0.12); color: #9cc2ff; border: 1.5px solid rgba(87,148,242,0.45); }

  /* ---------- s22: pgbench --continue-on-error (full-lens benchmark terminal + live telemetry) ---------- */
  .s22-term { position: absolute; left: 40px; top: 40px; width: 1052px; height: 598px; background: #080a10;
    border: 1px solid rgba(255,255,255,0.10); box-shadow: 0 24px 60px rgba(0,0,0,0.45); }
  .s22-term .p-tabbar { height: 52px; font-size: 19px; }
  .s22-body { position: relative; padding: 26px 32px 0; font: 500 23px/1.55 var(--mono); font-variant-ligatures: none; color: #d8dee9; white-space: pre; }
  .s22-cmd { font: 600 28px/1.5 var(--mono); letter-spacing: -0.02em; color: #eef1f6; }
  .s22-cmd .pr { color: #73BF69; font-weight: 800; }
  .s22-cmd .tc { border-radius: 4px; }
  .s22-caret { display: inline-block; width: 14px; height: 32px; margin: 0 0 -6px 3px; background: #f6f7f9; border-radius: 2px; }
  .s22-dim { color: #6b7689; }
  .s22-dim b { color: #aeb7c7; font-weight: 600; }
  .s22-ev { position: absolute; left: 32px; right: 32px; height: 84px; display: flex; align-items: center; gap: 20px;
    padding: 0 20px; border-radius: 12px; background: rgba(242,73,92,0.06); border: 1px solid rgba(242,73,92,0.30); }
  .s22-ev .cl { flex: none; font: 700 19px/1 var(--mono); letter-spacing: 0.04em; color: #7d8799; }
  .s22-ev .msg { flex: 1; font: 500 21px/1.38 var(--mono); color: #ff9aa6; white-space: pre; }
  .s22-ev .msg b { color: #F2495C; font-weight: 800; }
  .s22-ev .ok { flex: none; font: 800 20px/1 var(--mono); letter-spacing: 0.06em; padding: 11px 15px; border-radius: 9px;
    background: rgba(115,191,105,0.14); color: #8fd486; border: 1px solid rgba(115,191,105,0.6); }
  .s22-cli { position: absolute; left: 0; right: 0; bottom: 0; height: 92px; display: flex; align-items: center; gap: 24px;
    padding: 0 32px; border-top: 1px solid #1a1f2b; background: #0b0d13; }
  .s22-cli > span { flex: none; font: 700 20px/1 var(--mono); letter-spacing: 0.08em; color: #7d8799; }
  .s22-pips { display: grid; grid-template-columns: repeat(16, 22px); gap: 8px 10px; }
  .s22-pips i { width: 22px; height: 14px; border-radius: 4px; background: #222a38; }
  .s22-cli > b { margin-left: auto; font: 800 26px/1 var(--mono); color: #73BF69; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .s22-tel { position: absolute; left: 1120px; top: 40px; width: 616px; height: 598px; border-radius: 16px; padding: 0 24px;
    background: linear-gradient(160deg, #121826 0%, #0c1018 60%, #0a0d14 100%); border: 1px solid rgba(255,255,255,0.10);
    box-shadow: 0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.05); display: flex; flex-direction: column; }
  .s22-th { flex: none; height: 66px; display: flex; align-items: center; gap: 12px; font: 700 19px/1 var(--mono); letter-spacing: 0.12em; color: #aeb7c7; }
  .s22-th i { width: 11px; height: 11px; border-radius: 50%; background: #73BF69; box-shadow: 0 0 12px #73BF69; }
  .s22-th span { margin-left: auto; font-weight: 500; letter-spacing: 0.02em; color: #6b7689; }
  .s22-tile { position: relative; border-radius: 14px; padding: 20px 24px; background: rgba(255,255,255,0.025); border: 1px solid rgba(255,255,255,0.10); }
  .s22-tile + .s22-tile { margin-top: 14px; }
  .s22-lbl { font: 700 17px/1 var(--mono); letter-spacing: 0.12em; color: #7d8799; }
  .s22-tps { margin-top: 12px; display: flex; align-items: baseline; gap: 14px; }
  .s22-tps b { font: 800 88px/0.9 var(--sans); letter-spacing: -0.045em; color: #f6f7f9; font-variant-numeric: tabular-nums; }
  .s22-tps span { font: 800 28px/1 var(--mono); color: #5794F2; }
  .s22-spark { display: block; margin-top: 12px; }
  .s22-ab { display: flex; align-items: center; gap: 20px; }
  .s22-ab b { font: 800 68px/1 var(--sans); color: #73BF69; letter-spacing: -0.04em; }
  .s22-ab span { font: 700 26px/1.15 var(--sans); color: #e9edf3; }
  .s22-ab span em { display: block; margin-top: 6px; font: 500 19px/1 var(--mono); font-style: normal; color: #7d8799; }
  .s22-ss { border-color: rgba(242,73,92,0.32); background: rgba(242,73,92,0.05); }
  .s22-ss .code { margin-top: 12px; font: 800 30px/1 var(--mono); letter-spacing: -0.02em; color: #F2495C; white-space: nowrap; }
  .s22-ss .code span { font-weight: 500; color: #ff9aa6; }
  .s22-ss .cont { position: absolute; right: 22px; bottom: 20px; font: 800 20px/1 var(--mono); letter-spacing: 0.06em; padding: 11px 15px; border-radius: 9px;
    background: rgba(115,191,105,0.14); color: #8fd486; border: 1px solid rgba(115,191,105,0.6); }
  .s22-ss .n { margin-top: 16px; font: 500 20px/1 var(--mono); color: #9aa6b8; }

  /* ---------- s23: breaking changes 1–3 ---------- */
  .s23-rows { position: absolute; inset: 0; display: grid; grid-template-rows: repeat(3, 1fr); }
  .s23-r { position: relative; display: flex; align-items: center; gap: 52px; padding-left: 70px; border-top: 1.5px solid #1a2030; }
  .s23-r:first-child { border-top: 0; }
  .s23-r > b { flex: none; width: 220px; font: 800 150px/1 var(--sans); letter-spacing: -0.055em; font-variant-numeric: tabular-nums; }
  .s23-l1 { font: 800 54px/1.05 var(--sans); letter-spacing: -0.035em; color: #f6f7f9; white-space: nowrap; }
  .s23-l1 code { position: relative; font: 700 0.9em/1 var(--mono); letter-spacing: -0.04em; color: #e2e8f0; }
  .s23-l1 .strike { position: absolute; left: -4px; right: -4px; top: 50%; height: 4px; border-radius: 3px; background: #F2495C;
    box-shadow: 0 0 12px rgba(242,73,92,0.7); transform-origin: 0 50%; }
  .s23-l1 .hot { display: inline-block; }
  .s23-l2 { margin-top: 14px; font: 500 30px/1.2 var(--sans); color: #9aa6b8; white-space: nowrap; }
  .s23-l2 code { font: 500 0.92em/1 var(--mono); color: #cfd6e2; letter-spacing: -0.03em; }

  /* ---------- s24: breaking changes 4–5 ---------- */
  .s24-b { position: absolute; left: 0; right: 0; height: 339px; display: flex; }
  .s24-b + .s24-b { border-top: 1.5px solid #1a2030; }
  .s24-b > b { flex: none; width: 300px; padding-left: 70px; padding-top: 54px; font: 800 150px/1 var(--sans); letter-spacing: -0.055em; }
  .s24-c { flex: 1; padding: 44px 60px 0 0; }
  .s24-t { display: flex; align-items: center; height: 52px; font: 800 46px/1 var(--sans); letter-spacing: -0.034em; color: #f6f7f9; white-space: nowrap; }
  .s24-chips { margin-top: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px 20px; }
  .s24-chip { position: relative; display: flex; align-items: center; gap: 16px; height: 84px; padding: 0 22px; border-radius: 14px;
    background: #10141d; border: 1.5px solid #232a39; font: 600 25px/1 var(--sans); color: #cfd6e2; white-space: nowrap; }
  .s24-chip small { display: block; margin-top: 9px; font: 500 19px/1 var(--sans); color: #8792a6; }
  .s24-chip small code { font: 500 0.95em/1 var(--mono); color: #aeb7c7; }
  .s24-chip code { font: 700 0.94em/1 var(--mono); letter-spacing: -0.03em; color: #f6f7f9; }
  .s24-chip i { flex: none; width: 12px; height: 12px; border-radius: 3px; background: #F2495C; transform: rotate(45deg); }
  .s24-chip .lit { position: absolute; inset: -1.5px; border-radius: 14px; border: 2px solid #F2495C; background: rgba(242,73,92,0.08);
    box-shadow: 0 0 18px rgba(242,73,92,0.3); opacity: 0; pointer-events: none; }
  .s24-b5 .s24-c { padding-top: 36px; }
  .s24-map { position: relative; margin-top: 22px; height: 146px; }
  .s24-old, .s24-new { position: absolute; height: 62px; display: flex; align-items: center; padding: 0 20px; border-radius: 12px;
    font: 700 26px/1 var(--mono); letter-spacing: -0.03em; white-space: nowrap; }
  .s24-old { left: 0; width: 262px; background: #10141d; border: 1.5px solid #2a3142; color: #9aa6b8; }
  .s24-new { background: rgba(255,122,51,0.10); border: 1.5px solid #FF7A33; color: #ffb184; box-shadow: 0 0 16px rgba(255,122,51,0.18); }
  .s24-arr { position: absolute; left: 276px; height: 3px; width: 100px; background: #FF7A33; border-radius: 2px; transform-origin: 0 50%; }
  .s24-arr::after { content: ""; position: absolute; right: -2px; top: -7px; border-style: solid; border-color: transparent transparent transparent #FF7A33; border-width: 8px 0 8px 12px; }
  .s24-type { position: absolute; right: 0; top: 0; height: 62px; display: flex; align-items: center; gap: 12px; padding: 0 20px; border-radius: 12px;
    background: #10141d; border: 1.5px solid #2a3142; font: 700 24px/1 var(--mono); letter-spacing: -0.03em; white-space: nowrap; }
  .s24-type .k { font-weight: 500; color: #7d8799; }
  .s24-type .was { position: relative; color: #9aa6b8; }
  .s24-type .was i { position: absolute; left: -3px; right: -3px; top: 52%; height: 3px; border-radius: 2px; background: #7d8799; transform-origin: 0 50%; }
  .s24-type .to { color: #FF7A33; }
  .s24-type b { color: #ffb184; font-weight: 800; }
  .s24-foot { position: absolute; left: 70px; right: 60px; top: 278px; height: 38px; display: flex; align-items: center; gap: 16px; padding: 0 18px;
    border-radius: 10px; background: rgba(255,255,255,0.022); border: 1px solid rgba(255,255,255,0.07); white-space: nowrap; }
  .s24-foot > span { flex: none; font: 700 15px/1 var(--mono); letter-spacing: 0.1em; color: #6b7689; }
  .s24-foot > div { font: 500 19px/1 var(--sans); color: #8792a6; }
  .s24-foot code { font: 500 0.95em/1 var(--mono); letter-spacing: -0.03em; color: #b4bdcb; }
  .s24-foot em { font-style: normal; color: #3e4759; padding: 0 6px; }
  .s24-pill { position: relative !important; margin-left: auto; background: #FF7A33 !important; color: #0b0e14 !important; }

  /* ---------- s25: test sooner / upgrade carefully ---------- */
  .s25-card { position: absolute; top: 40px; width: 828px; height: 598px; border-radius: 22px; padding: 42px 44px 0;
    background: linear-gradient(160deg, #141a27 0%, #0e121b 58%, #0b0e14 100%); }
  .s25-card.dev { left: 40px; border: 1.5px solid rgba(115,191,105,0.45); box-shadow: 0 0 34px rgba(115,191,105,0.1), inset 0 1px 0 rgba(255,255,255,0.06); }
  .s25-card.prod { left: 908px; border: 1.5px solid rgba(242,73,92,0.5); box-shadow: 0 0 34px rgba(242,73,92,0.1), inset 0 1px 0 rgba(255,255,255,0.06); }
  .s25-glow { position: absolute; inset: -1.5px; border-radius: 22px; pointer-events: none; opacity: 0; }
  .dev .s25-glow { border: 2px solid #73BF69; box-shadow: 0 0 30px 2px rgba(115,191,105,0.35); }
  .prod .s25-glow { border: 2px solid #F2495C; box-shadow: 0 0 30px 2px rgba(242,73,92,0.35); }
  .s25-k { font: 700 20px/1 var(--mono); letter-spacing: 0.1em; }
  .dev .s25-k { color: #73BF69; } .prod .s25-k { color: #FF7A33; }
  .s25-t { margin-top: 18px; font: 800 54px/1 var(--sans); letter-spacing: -0.038em; color: #f6f7f9; white-space: nowrap; }
  .s25-q { position: relative; display: inline-block; margin-top: 18px; font: 500 30px/1.2 var(--sans); color: #c0c9d8; white-space: nowrap; }
  .s25-q u { position: absolute; left: 0; right: 0; bottom: -8px; height: 4px; border-radius: 2px; background: #FF7A33; transform-origin: 0 50%; text-decoration: none; }
  .s25-chips { margin-top: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .s25-chip { min-width: 0; height: 128px; border-radius: 16px; padding: 24px 20px 0; background: rgba(115,191,105,0.06); border: 1.5px solid rgba(115,191,105,0.38); overflow: hidden; }
  .s25-chip b { display: block; font: 700 21px/1 var(--mono); letter-spacing: -0.035em; color: #e6f7e2; white-space: nowrap; }
  .s25-chip span { display: block; margin-top: 16px; font: 500 20px/1.15 var(--sans); color: #9aa6b8; white-space: nowrap; }
  .s25-chip.rp span { color: #8fd486; font-weight: 600; }
  .s25-tk { margin-top: 44px; display: flex; flex-direction: column; gap: 22px; }
  .s25-row { display: flex; align-items: center; gap: 24px; height: 118px; padding: 0 26px; border-radius: 16px;
    background: rgba(242,73,92,0.06); border: 1.5px solid rgba(242,73,92,0.35); }
  .s25-row i { flex: none; width: 62px; height: 62px; border-radius: 14px; display: flex; align-items: center; justify-content: center;
    font: 800 30px/1 var(--sans); font-style: normal; color: #0b0e14; }
  .s25-row:nth-child(1) i { background: #F2495C; color: #fff; }
  .s25-row:nth-child(2) i { background: #FF7A33; }
  .s25-row b { font: 800 30px/1.15 var(--sans); letter-spacing: -0.025em; color: #f6f7f9; text-wrap: balance; }

  /* ---------- s26: outro ---------- */
  .s26-ban { position: absolute; left: 40px; top: 36px; width: 1696px; height: 236px; border-radius: 22px; display: flex; align-items: center; gap: 40px;
    padding: 0 48px; background: linear-gradient(120deg, rgba(255,122,51,0.12) 0%, #10141d 38%, #0d1119 100%);
    border: 1.5px solid rgba(255,122,51,0.42); box-shadow: 0 0 40px rgba(255,122,51,0.1), inset 0 1px 0 rgba(255,255,255,0.06); }
  .s26-likes { flex: none; display: flex; align-items: center; gap: 20px; padding: 26px 38px 28px 30px; border-radius: 24px; background: #ff7a33; color: #0b0e14;
    font: 800 80px/1 var(--sans); letter-spacing: -0.045em; box-shadow: 0 18px 50px rgba(255,122,51,0.35); white-space: nowrap; }
  .s26-likes svg { display: block; }
  .s26-arr { flex: none; font: 800 72px/1 var(--sans); color: #ff7a33; text-shadow: 0 0 24px rgba(255,122,51,0.45); }
  .s26-k { font: 700 20px/1 var(--mono); letter-spacing: 0.1em; color: #ff9a5c; }
  .s26-t { margin-top: 14px; font: 800 50px/1 var(--sans); letter-spacing: -0.036em; color: #f6f7f9; white-space: nowrap; }
  .s26-vs { margin-top: 14px; font: 700 28px/1 var(--mono); letter-spacing: -0.03em; color: #9cc2ff; white-space: nowrap; }
  .s26-vs span { color: #7d8799; font-weight: 500; }
  .s26-cta { margin-top: 16px; font: 600 25px/1 var(--sans); color: #c0c9d8; white-space: nowrap; }
  .s26-g { position: absolute; top: 300px; width: 547px; height: 240px; }
  .s26-name { position: absolute; top: 554px; width: 547px; text-align: center; font: 700 25px/1 var(--sans); color: #e9edf3; white-space: nowrap; }
  .s26-name span { font: 500 24px/1 var(--sans); color: #9aa6b8; }
  .s26-foot { position: absolute; left: 0; right: 0; top: 608px; text-align: center; font: 600 24px/1 var(--mono); letter-spacing: -0.02em; color: #ff9a5c; white-space: nowrap; }
  .s26-foot span { color: #7d8799; }
  `;
  const styleEl = document.createElement('style');
  styleEl.id = 'scenes-part4-css';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);
  // index.html has no icon link -> Chrome requests /favicon.ico (404). An inline empty icon keeps renders at 0 errors.
  if (!document.querySelector('link[rel~="icon"]')) {
    const ico = document.createElement('link');
    ico.rel = 'icon'; ico.href = 'data:,';
    document.head.appendChild(ico);
  }

  // ------------------------------------------------------------------ tiny helpers
  const $ = (s, r) => r.querySelector(s);
  const $$ = (s, r) => Array.from(r.querySelectorAll(s));
  const f3 = (v) => (+v).toFixed(3);
  const op = (el, v) => { if (el) el.style.opacity = f3(clamp(v)); };
  const tf = (el, v) => { if (el) el.style.transform = v; };
  // fade + rise in
  const rise = (el, p, dy = 18) => { if (!el) return; const e = easeOut(p); el.style.opacity = f3(e); el.style.transform = `translateY(${((1 - e) * dy).toFixed(2)}px)`; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  // pop: 0 -> overshoot -> 1 (for scale)
  const popS = (p) => (p <= 0 ? 0 : easeOutBack(p));
  // near: is lt within [a, a + w)?
  const near = (lt, a, w) => lt >= a && lt < a + w;

  // crop a high-DPI screenshot inside a shot-frame viewport:
  // show orig px (ox, oy) at viewport top-left with absolute scale a (CSS px per orig px)
  function cropShot(img, vpW, natW, ox, oy, a) {
    const k = vpW / natW;
    img.style.transform = `translate(${(-ox * a).toFixed(2)}px, ${(-oy * a).toFixed(2)}px) scale(${(a / k).toFixed(4)})`;
  }

  // ================================================================== s21 — major engine speedups
  const S21_ITEMS = [
    { n: '01', t: 'Async I/O Workers', d: 'Default auto-scaling: <code>io_min_workers = 2 .. io_max_workers = 8</code>', rx: /^async/i, fb: 0.21, c: 'blue' },
    { n: '02', t: 'Visibility Map', d: 'Plain <code>SELECT</code> marks pages all-visible —<br>future index-only scans skip heap fetches', rx: /^plain/i, fb: 0.33, c: '' },
    { n: '03', t: 'GROUP BY Pushdown', d: 'Aggregates run below joins, shrinking data early', rx: /^aggregates/i, fb: 0.5, c: 'blue' },
    { n: '04', t: 'Foreign-Key Checks', d: 'Faster <code>INSERT</code> / <code>UPDATE</code> validation', rx: /^foreign/i, fb: 0.6, c: '' },
    { n: '05', t: 'Default TOAST → LZ4', d: 'Newly stored values (text, JSON),<br>when built with LZ4', rx: /^toast/i, fb: 0.67, c: 'blue' },
    { n: '06', t: 'SIMD COPY FROM + Radix Sort', d: 'Vectorized bulk ingest &amp; sorting', rx: /^COPY/i, fb: 0.85, c: '' },
  ];
  const SD_H = [62, 30, 92, 46, 78, 22, 56, 100];
  const SD_RANK = SD_H.map((h) => SD_H.filter((x) => x < h).length);

  function s21Times(scene, kit) {
    return S21_ITEMS.map((it) => kit.wordTime(scene, it.rx, it.fb));
  }

  SC.s21 = {
    mount(wrap, scene, kit) {
      const vis = [
        // 1 io bars
        `<div class="io-bars">${Array.from({ length: 8 }, () => '<i><b></b></i>').join('')}</div>
         <div class="io-lbl"><b class="io-n">2</b><span>workers</span></div>`,
        // 2 visibility map
        `<div class="vm">${Array.from({ length: 10 }, () => '<i><b></b></i>').join('')}</div>
         <div class="vm-tag"><em>ALL-VISIBLE</em><span>set during the scan</span></div>`,
        // 3 plan tree
        `<div class="pt"><svg width="486" height="112"><g stroke="#3a4559" stroke-width="2.5" fill="none" stroke-linecap="round">
            <path d="M243 42 L124 70"/><path d="M243 42 L362 70"/></g></svg>
          <div class="pt-n agg">AGG</div><div class="pt-n join">JOIN</div><div class="pt-n scan" style="left:298px;top:70px">SCAN</div></div>`,
        // 4 FK
        `<div class="fk"><em>INSERT</em><div class="tr"><b></b><span>✓</span></div><em>UPDATE</em><div class="tr"><b></b><span>✓</span></div></div>`,
        // 5 TOAST
        `<div class="tz"><span class="old">pglz<i></i></span><span class="arr">→</span><span class="new">LZ4</span></div>`,
        // 6 SIMD sort
        `<div class="sd"><div class="lane"></div>${SD_H.map((h) => `<i style="height:${h}px"></i>`).join('')}</div>
         <div class="sd-chips"><em class="a">SIMD COPY FROM</em><em class="b">radix sort</em></div>`,
      ];
      const cards = S21_ITEMS.map((it, i) => `<div class="s21-c ${it.c}"><i class="s21-hl"></i>
          <div class="s21-n">${it.n}</div><div class="s21-t">${it.t}</div><div class="s21-d">${it.d}</div>
          <div class="s21-v">${vis[i]}</div></div>`).join('');
      kit.mountShell(wrap, {
        h1Html: 'Major speedups <em class="blue">under the hood.</em>',
        subHtml: 'I/O auto-scaling, visibility map, <code>GROUP BY</code> pushdown, faster FKs, LZ4, SIMD <code>COPY FROM</code>, radix sort.',
        bodyHtml: `<div class="s21-grid">${cards}</div>`,
      });
      const c = $$('.s21-c', wrap);
      wrap.__r = {
        cards: c, hl: c.map((e) => $('.s21-hl', e)), nums: c.map((e) => $('.s21-n', e)),
        io: $$('.io-bars i b', c[0]), ioN: $('.io-n', c[0]),
        vm: $$('.vm i b', c[1]), vmTag: $('.vm-tag', c[1]),
        agg: $('.pt-n.agg', c[2]), join: $('.pt-n.join', c[2]),
        fk: $$('.fk .tr', c[3]).map((tr) => ({ b: $('b', tr), s: $('span', tr) })),
        tzStrike: $('.tz .old i', c[4]), tzOld: $('.tz .old', c[4]), tzNew: $('.tz .new', c[4]), tzArr: $('.tz .arr', c[4]),
        sdBars: $$('.sd i', c[5]), sdLane: $('.sd .lane', c[5]), sdChips: $$('.sd-chips em', c[5]),
      };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s21Times(scene, kit);
      const tSix = kit.wordTime(scene, /^major/i, 0.05);
      // active index
      let act = -1;
      for (let i = 0; i < T.length; i++) if (lt >= T[i]) act = i;

      r.cards.forEach((el, i) => {
        const enter = easeOut(prog(lt, 0.35 + i * 0.12, 1.05 + i * 0.12));
        const on = easeOut(prog(lt, T[i], T[i] + 0.4));
        const next = i + 1 < T.length ? easeOut(prog(lt, T[i + 1], T[i + 1] + 0.4)) : 0;
        // dim 0.25 -> lit 1 -> settled 0.5 once the next card takes over
        let o = 0.25 + on * 0.75 - next * 0.5;
        o *= enter;
        el.style.opacity = f3(o);
        const lift = on * (1 - next);
        el.style.transform = `translateY(${((1 - enter) * 20 - lift * 4).toFixed(2)}px)`;
        op(r.hl[i], lift);
        // spoken "six" — card numbers glint once
        const g = Math.sin(prog(lt, tSix + i * 0.06, tSix + 0.7 + i * 0.06) * Math.PI);
        r.nums[i].style.color = g > 0.02 ? `rgba(255,122,51,${(0.45 + g * 0.55).toFixed(3)})` : '';
      });

      // per-card visual progress (starts slightly after the card lights up)
      const P = T.map((t) => easeInOut(prog(lt, t + 0.15, t + 1.7)));

      // 1 — io bars 2 -> 8
      const n = lerp(2, 8, P[0]);
      r.io.forEach((b, i) => { const f = clamp(n - i); b.style.transform = `scaleY(${f3(Math.max(0.0001, f))})`; b.style.opacity = f3(0.35 + 0.65 * f); });
      r.ioN.textContent = String(Math.round(n));

      // 2 — visibility map pages turn ALL-VISIBLE left-to-right
      r.vm.forEach((b, i) => op(b, prog(P[1], i * 0.08, i * 0.08 + 0.2)));
      rise(r.vmTag, prog(P[1], 0.7, 1), 10);

      // 3 — AGG moves below JOIN (swap with a gentle arc)
      const top = { x: 179, y: 0 }, bl = { x: 60, y: 70 };
      const p3 = P[2], arc = Math.sin(p3 * Math.PI) * 36;
      tf(r.agg, `translate(${lerp(top.x, bl.x, p3).toFixed(2)}px, ${lerp(top.y, bl.y, p3).toFixed(2)}px)`);
      tf(r.join, `translate(${(lerp(bl.x, top.x, p3) + arc).toFixed(2)}px, ${lerp(bl.y, top.y, p3).toFixed(2)}px)`);
      r.agg.style.left = '0px'; r.agg.style.top = '0px'; r.join.style.left = '0px'; r.join.style.top = '0px';

      // 4 — FK validation time bars shrink, checkmarks land
      r.fk.forEach((o, i) => {
        const p = prog(P[3], i * 0.15, 0.85 + i * 0.15);
        const w = lerp(100, 44, easeOut(p));
        o.b.style.width = `${w.toFixed(2)}%`;
        const e = easeOut(p);
        o.b.style.background = `rgb(${Math.round(lerp(58, 115, e))},${Math.round(lerp(69, 191, e))},${Math.round(lerp(89, 105, e))})`;
        o.s.style.left = `calc(${w.toFixed(2)}% + 14px)`;
        op(o.s, prog(p, 0.7, 1));
      });

      // 5 — pglz struck through -> LZ4
      tf(r.tzStrike, `scaleX(${f3(Math.max(0.0001, prog(P[4], 0, 0.45)))})`);
      op(r.tzOld, 1 - 0.4 * prog(P[4], 0.3, 0.6));
      op(r.tzArr, 0.25 + 0.75 * prog(P[4], 0.35, 0.6));
      const pn = prog(P[4], 0.5, 1);
      op(r.tzNew, 0.2 + 0.8 * pn);
      tf(r.tzNew, `scale(${f3(lerp(0.86, 1, popS(pn)))})`);

      // 6 — SIMD lanes sweep 4 values at a time, then the bars sort
      const p6 = easeInOut(prog(lt, T[5] + 0.15, T[5] + 3.2));
      const laneP = prog(p6, 0, 0.45);
      const sortP = easeInOut(prog(p6, 0.45, 1));
      const slot = 34;
      r.sdBars.forEach((b, i) => {
        const x = lerp(i, SD_RANK[i], sortP) * slot;
        b.style.left = `${(x + 4).toFixed(2)}px`;
        b.style.background = sortP > 0.5 ? '#ff7a33' : (laneP > 0 && Math.floor(i / 4) <= Math.floor(laneP * 1.999) ? '#5794F2' : '#2a3142');
      });
      const lx = laneP < 0.5 ? 0 : 4;
      r.sdLane.style.left = `${(lx * slot).toFixed(2)}px`;
      r.sdLane.style.width = `${(4 * slot).toFixed(2)}px`;
      op(r.sdLane, laneP > 0 && laneP < 1 ? 1 : 0);
      r.sdChips.forEach((c, i) => rise(c, prog(p6, 0.15 + i * 0.35, 0.4 + i * 0.35), 10));
    },
    isMoving(lt, dur, scene, kit) {
      if (lt < 1.8) return true;
      const T = s21Times(scene, kit);
      return T.some((t, i) => near(lt, t, i === 5 ? 3.3 : 1.8));
    },
    sfx(scene, kit) {
      const T = s21Times(scene, kit);
      return [{ t: kit.wordTime(scene, /^major/i, 0.05), name: 'tick', gain: 0.22 }]
        .concat(T.map((t) => ({ t, name: 'pop', gain: 0.26 })));
    },
  };

  // ================================================================== s22 — pgbench --continue-on-error
  const S22_CMD = '$ pgbench -c 32 -T 60 --continue-on-error -f workload.sql';
  const S22_FLAG = '--continue-on-error';
  const S22_BIN = 'pgbench';
  const S22_EV_CLIENT = [7, 19, 26]; // which client pip flashes on each error event
  // deterministic TPS trace (ramp-up then steady ~4.8k with small jitter, tiny dips at each error that never hit zero)
  const SPARK_W = 566, SPARK_H = 70, SPARK_N = 72, SPARK_MAX = 5600;
  const SPARK = (() => {
    let sd = 4807;
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return (sd >>> 8) / 16777216; };
    return Array.from({ length: SPARK_N }, (_, i) => {
      const ramp = easeOut(clamp(i / 9));
      const dip = [30, 42, 55].some((k) => i === k) ? 0.9 : 1;
      return 4807 * ramp * dip * (1 + (rnd() - 0.5) * 0.07);
    });
  })();

  function s22Times(scene, kit) {
    return {
      bin: kit.wordTime(scene, /^pgbench/i, 0.3),
      flag: kit.wordTime(scene, /continue-on-error/i, 0.39),
      clients: kit.wordTime(scene, /^clients/i, 0.5),
      ev: [kit.wordTime(scene, /^SQL/i, 0.75), kit.wordTime(scene, /^errors/i, 0.79), kit.wordTime(scene, /^aborting/i, 0.89)],
    };
  }

  SC.s22 = {
    mount(wrap, scene, kit) {
      const fi = S22_CMD.indexOf(S22_FLAG), bi = S22_CMD.indexOf(S22_BIN);
      const chars = Array.from(S22_CMD).map((ch, i) => {
        const cls = i === 0 ? 'pr' : (i >= fi && i < fi + S22_FLAG.length ? 'fc' : (i >= bi && i < bi + S22_BIN.length ? 'bn' : ''));
        return `<span class="tc ${cls}">${ch === ' ' ? ' ' : kit.esc(ch)}</span>`;
      }).join('');
      const ev = (y, c) => `<div class="s22-ev" style="top:${y}px"><span class="cl">client ${String(c).padStart(2, '0')}</span><div class="msg"><b>ERROR:</b>  duplicate key value violates\n        unique constraint "orders_pkey"</div><span class="ok">→ CONTINUED</span></div>`;
      kit.mountShell(wrap, {
        h1Html: 'pgbench: <em>--continue-on-error.</em>',
        subHtml: 'If you run benchmarks all the time — like we do — you’ll love this one.',
        bodyHtml: `
          <div class="p-term s22-term">
            <div class="p-tabbar"><i class="dot r"></i><i class="dot y"></i><i class="dot g"></i><b>bash — pgbench</b><span class="rtag">Postgres 19</span></div>
            <div class="s22-body"><div class="s22-cmd">${chars}<i class="s22-caret"></i></div><div class="s22-dim s22-l1">transaction type: <b>workload.sql</b></div><div class="s22-dim s22-l2">clients: <b>32</b> · duration: <b>60 s</b> · running…</div></div>
            ${S22_EV_CLIENT.map((c, i) => ev(214 + i * 98, c)).join('')}
            <div class="s22-cli"><span>CLIENTS</span><div class="s22-pips">${'<i></i>'.repeat(32)}</div><b class="s22-run">32/32 running</b></div>
          </div>
          <div class="s22-tel">
            <div class="s22-th"><i></i>LIVE TELEMETRY<span>-c 32 · -T 60</span></div>
            <div class="s22-tile s22-t1"><div class="s22-lbl">THROUGHPUT</div>
              <div class="s22-tps"><b class="tps">0</b><span>TPS</span></div>
              <svg class="s22-spark" width="${SPARK_W}" height="${SPARK_H}" viewBox="0 0 ${SPARK_W} ${SPARK_H}">
                <defs><linearGradient id="s22g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(87,148,242,0.34)"/><stop offset="100%" stop-color="rgba(87,148,242,0)"/></linearGradient></defs>
                <path class="s22-area" fill="url(#s22g)" d=""/><path class="s22-line" fill="none" stroke="#5794F2" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" d=""/>
                <circle class="s22-dot" r="5.5" fill="#f6f7f9" stroke="#5794F2" stroke-width="3" cx="0" cy="${SPARK_H}"/>
              </svg></div>
            <div class="s22-tile s22-t2"><div class="s22-ab"><b>0</b><span>aborted clients<em>every client still running</em></span></div></div>
            <div class="s22-tile s22-ss s22-t3"><div class="s22-lbl">LAST ERROR</div><div class="code">SQLSTATE 23505</div><div class="n">(unique_violation)</div><span class="cont">→ CONTINUED</span></div>
          </div>`,
      });
      wrap.__r = {
        chars: $$('.s22-cmd .tc', wrap), flag: $$('.s22-cmd .tc.fc', wrap), bin: $$('.s22-cmd .tc.bn', wrap), caret: $('.s22-caret', wrap),
        l1: $('.s22-l1', wrap), l2: $('.s22-l2', wrap), evs: $$('.s22-ev', wrap),
        term: $('.s22-term', wrap), tel: $('.s22-tel', wrap), cli: $('.s22-cli', wrap), pips: $$('.s22-pips i', wrap), run: $('.s22-run', wrap),
        tps: $('.s22-tps .tps', wrap), t1: $('.s22-t1', wrap), t2: $('.s22-t2', wrap), t3: $('.s22-t3', wrap),
        area: $('.s22-area', wrap), line: $('.s22-line', wrap), dot: $('.s22-dot', wrap), cont: $('.s22-t3 .cont', wrap),
      };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s22Times(scene, kit);
      rise(r.term, prog(lt, 0.15, 0.75), 18);
      rise(r.tel, prog(lt, 0.35, 0.95), 18);

      // typing (deterministic cadence) while the narrator sets it up
      const t0 = 0.45, t1 = 3.3, n = r.chars.length;
      const typed = Math.floor(clamp((lt - t0) / (t1 - t0)) * n + 1e-6);
      r.chars.forEach((c, i) => { c.style.display = i < typed ? '' : 'none'; });
      const typing = lt < t1 + 0.3;
      r.caret.style.opacity = typing ? '1' : (lt < 3.9 && Math.floor(lt * 2.5) % 2 === 0 ? '1' : '0');

      // "pgbench" -> blue, "--continue-on-error" -> ember highlight, both on their spoken words
      const bp = easeOut(prog(lt, T.bin, T.bin + 0.35));
      r.bin.forEach((c) => { c.style.color = bp > 0 ? `rgba(126,176,255,${f3(0.6 + 0.4 * bp)})` : ''; });
      const fp = easeOut(prog(lt, T.flag, T.flag + 0.4));
      r.flag.forEach((c) => {
        c.style.color = fp > 0 ? `rgb(${Math.round(lerp(238, 255, fp))},${Math.round(lerp(241, 150, fp))},${Math.round(lerp(246, 90, fp))})` : '';
        c.style.background = fp > 0 ? `rgba(255,122,51,${(0.2 * fp).toFixed(3)})` : '';
      });
      rise(r.l1, prog(lt, 3.45, 3.8), 8);
      rise(r.l2, prog(lt, 3.6, 3.95), 8);

      // clients strip: 32 pips go green as the run starts; each error flashes one pip crimson, then it continues
      const runP = prog(lt, 3.7, 4.5);
      r.pips.forEach((pip, i) => {
        const on = prog(runP, i / 40, i / 40 + 0.2);
        let col = on > 0.5 ? '#73BF69' : '#222a38';
        T.ev.forEach((t, k) => { if (i === S22_EV_CLIENT[k] - 1 && near(lt, t, 0.55)) col = '#F2495C'; });
        pip.style.background = col;
        pip.style.boxShadow = col === '#F2495C' ? '0 0 12px rgba(242,73,92,0.8)' : (on > 0.5 ? '0 0 6px rgba(115,191,105,0.35)' : 'none');
      });
      op(r.run, runP);

      // throughput: count-up to 4,807 TPS + live sparkline drawing left-to-right for the rest of the scene
      r.tps.textContent = fmt(4807 * easeOut(prog(lt, 3.9, 6.6)));
      const sp = prog(lt, 3.9, dur - 0.4);
      const head = sp * (SPARK_N - 1);
      const pts = [];
      for (let i = 0; i <= Math.floor(head); i++) pts.push([i, SPARK[i]]);
      const fr = head - Math.floor(head), j = Math.floor(head);
      if (fr > 0 && j + 1 < SPARK_N) pts.push([head, lerp(SPARK[j], SPARK[j + 1], fr)]);
      const X = (i) => (i / (SPARK_N - 1)) * (SPARK_W - 8) + 4, Y = (v) => SPARK_H - 4 - (v / SPARK_MAX) * (SPARK_H - 8);
      if (pts.length > 1) {
        const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
        r.line.setAttribute('d', d);
        r.area.setAttribute('d', `${d} L${X(pts[pts.length - 1][0]).toFixed(1)},${SPARK_H} L${X(0).toFixed(1)},${SPARK_H} Z`);
        const [li, lv] = pts[pts.length - 1];
        r.dot.setAttribute('cx', X(li).toFixed(1)); r.dot.setAttribute('cy', Y(lv).toFixed(1));
        r.dot.style.opacity = '1';
      } else {
        r.line.setAttribute('d', ''); r.area.setAttribute('d', ''); r.dot.style.opacity = '0';
      }

      // aborted clients stays 0 — glows on "clients" and again on "aborting"
      const gl = Math.max(Math.sin(prog(lt, T.clients, T.clients + 0.8) * Math.PI), Math.sin(prog(lt, T.ev[2], T.ev[2] + 0.9) * Math.PI));
      op(r.t2, 0.35 + 0.65 * easeOut(prog(lt, 3.9, 4.4)));
      r.t2.style.borderColor = gl > 0.01 ? `rgba(115,191,105,${f3(0.1 + 0.55 * gl)})` : '';
      r.t2.style.boxShadow = gl > 0.01 ? `0 0 ${(24 * gl).toFixed(1)}px rgba(115,191,105,${f3(0.3 * gl)})` : '';
      op(r.t1, 0.35 + 0.65 * easeOut(prog(lt, 3.7, 4.2)));

      // error events stream in on "errors" / "violations" / "aborting"
      r.evs.forEach((e, i) => {
        rise(e, prog(lt, T.ev[i], T.ev[i] + 0.4), 16);
        const ok = $('.ok', e);
        const pk = prog(lt, T.ev[i] + 0.3, T.ev[i] + 0.65);
        ok.style.opacity = f3(pk);
        ok.style.transform = `scale(${f3(lerp(0.8, 1, popS(pk)))})`;
      });
      // SQLSTATE tile lights on the first error; CONTINUED badge pops right after
      op(r.t3, 0.3 + 0.7 * easeOut(prog(lt, T.ev[0], T.ev[0] + 0.4)));
      const cp = prog(lt, T.ev[0] + 0.35, T.ev[0] + 0.7);
      r.cont.style.opacity = f3(cp);
      r.cont.style.transform = `scale(${f3(lerp(0.8, 1, popS(cp)))})`;
    },
    isMoving(lt, dur, scene, kit) {
      const T = s22Times(scene, kit);
      return lt < 1.0 || near(lt, T.flag, 0.5) || near(lt, 3.6, 0.9) || T.ev.some((t) => near(lt, t, 0.7));
    },
    sfx(scene, kit) {
      const T = s22Times(scene, kit);
      return [
        { t: 0.45, name: 'type', gain: 0.22 },
        { t: 3.35, name: 'click', gain: 0.3 },
        { t: T.flag, name: 'tick', gain: 0.22 },
        ...T.ev.map((t) => ({ t: t + 0.33, name: 'pop', gain: 0.24 })),
      ];
    },
  };

  // ================================================================== s23 — breaking changes 1–3
  const S23_ROWS = [
    { n: '01', c: '#FF7A33', l1: '<code>io_workers<i class="strike"></i></code> REMOVED',
      l2: 'Switch your config to <code>io_min_workers</code> &amp; <code>io_max_workers</code>' },
    { n: '02', c: '#5794F2', l1: '<code>max_locks_per_transaction</code>: 64 → <span class="hot" style="color:#5794F2">128</span>',
      l2: 'Internal lock sizing changed — double any custom value too' },
    { n: '03', c: '#F2495C', l1: '<code>json_array(select ...)</code> on 0 rows → <span class="hot s4-mono" style="color:#F2495C">[]</span>',
      l2: 'Empty JSON array instead of <code>NULL</code> — check code that expects <code>NULL</code>' },
  ];
  const s23Times = (scene, kit) => ({
    rows: [kit.wordTime(scene, /^one/i, 0.19), kit.wordTime(scene, /^two/i, 0.4), kit.wordTime(scene, /^three/i, 0.7)],
    removed: kit.wordTime(scene, /^removed/i, 0.26),
    v128: kit.wordTime(scene, /^128/, 0.51),
    empty: kit.wordTime(scene, /^empty/i, 0.84),
  });
  SC.s23 = {
    mount(wrap, scene, kit) {
      const rows = S23_ROWS.map((r) => `<div class="s23-r"><b style="color:${r.c}">${r.n}</b><div><div class="s23-l1">${r.l1}</div><div class="s23-l2">${r.l2}</div></div></div>`).join('');
      kit.mountShell(wrap, {
        h1Html: 'Before you upgrade: <em>groups 1 to 3.</em>',
        subHtml: 'Five major groups to check first — besides <code>jit = off</code>.',
        bodyHtml: `<div class="p-nums s23-rows">${rows}</div><i class="p-ring s23-ring" style="opacity:0"></i>`,
      });
      wrap.__r = { rows: $$('.s23-r', wrap), ring: $('.s23-ring', wrap), strike: $('.strike', wrap), hot: $$('.s23-l1 .hot', wrap) };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s23Times(scene, kit);
      r.rows.forEach((el, i) => rise(el, prog(lt, 0.4 + i * 0.25, 1.1 + i * 0.25), 22));
      // ring: appears on row 1, glides to rows 2 and 3
      const RH = 678 / 3;
      let y = 0;
      for (let i = 1; i < 3; i++) y = lerp(y, i, easeInOut(prog(lt, T.rows[i] - 0.1, T.rows[i] + 0.45)));
      Object.assign(r.ring.style, { left: '14px', width: '1748px', top: `${(y * RH + 12).toFixed(2)}px`, height: `${(RH - 24).toFixed(2)}px` });
      op(r.ring, prog(lt, T.rows[0] - 0.1, T.rows[0] + 0.35));
      // micro-beats
      tf(r.strike, `scaleX(${f3(Math.max(0.0001, easeOut(prog(lt, T.removed, T.removed + 0.45))))})`);
      const pop = (el, t) => { const p = prog(lt, t, t + 0.5); el.style.transform = `scale(${f3(p > 0 && p < 1 ? 1 + Math.sin(p * Math.PI) * 0.14 : 1)})`; };
      pop(r.hot[0], T.v128);
      pop(r.hot[1], T.empty);
    },
    isMoving(lt, dur, scene, kit) {
      const T = s23Times(scene, kit);
      return lt < 1.7 || T.rows.some((t) => near(lt, t - 0.1, 0.6)) || near(lt, T.removed, 0.5) || near(lt, T.v128, 0.5) || near(lt, T.empty, 0.5);
    },
    sfx(scene, kit) {
      const T = s23Times(scene, kit);
      return [...T.rows.map((t) => ({ t, name: 'thud', gain: 0.26 })), { t: T.removed, name: 'tick', gain: 0.2 }];
    },
  };

  // ================================================================== s24 — breaking changes 4–5
  const S24_CHIPS = [
    { h: '<code>RADIUS</code> auth removed', s: 'Drop <code>radius</code> lines from <code>pg_hba.conf</code>', rx: /^radius/i, fb: 0.03 },
    { h: '<code>MD5</code> logins warn by default', s: 'Plan the move to SCRAM-SHA-256', rx: /^md5/i, fb: 0.1 },
    { h: '<code>standard_conforming_strings</code> always on', s: 'Backslash escapes only inside <code>E&#39;...&#39;</code> strings', rx: /^standard/i, fb: 0.19 },
    { h: '<code>btree_gist</code> on <code>inet</code> / <code>cidr</code>', s: 'Indexes on IP-address columns block <code>pg_upgrade</code>', rx: /^btree_gist/i, fb: 0.32 },
  ];
  const S24_NEW = [
    { txt: 'BufferShared', x: 392 }, { txt: 'BufferShareExclusive', x: 642 }, { txt: 'BufferExclusive', x: 1016 },
  ];
  const s24Times = (scene, kit) => ({
    chips: S24_CHIPS.map((c) => kit.wordTime(scene, c.rx, c.fb)),
    five: kit.wordTime(scene, /^five/i, 0.52),
    pin: kit.wordTime(scene, /^bufferpin/i, 0.66),
    content: kit.wordTime(scene, /^buffercontent/i, 0.75),
    split: [kit.wordTime(scene, /^BufferShared\b/i, 0.78), kit.wordTime(scene, /^BufferShareExclusive/i, 0.82), kit.wordTime(scene, /^BufferExclusive/i, 0.87)],
    upd: kit.wordTime(scene, /^BufferExclusive/i, 0.92),
  });
  SC.s24 = {
    mount(wrap, scene, kit) {
      const chips = S24_CHIPS.map((c) => `<div class="s24-chip"><i></i><span>${c.h}<small>${c.s}</small></span><b class="lit"></b></div>`).join('');
      const dot = '<em>·</em>';
      const news = S24_NEW.map((n) => `<div class="s24-new s24-split" style="left:${n.x}px;top:84px">${n.txt}</div>`).join('');
      kit.mountShell(wrap, {
        h1Html: 'Before you upgrade: <em>groups 4 &amp; 5.</em>',
        subHtml: 'Auth deprecations, <code>pg_upgrade</code> blockers, and renamed wait events.',
        bodyHtml: `
          <div class="s24-b s24-b4" style="top:0"><b style="color:#F2495C">04</b><div class="s24-c">
            <div class="s24-t">Auth &amp; Upgrade Guardrails</div><div class="s24-chips">${chips}</div></div></div>
          <div class="s24-b s24-b5" style="top:339px"><b style="color:#FF7A33">05</b><div class="s24-c">
            <div class="s24-t">Buffer Wait Events Renamed &amp; Split<span class="p-pill s4-noarrow s24-pill">Update your monitoring dashboards</span></div>
            <div class="s24-map">
              <div class="s24-old s24-o1" style="top:0">BufferPin</div><i class="s24-arr s24-a1" style="top:30px"></i>
              <div class="s24-new s24-n1" style="left:392px;top:0">BufferCleanup</div>
              <div class="s24-type"><span class="k">type:</span><span class="was">BufferPin<i></i></span><span class="to">→</span><b>Buffer</b></div>
              <div class="s24-old s24-o2" style="top:84px">BufferContent</div><i class="s24-arr s24-a2" style="top:114px"></i>
              ${news}
            </div></div>
            <div class="s24-foot"><span>ALSO IN RELEASE NOTES</span><div>Reindex FTS / <code>pg_trgm</code> on non-libc locale providers${dot}parallel VACUUM shared cost limit${dot}<code>sync_table_error_count</code>${dot}<code>MULE_INTERNAL</code> removed</div></div></div>
          <i class="p-ring s24-ring" style="opacity:0"></i>`,
      });
      wrap.__r = {
        b4: $('.s24-b4', wrap), b5: $('.s24-b5', wrap), ring: $('.s24-ring', wrap),
        chips: $$('.s24-chip', wrap), lits: $$('.s24-chip .lit', wrap),
        o1: $('.s24-o1', wrap), o2: $('.s24-o2', wrap), a1: $('.s24-a1', wrap), a2: $('.s24-a2', wrap),
        n1: $('.s24-n1', wrap), split: $$('.s24-split', wrap), pill: $('.s24-pill', wrap),
        type: $('.s24-type', wrap), typeWas: $('.s24-type .was', wrap), typeStrike: $('.s24-type .was i', wrap),
        typeNew: $$('.s24-type .to, .s24-type b', wrap), foot: $('.s24-foot', wrap),
      };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s24Times(scene, kit);
      rise(r.b4, prog(lt, 0.3, 0.9), 20);
      rise(r.b5, prog(lt, 0.5, 1.1), 20);
      // spotlight ring glides from block 04 to block 05 on "Five"
      const y = easeInOut(prog(lt, T.five - 0.1, T.five + 0.45));
      Object.assign(r.ring.style, { left: '14px', width: '1748px', top: `${(y * 339 + 12).toFixed(2)}px`, height: '315px' });
      op(r.ring, prog(lt, 0.4, 0.9));
      // block 04 chips light up one at a time
      r.chips.forEach((c, i) => {
        const p = easeOut(prog(lt, T.chips[i], T.chips[i] + 0.35));
        c.style.opacity = f3(0.35 + 0.65 * p);
        op(r.lits[i], p);
      });
      // block 05 mapping
      const m1 = easeOut(prog(lt, T.pin, T.pin + 0.55));
      tf(r.a1, `scaleX(${f3(Math.max(0.0001, prog(m1, 0, 0.6)))})`);
      rise(r.n1, prog(m1, 0.45, 1), 0);
      tf(r.n1, `translateX(${((1 - easeOut(prog(m1, 0.45, 1))) * -24).toFixed(2)}px)`);
      r.o1.style.color = m1 > 0.5 ? '#6b7689' : '';
      // wait-event TYPE rename rides the same beat: BufferPin (struck) -> Buffer
      op(r.type, 0.35 + 0.65 * prog(m1, 0, 0.4));
      tf(r.typeStrike, `scaleX(${f3(Math.max(0.0001, prog(m1, 0.2, 0.6)))})`);
      r.typeWas.style.color = m1 > 0.5 ? '#6b7689' : '';
      r.typeNew.forEach((el) => op(el, prog(m1, 0.45, 1)));
      r.type.style.borderColor = m1 > 0.5 ? 'rgba(255,122,51,0.55)' : '';
      const m2 = easeOut(prog(lt, T.content, T.content + 0.55));
      tf(r.a2, `scaleX(${f3(Math.max(0.0001, m2))})`);
      r.o2.style.color = m2 > 0.5 ? '#6b7689' : '';
      r.split.forEach((el, i) => {
        const p = easeOut(prog(lt, T.split[i] - 0.15, T.split[i] + 0.3));
        el.style.opacity = f3(p);
        const dx = (1 - p) * (S24_NEW[0].x - S24_NEW[i].x);
        el.style.transform = `translateX(${dx.toFixed(2)}px)`;
      });
      // quiet footnote strip: arrives with block 05, then stays put
      rise(r.foot, prog(lt, 0.9, 1.5), 8);
      const pp = prog(lt, T.upd - 0.1, T.upd + 0.35);
      r.pill.style.opacity = f3(easeOut(pp));
      r.pill.style.transform = `scale(${f3(lerp(0.85, 1, popS(pp)))})`;
    },
    isMoving(lt, dur, scene, kit) {
      const T = s24Times(scene, kit);
      return lt < 1.6 || near(lt, T.five - 0.1, 0.6) || near(lt, T.pin, 0.6) || near(lt, T.content, 0.6) || T.split.some((t) => near(lt, t - 0.15, 0.5)) || near(lt, T.upd - 0.1, 0.5);
    },
    sfx(scene, kit) {
      const T = s24Times(scene, kit);
      return [
        ...T.chips.map((t) => ({ t, name: 'tick', gain: 0.2 })),
        { t: T.five, name: 'thud', gain: 0.26 },
        { t: T.pin + 0.2, name: 'pop', gain: 0.22 },
        { t: T.content + 0.2, name: 'pop', gain: 0.22 },
        { t: T.upd, name: 'alert', gain: 0.2 },
      ];
    },
  };

  // ================================================================== s25 — test sooner, upgrade carefully
  // 9.96 s: everything has ARRIVED by lt = 6.5 s; later word cues only add emphasis (no new elements).
  const s25Times = (scene, kit) => {
    const cap = (t) => Math.min(t, 6.0);
    return {
      ai: kit.wordTime(scene, /^AI$/i, 0.04),
      dev: kit.wordTime(scene, /^dev$/i, 0.29),
      remember: cap(kit.wordTime(scene, /^remember/i, 0.44)),
      production: cap(kit.wordTime(scene, /^production/i, 0.52)),
      never: cap(kit.wordTime(scene, /^still/i, 0.67)),
      test: kit.wordTime(scene, /^testing/i, 0.76, 1),
      bring: kit.wordTime(scene, /^experienced/i, 0.85),
    };
  };
  SC.s25 = {
    mount(wrap, scene, kit) {
      const chip = (b, s, cls = '') => `<div class="s25-chip ${cls}"><b>${b}</b><span>${s}</span></div>`;
      kit.mountShell(wrap, {
        h1Html: 'Test sooner. <em class="green">Upgrade carefully.</em>',
        subHtml: 'AI tools make dev &amp; staging tests easy — production upgrades still need experienced humans.',
        bodyHtml: `
          <div class="s25-card dev"><i class="s25-glow"></i>
            <div class="s25-k">TEST SOONER</div>
            <div class="s25-t">Dev &amp; Staging</div>
            <div class="s25-q">Try Postgres 19 today with AI tools</div>
            <div class="s25-chips">
              ${chip('REPACK (CONCURRENTLY)', 'Online rewrite · brief swap lock', 'rp')}
              ${chip('jit = off', 'New default')}
              ${chip('DO SELECT', 'Atomic get-or-create')}
              ${chip('64-bit MultiXact offsets', 'No 32-bit member cliff')}
            </div>
          </div>
          <div class="s25-card prod"><i class="s25-glow"></i>
            <div class="s25-k">UPGRADE CAREFULLY</div>
            <div class="s25-t">Production Reality Check</div>
            <div class="s25-q">A major upgrade is never a quick restart<u></u></div>
            <div class="s25-tk">
              <div class="s25-row"><i>1</i><b>Test hard under realistic load</b></div>
              <div class="s25-row"><i>2</i><b>Bring in experienced humans</b></div>
            </div>
          </div>`,
      });
      wrap.__r = {
        dev: $('.s25-card.dev', wrap), prod: $('.s25-card.prod', wrap),
        gDev: $('.dev .s25-glow', wrap), gProd: $('.prod .s25-glow', wrap),
        chips: $$('.s25-chip', wrap), rows: $$('.s25-row', wrap), u: $('.prod .s25-q u', wrap),
      };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s25Times(scene, kit);
      const inD = easeOut(prog(lt, 0.15, 0.7)), inP = easeOut(prog(lt, 0.3, 0.85));
      const sw = easeInOut(prog(lt, T.remember - 0.1, T.remember + 0.45));
      r.dev.style.opacity = f3(inD * lerp(1, 0.5, sw));
      r.dev.style.transform = `translateY(${((1 - inD) * 22).toFixed(2)}px)`;
      r.prod.style.opacity = f3(inP * lerp(0.45, 1, sw));
      r.prod.style.transform = `translateY(${((1 - inP) * 22).toFixed(2)}px)`;
      op(r.gDev, easeOut(prog(lt, T.ai - 0.1, T.ai + 0.35)) * (1 - sw));
      op(r.gProd, sw);
      // four ready-to-test chips land briskly between "AI tools" and "dev and staging"
      r.chips.forEach((c, i) => {
        const a = lerp(T.ai + 0.25, Math.max(T.ai + 1.2, T.dev), i / 3);
        const p = prog(lt, a, a + 0.4);
        c.style.opacity = f3(0.18 + 0.82 * easeOut(p));
        c.style.transform = `scale(${f3(lerp(0.94, 1, popS(p)))})`;
      });
      // "never a quick restart" underline — done by ~6.4 s
      tf(r.u, `scaleX(${f3(Math.max(0.0001, easeOut(prog(lt, T.never - 0.1, T.never + 0.4))))})`);
      // both checklist rows ARRIVE on "production" (finished by ~6 s) ...
      const arr = [T.production - 0.1, T.production + 0.25];
      // ... then get an emphasis beat on "test hard" / "bring in" (colour only, no movement)
      const emph = [T.test, T.bring];
      r.rows.forEach((el, i) => {
        const p = easeOut(prog(lt, arr[i], arr[i] + 0.4));
        el.style.opacity = f3(p);
        el.style.transform = `translateX(${((1 - p) * 14).toFixed(2)}px)`;
        const e = easeOut(prog(lt, emph[i] - 0.1, emph[i] + 0.3));
        const col = i === 0 ? '242,73,92' : '255,122,51';
        el.style.borderColor = `rgba(${col},${f3(0.35 + 0.65 * e)})`;
        el.style.boxShadow = e > 0.01 ? `0 0 ${(22 * e).toFixed(1)}px rgba(${col},${f3(0.28 * e)})` : '';
      });
    },
    isMoving(lt, dur, scene, kit) {
      const T = s25Times(scene, kit);
      return lt < 1.0 || near(lt, T.ai + 0.2, 2.2) || near(lt, T.remember - 0.1, 0.6) || near(lt, T.production - 0.1, 0.8);
    },
    sfx(scene, kit) {
      const T = s25Times(scene, kit);
      return [
        { t: T.ai + 0.25, name: 'tick', gain: 0.18 },
        { t: T.remember, name: 'whoosh', gain: 0.22 },
        { t: T.production, name: 'pop', gain: 0.22 },
        { t: T.test, name: 'tick', gain: 0.18 },
        { t: T.bring, name: 'tick', gain: 0.18 },
      ];
    },
  };

  // ================================================================== s26 — outro
  // 7.20 s: banner + all three postgres.fm screenshots are fully visible by lt = 2.8 s; later words only pulse.
  const PFM = [
    { src: 'shots/pfm_antonin.png', url: 'postgres.fm/episodes/pg_squeeze', tag: 'POSTGRESFM', who: 'Antonín Houska', ep: 'pg_squeeze' },
    { src: 'shots/pfm_haki.png', url: 'postgres.fm/episodes/get-or-create', tag: 'POSTGRESFM', who: 'Haki Benita', ep: 'Get or Create' },
    { src: 'shots/pfm_lukas.png', url: 'postgres.fm/episodes/jooq', tag: 'POSTGRESFM', who: 'Lukas Eder', ep: 'jOOQ' },
  ];
  const PFM_CROP = { natW: 2480, vpW: 547, ox: 236, oy: 252, a: 200 / 572 };
  const s26Times = (scene, kit) => ({
    n19: kit.wordTime(scene, /^19$/, 0.39),
    likes: kit.wordTime(scene, /^likes/i, 0.44),
    links: kit.wordTime(scene, /^links/i, 0.57),
    comments: kit.wordTime(scene, /^comments/i, 0.78),
  });
  SC.s26 = {
    mount(wrap, scene, kit) {
      const thumb = '<svg viewBox="0 0 24 24" width="74" height="74" fill="#0b0e14"><path d="M2 21h4V9H2v12zm20-11c0-1.1-.9-2-2-2h-6.3l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L13.17 1 6.59 7.59C6.22 7.95 6 8.45 6 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>';
      const gal = PFM.map((p, i) => {
        const x = 40 + i * (547 + 27.5);
        return `<div class="s26-g" style="left:${x}px">${kit.makeShotFrame(p.src, p.url, p.tag)}</div>
          <div class="s26-name" style="left:${x}px">${p.who} <span>· ${p.ep}</span></div>`;
      }).join('');
      kit.mountShell(wrap, {
        h1Html: '19 likes → <em>DBLab Forge REPACK study.</em>',
        subHtml: '<code>REPACK (CONCURRENTLY)</code> vs <code>pg_repack</code> — plus all three PostgresFM guest episodes below.',
        bodyHtml: `
          <div class="s26-ban">
            <div class="s26-likes">${thumb}19 LIKES</div>
            <div class="s26-arr">→</div>
            <div>
              <div class="s26-k">DBLAB FORGE · REPACK STUDY</div>
              <div class="s26-t">REPACK (CONCURRENTLY) vs pg_repack</div>
              <div class="s26-cta">Like &amp; comment what to cover next</div>
            </div>
          </div>
          ${gal}
          <div class="s26-foot">All links in the description <span>·</span> postgres.fm <span>·</span> postgresql.org/docs/19</div>`,
      });
      wrap.__r = {
        ban: $('.s26-ban', wrap), likes: $('.s26-likes', wrap), arr: $('.s26-arr', wrap), t: $('.s26-t', wrap), cta: $('.s26-cta', wrap), k: $('.s26-k', wrap),
        gs: $$('.s26-g', wrap), names: $$('.s26-name', wrap), imgs: $$('.s26-g .shot-viewport img', wrap), foot: $('.s26-foot', wrap),
      };
    },
    seek(lt, dur, scene, kit, root) {
      const r = root && root.__r; if (!r) return;
      const T = s26Times(scene, kit);
      // arrivals — all done by 2.4 s
      rise(r.ban, prog(lt, 0.1, 0.55), 18);
      rise(r.arr, prog(lt, 0.35, 0.7), 0);
      tf(r.arr, `translateX(${((1 - easeOut(prog(lt, 0.35, 0.7))) * -18).toFixed(2)}px)`);
      rise(r.k, prog(lt, 0.4, 0.8), 8);
      rise(r.t, prog(lt, 0.5, 0.9), 10);
      rise(r.cta, prog(lt, 0.6, 1.0), 8);
      r.gs.forEach((g, i) => {
        const a = 0.55 + i * 0.3;
        const p = easeOut(prog(lt, a, a + 0.6));
        g.style.opacity = f3(p);
        g.style.transform = `translateY(${((1 - p) * 22).toFixed(2)}px)`;
        rise(r.names[i], prog(lt, a + 0.15, a + 0.65), 8);
        cropShot(r.imgs[i], PFM_CROP.vpW, PFM_CROP.natW, PFM_CROP.ox, PFM_CROP.oy, PFM_CROP.a);
      });
      rise(r.foot, prog(lt, 1.8, 2.3), 8);
      // emphasis beats (no new elements): "19" / "likes" pulse the badge, "links" lights the footer, "comments" the CTA
      const pulse = (t, w = 0.55) => { const p = prog(lt, t, t + w); return p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0; };
      const lp = Math.max(pulse(T.n19), pulse(T.likes));
      const li = easeOut(prog(lt, 0.2, 0.6));
      r.likes.style.opacity = f3(li);
      r.likes.style.transform = `translateY(${((1 - li) * 10).toFixed(2)}px) scale(${f3(1 + lp * 0.07)})`;
      r.likes.style.boxShadow = `0 18px 50px rgba(255,122,51,${f3(0.35 + lp * 0.3)})`;
      const fl = pulse(T.links, 0.9);
      r.foot.style.textShadow = fl > 0.01 ? `0 0 ${(18 * fl).toFixed(1)}px rgba(255,122,51,${f3(0.7 * fl)})` : '';
      const cm = easeOut(prog(lt, T.comments - 0.1, T.comments + 0.35));
      r.cta.style.color = cm > 0.01 ? `rgb(${Math.round(lerp(192, 246, cm))},${Math.round(lerp(201, 247, cm))},${Math.round(lerp(216, 249, cm))})` : '';
    },
    isMoving(lt, dur, scene, kit) {
      const T = s26Times(scene, kit);
      return lt < 2.4 || near(lt, T.n19, 0.6) || near(lt, T.likes, 0.6);
    },
    sfx(scene, kit) {
      const T = s26Times(scene, kit);
      return [
        { t: 0.55, name: 'whoosh', gain: 0.2 },
        { t: T.n19, name: 'pop', gain: 0.28 },
        { t: T.links, name: 'chime', gain: 0.24 },
      ];
    },
  };
})();
