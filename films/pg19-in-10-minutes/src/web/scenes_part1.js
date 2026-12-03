// Postgres 19 v8 — Lens Edition, part 1: scenes s00..s06.
// Every scene is a pure function of local time: seek(lt) sets the full state for second lt.
// Geometry is analytic (no DOM measuring), because scenes are mounted while hidden.
(function () {
  'use strict';
  const K = window.PRISM;
  const { clamp, prog, easeOut, easeInOut, easeOutBack, lerp, esc } = K;
  const SC = (window.SCENES = window.SCENES || {});
  const SLIDE = 1820;          // horizontal page slide distance inside the 1776px lens
  const BAR = 44;              // browser bar height of a real-screenshot frame (restyled below)

  // ------------------------------------------------------------------ styles (scoped to .q1)
  const css = `
.q1 .pgw{background:#0b0e14}
.q1 .pgw.clear{background:transparent}
.q1 .shot-bar{height:44px;gap:8px;padding:0 16px}
.q1 .shot-bar i{width:12px;height:12px}
.q1 .shot-url{margin-left:12px;height:30px;border-radius:8px;padding:0 13px;font:500 19px/30px var(--mono)}
.q1 .shot-tag{font:700 16px/1 var(--mono);padding:7px 12px 6px;border-radius:7px}
.q1-shot{position:absolute}
.q1 .p-pill,.q1 .p-ring{display:none}
.q1 .p-ring.lite{box-shadow:0 0 0 3200px rgba(3,5,9,.14),0 0 18px 2px rgba(255,122,51,.65),inset 0 0 10px rgba(255,122,51,.14)}
.q1 .p-pill{transform-origin:var(--px,34px) 0}
.q1 .p-pill.lft{transform-origin:0 50%}
.q1 .p-pill.lft::before{left:-8px;top:50%;margin-top:-8px}
.q1 .p-pill.ctr{position:relative;transform-origin:50% 0}
.q1 .p-pill.ctr::before{left:calc(50% - 8px)}
.q1-ctr{position:absolute;display:flex;justify-content:center;z-index:40;pointer-events:none}
.q1-glass{position:absolute;border-radius:22px;background:linear-gradient(158deg,#151a26 0%,#0e1119 55%,#0a0c12 100%);border:1.5px solid rgba(255,255,255,.09);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 22px 54px rgba(0,0,0,.45)}
.q1-kick{font:700 20px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink-faint);white-space:nowrap}
.q1-kick.o{color:#ff9a5c}
.q1-l{display:block;min-height:1.55em}
.q1-caret{display:inline-block;width:.55em;height:1.05em;margin:0 0 -.18em 2px;background:#f6f7f9;border-radius:3px}
.q1 .fn{color:#e9edf3}
.q1 .num{color:#ffa063}
.q1 .p-tabbar .rtag{font-size:17px;padding:6px 10px}

/* s00 */
.q1-cov{position:absolute;left:48px;top:42px;width:1680px;display:grid;grid-template-columns:1fr 1fr;gap:24px}
.q1-fc{height:228px;border-radius:22px;background:linear-gradient(158deg,#171d2b,#0e121b 60%,#0a0c12);border:1.5px solid rgba(255,255,255,.1);box-shadow:inset 0 1px 0 rgba(255,255,255,.07);display:flex;flex-direction:column;justify-content:center;padding:0 54px}
.q1-fc code{font:800 54px/1 var(--mono);letter-spacing:-.045em;color:#f6f7f9;white-space:nowrap}
.q1-fc code .k{color:#5794F2}
.q1-fc code .e{color:#ff7a33}
.q1-fc code .d{color:#7d8799}
.q1-fc>span{margin-top:24px;font:500 31px/1 var(--sans);letter-spacing:-.015em;color:#c0c9d8;white-space:nowrap}
.q1-strip{position:absolute;left:48px;top:548px;width:1680px;height:78px;border-radius:18px;border:1.5px solid rgba(255,255,255,.1);background:#0d1119;box-shadow:inset 0 1px 0 rgba(255,255,255,.05);display:flex;align-items:center;justify-content:center;gap:18px;font:700 23px/1 var(--mono);letter-spacing:.15em;color:#aeb7c7;white-space:nowrap}
.q1-strip b{font-weight:700;color:#f6f7f9}
.q1-strip svg{flex:none;display:block}
.q1-hkl{position:absolute;left:92px;top:0;width:740px;height:678px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.q1-hk{margin-top:24px;font:800 108px/.96 var(--sans);letter-spacing:-.052em;color:var(--ink);white-space:nowrap}
.q1-hk em{display:inline-block;font-style:normal;color:#ff6b7c;transform-origin:0 62%}
.q1-slot{position:relative;margin-top:42px;width:740px;height:62px}
.q1-chip{position:absolute;left:0;top:0;height:62px;display:flex;align-items:center;gap:12px;padding:0 22px 0 18px;border-radius:14px;font:700 27px/1 var(--mono);letter-spacing:-.02em;white-space:nowrap;transform-origin:0 50%;opacity:0}
.q1-chip svg{flex:none;display:block}
.q1-chip b{font-weight:800;font-variant-numeric:tabular-nums}
.q1-chip.calm{border:1.5px solid #2a3142;background:#0d1119;color:#cfd6e2}
.q1-chip.pain{border:1.5px solid rgba(242,73,92,.6);background:#2a1017;color:#ff9aa6}
.q1-chip.gray{border:1.5px solid rgba(125,133,144,.75);background:#1b2028;color:#cdd3db}
.q1-chip.fix{padding:0 24px 0 18px;background:#73BF69;color:#0b0e14;font-weight:800;box-shadow:0 14px 38px rgba(0,0,0,.5),0 0 46px rgba(115,191,105,.24)}
.q1-chip .st{position:absolute;left:12px;right:12px;top:50%;height:3px;margin-top:-1.5px;border-radius:2px;background:#ffb3bc;transform-origin:0 50%;transform:scaleX(0)}
.q1-capn{position:relative;margin-top:22px;width:740px;height:36px}
.q1-capn span{position:absolute;left:0;top:0;font:500 29px/36px var(--sans);letter-spacing:-.012em;color:var(--ink-soft);white-space:nowrap;opacity:0}
.q1-capn span.f{color:#c9efc3}
.q1-lk{position:absolute;left:1030px;top:0;width:560px;height:678px}
.q1-lk .pr,.q1-lk .dc{position:absolute;left:150px;top:96px;width:260px;height:260px;border-radius:50%}
.q1-lk .pr{border:3px solid #F2495C;opacity:0}
.q1-lk .dc{display:flex;align-items:center;justify-content:center}
.q1-lk .dc.idle{border:1.5px solid rgba(255,255,255,.1);background:linear-gradient(158deg,#171d2b,#0c0f17)}
.q1-lk .dc.red{border:2px solid #F2495C;background:radial-gradient(circle at 50% 38%,#3d121b,#1f0a10);box-shadow:0 0 64px rgba(242,73,92,.45),inset 0 0 44px rgba(242,73,92,.24);opacity:0}
.q1-lk .dc.ok{border:2px solid #73BF69;background:radial-gradient(circle at 50% 38%,#14331c,#0a190f);box-shadow:0 0 64px rgba(115,191,105,.34),inset 0 0 44px rgba(115,191,105,.2);opacity:0}
.q1-lk .sl{position:absolute;left:84px;top:221px;width:392px;height:10px;transform:rotate(-36deg)}
.q1-lk .sl u{display:block;width:100%;height:100%;border-radius:5px;background:#fff;box-shadow:0 0 22px 5px rgba(255,255,255,.6),0 0 64px 14px rgba(115,191,105,.5);transform-origin:0 50%;opacity:0}
.q1-lk .cn{position:absolute;left:0;right:0;top:398px;text-align:center;font:800 112px/1 var(--sans);letter-spacing:-.05em;font-variant-numeric:tabular-nums;color:#4b566b}
.q1-lk .cl{position:absolute;left:0;right:0;top:530px;text-align:center;font:700 22px/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-faint)}
.q1-clf{position:absolute;left:856px;top:74px}
.q1-clf svg{display:block}
.q1-pinc{position:absolute;top:262px;opacity:0;transform-origin:0 50%}
.q1-ash{position:absolute;left:850px;top:0;width:860px;height:678px}
.q1-ash .yl{position:absolute;left:20px;top:88px;font:600 20px/1 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint);white-space:nowrap}
.q1-ash .lg{position:absolute;right:42px;top:86px;display:flex;gap:28px;font:600 20px/1 var(--mono);letter-spacing:.06em;color:#aeb7c7;white-space:nowrap}
.q1-ash .lg span{display:flex;align-items:center;gap:10px}
.q1-ash .lg span::before{content:"";width:16px;height:16px;border-radius:4px;background:#73BF69}
.q1-ash .lg span.g{opacity:0}
.q1-ash .lg span.g::before{background:#7D8590}
.q1-ash .bs{position:absolute;left:8px;top:562px;width:810px;height:2px;border-radius:1px;background:#3a465c}
.q1-ash .br{position:absolute;bottom:118px;width:30px;display:flex;flex-direction:column;justify-content:flex-end;transform-origin:50% 100%}
.q1-ash .br i{display:block;border-radius:4px;background:#73BF69}
.q1-ash .br .fk{position:relative;margin-bottom:3px}
.q1-ash .br .fk u{position:absolute;inset:0;border-radius:4px;background:#7D8590;opacity:0}
.q1-fin{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.q1-ft0{margin-top:26px;display:flex;align-items:baseline;gap:30px;font:800 116px/1 var(--sans);letter-spacing:-.05em;color:var(--ink);white-space:nowrap}
.q1-ft0 em{font-style:normal;color:#ff7a33}
.q1-ft0 i{font-style:normal;color:#4b566b;opacity:0}
.q1-ft0 .pn{display:inline-block}
.q1-ft0 .dt{display:inline-block;transform-origin:0 70%;opacity:0}
.q1-rc{margin-top:48px;display:flex;gap:46px}
.q1-rc span{display:flex;align-items:center;gap:12px;font:700 29px/1 var(--sans);letter-spacing:-.02em;color:#e2e8f0;white-space:nowrap}
.q1-rc svg{flex:none;display:block}
.q1-ag{margin-top:40px;display:flex;align-items:center;gap:22px;font:700 33px/1 var(--sans);letter-spacing:-.025em;color:var(--ink);white-space:nowrap}
.q1-ag i{flex:none;width:9px;height:9px;border-radius:2px;background:#ff7a33;transform:rotate(45deg)}
.q1-ver{margin-top:50px;display:flex;align-items:center;gap:14px;height:64px;padding:0 30px 0 20px;border-radius:999px;border:1.5px solid rgba(115,191,105,.55);background:rgba(115,191,105,.1);font:700 27px/1 var(--sans);letter-spacing:-.015em;color:#d6f3d1;white-space:nowrap;opacity:0}
.q1-ver code{font:700 .92em/1 var(--mono);color:#fff}
.q1-ver svg{flex:none;display:block}

/* s01 */
.q1-tl{position:absolute;left:48px;top:6px;width:1680px;height:214px}
.q1-tl .band{position:absolute;left:470px;top:96px;width:560px;height:108px;border-radius:18px;background:rgba(87,148,242,.08);border:1.5px dashed rgba(87,148,242,.45)}
.q1-tl .bandl{position:absolute;left:470px;width:560px;top:62px;text-align:center;font:600 22px/1 var(--sans);color:#8db6f7;white-space:nowrap}
.q1-tl .base{position:absolute;left:60px;top:134px;width:1560px;height:4px;border-radius:2px;background:#232b3b}
.q1-tl .fill{position:absolute;left:120px;top:134px;width:0;height:4px;border-radius:2px;background:#5794F2}
.q1-tl .nd{position:absolute;top:136px;width:0;height:0}
.q1-tl .nd i{position:absolute;left:-11px;top:-11px;width:22px;height:22px;border-radius:50%;background:#0b0e14;border:3px solid #3a465c}
.q1-tl .nd span{position:absolute;left:-150px;width:300px;top:24px;text-align:center;font:600 26px/1 var(--sans);color:var(--ink-soft);white-space:nowrap}
.q1-tl .nd.rel i{left:-15px;top:-15px;width:30px;height:30px;border-color:#ff7a33;background:#ff7a33;box-shadow:0 0 22px rgba(255,122,51,.6)}
.q1-tl .nd.rel span{top:27px;font:800 30px/1 var(--sans);letter-spacing:-.02em;color:#ff9a5c}
.q1-tl .stab{position:absolute;left:1060px;top:160px;width:300px;text-align:center;font:600 22px/1 var(--sans);color:#ff8d9a;white-space:nowrap}
.q1-tl .stabm{position:absolute;left:1203px;top:129px;width:14px;height:14px;border-radius:3px;background:#F2495C;transform:rotate(45deg);box-shadow:0 0 14px rgba(242,73,92,.7)}
.q1-cards{position:absolute;left:48px;top:228px;width:1680px;display:grid;grid-template-columns:1fr 1fr;gap:16px 24px}
.q1-pc{position:relative;height:170px;padding:30px 34px 0 38px;border-radius:22px;background:linear-gradient(158deg,#151a26,#0d1018 60%,#0a0c12);border:1.5px solid rgba(255,255,255,.09);box-shadow:inset 0 1px 0 rgba(255,255,255,.06);opacity:0}
.q1-pc .r1{display:flex;align-items:center;justify-content:space-between;gap:18px;height:40px}
.q1-pc .nm{font:800 37px/1.05 var(--sans);letter-spacing:-.034em;color:var(--ink);white-space:nowrap}
.q1-pc .bd{flex:none;display:flex;align-items:center;gap:10px;font:700 19px/1 var(--mono);letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.q1-pc .bd u{text-decoration:none;padding:9px 11px 8px;border-radius:8px;border:1.5px solid #2a3142;color:#8e9aaf}
.q1-pc .bd i{font:700 22px/1 var(--mono);font-style:normal;color:#5d687b}
.q1-pc .bd b{padding:9px 11px 8px;border-radius:8px;border:1.5px solid rgba(242,73,92,.5);background:rgba(242,73,92,.1);font-weight:700;color:#ff8d9a;transform-origin:0 50%;opacity:0}
.q1-pc .r2{margin-top:30px;display:flex;align-items:center;gap:14px;font:600 25px/1 var(--mono);color:#cfd6e2;white-space:nowrap}
.q1-pc .r2 u{text-decoration:none;font:600 21px/1 var(--sans);color:var(--ink-faint)}
.q1-pc .r2 em{font:600 22px/1 var(--sans);font-style:normal;color:#ff9a5c}
.q1-foot{position:absolute;left:48px;top:600px;width:1680px;height:50px;display:flex;align-items:center;justify-content:space-between}
.q1-also{display:flex;align-items:center;gap:12px;height:50px;padding:0 20px;border-radius:12px;border:1.5px solid rgba(255,255,255,.1);background:#0d1119;font:500 23px/1 var(--sans);color:var(--ink-soft);white-space:nowrap;opacity:0}
.q1-also b{font-weight:700;color:#dfe4ec}
.q1-also code{font:600 .95em/1 var(--mono);color:#dfe4ec}
.q1-also i{font-style:normal;color:#4b566b}
.q1-calm{display:flex;align-items:center;gap:12px;height:50px;padding:0 22px 0 16px;border-radius:12px;background:#73BF69;color:#0b0e14;font:800 24px/1 var(--sans);letter-spacing:-.02em;white-space:nowrap;box-shadow:0 12px 34px rgba(0,0,0,.5),0 0 44px rgba(115,191,105,.2);transform-origin:100% 50%;opacity:0}
.q1-calm svg{flex:none;display:block}

/* s02 */
.q1-hh{position:absolute;left:48px;top:24px;width:1680px;height:52px;display:flex;align-items:center;white-space:nowrap}
.q1-hh b{font:700 27px/1 var(--mono);letter-spacing:-.02em;color:#e9edf3}
.q1-lg{margin-left:auto;display:flex;gap:28px;font:600 20px/1 var(--mono);letter-spacing:.08em;color:#8e9aaf}
.q1-lg u{display:flex;align-items:center;gap:10px;text-decoration:none}
.q1-lg u::before{content:"";width:16px;height:16px;border-radius:4px;border:1.5px dashed #46516b}
.q1-lg u.lv::before{border:1.5px solid #73BF69;background:rgba(115,191,105,.3)}
.q1-lg u.dd::before{border:1.5px solid #F2495C;background:rgba(242,73,92,.3)}
.q1-hg{position:absolute;left:48px;top:92px;width:1680px;display:grid;grid-template-columns:repeat(8,1fr);gap:16px}
.q1-hc{position:relative;height:180px;border-radius:14px;border:1.5px dashed #2a3142}
.q1-hc .fr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 20px/1 var(--mono);letter-spacing:.14em;color:#414b60}
.q1-hc .ly{position:absolute;inset:-1.5px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;white-space:nowrap;opacity:0}
.q1-hc .ly b{font:700 32px/1 var(--mono);letter-spacing:-.03em}
.q1-hc .ly span{font:500 21px/1 var(--mono)}
.q1-hc .ly em{font:700 20px/1 var(--mono);font-style:normal;letter-spacing:.12em;padding:6px 9px 6px 11px;border-radius:6px}
.q1-hc .lv{border:1.5px solid #73BF69;background:#0e1b15;color:#a9d6a3;box-shadow:inset 0 0 28px rgba(115,191,105,.16)}
.q1-hc .lv b{color:#e6f7e2}
.q1-hc .lv em{background:rgba(115,191,105,.2);color:#8fd486}
.q1-hc .dd{border:1.5px solid #F2495C;background:repeating-linear-gradient(135deg,#2a1119 0 9px,#1e0d14 9px 18px);color:#c98791;box-shadow:inset 0 0 28px rgba(242,73,92,.14)}
.q1-hc .dd b{color:#ff8d9a}
.q1-hc .dd em{background:rgba(242,73,92,.24);color:#ff8d9a}
.q1-bm{position:absolute;left:48px;top:500px;width:1680px;height:72px;display:flex;align-items:center;gap:28px;white-space:nowrap}
.q1-bm .l{font:600 27px/1 var(--sans);color:#c0c9d8}
.q1-bm .bar{flex:1;height:22px;border-radius:11px;background:#1a2030;overflow:hidden}
.q1-bm .bar i{display:block;height:100%;width:0;border-radius:11px;background:#F2495C}
.q1-bm .v{width:190px;text-align:right;font:800 44px/1 var(--sans);letter-spacing:-.035em;color:#ff6b7c;font-variant-numeric:tabular-nums}
.q1-t2{position:absolute;left:48px;top:32px;width:1680px;height:142px}
.q1-t2 .p-code{font-size:34px;padding:22px 28px}
.q1-ln{position:absolute;left:0;width:1236px;height:0;border-top:2px dashed #1f2737}
.q1-pk{position:absolute;left:0;top:0;width:150px;height:56px;border-radius:12px;display:none;align-items:center;justify-content:center;font:700 24px/1 var(--mono);white-space:nowrap}
.q1-pk.rd{border:1.5px solid rgba(87,148,242,.7);background:#101a2c;color:#9cc0fa}
.q1-pk.wr{border:1.5px solid rgba(255,122,51,.7);background:#24160d;color:#ffb07a}
.q1-pk .blk{position:absolute;inset:-1.5px;border-radius:12px;border:2px solid #F2495C;background:rgba(242,73,92,.18);opacity:0}
.q1-wall{position:absolute;left:1236px;top:236px;width:12px;height:368px;border-radius:6px;background:#F2495C;box-shadow:0 0 26px rgba(242,73,92,.75),0 0 80px rgba(242,73,92,.3);display:none}
.q1-plate{position:absolute;left:1092px;top:186px;width:300px;height:46px;border-radius:10px;display:none;align-items:center;justify-content:center;gap:10px;background:#F2495C;color:#fff;font:800 24px/1 var(--mono);letter-spacing:-.01em;box-shadow:0 10px 30px rgba(0,0,0,.5);z-index:5}
.q1-tb{left:1340px;top:250px;width:388px;height:340px;padding:32px 32px 0}
.q1-tb b{display:block;font:700 40px/1 var(--mono);color:#e9edf3}
.q1-tb .s{position:absolute;left:32px;top:92px;font:500 24px/1.25 var(--sans);white-space:nowrap}
.q1-tb .s.a{color:#9bdc92}
.q1-tb .s.b{color:#c0c9d8}
.q1-tb .pb{position:absolute;left:32px;right:32px;bottom:36px;height:16px;border-radius:8px;background:#1a2030;overflow:hidden}
.q1-tb .pb i{display:block;height:100%;width:0;background:#5794F2;border-radius:8px}
.q1-tb .lk{position:absolute;inset:-1.5px;border-radius:22px;border:2px solid #F2495C;box-shadow:inset 0 0 40px rgba(242,73,92,.14);opacity:0}
.q1-id{position:absolute;left:0;top:0;width:590px;height:678px;border-right:1.5px solid #1a2030;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:0 0 0 64px}
.q1-id b{margin-top:22px;font:800 76px/1 var(--mono);letter-spacing:-.04em;color:#f6f7f9}
.q1-id .ok{margin-top:36px;display:flex;align-items:center;gap:10px;padding:11px 20px 12px 16px;border-radius:999px;border:1.5px solid rgba(115,191,105,.55);background:rgba(115,191,105,.1);font:700 27px/1 var(--sans);color:#c9efc3;opacity:0}
.q1-id .but{margin-top:22px;font:500 28px/1.25 var(--sans);color:var(--ink-soft);opacity:0}
.q1-rows{position:absolute;left:590px;top:0;width:1186px;height:678px}
.q1-rows .p-nrow{gap:44px;padding:0 40px 0 0}
.q1-rows .p-nrow>b{width:220px;font-size:136px;color:#ff7a33}
.q1-rows .l1{font-size:48px;white-space:nowrap}
.q1-rows .l2{font-size:28px;white-space:nowrap}

/* s03 */
.q1-old{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:38px}
.q1-old .row{display:flex;align-items:center;gap:36px}
.q1-old .cmd{padding:42px 56px;border-radius:24px;border:1.5px solid rgba(255,255,255,.1);background:linear-gradient(158deg,#151a26,#0d1018 60%,#0a0c12);font:800 68px/1 var(--mono);letter-spacing:-.03em;color:#dfe4ec;white-space:nowrap}
.q1-old .plus{font:800 72px/1 var(--sans);color:#4b566b}
.q1-old p{font:500 28px/1 var(--sans);color:var(--ink-soft)}
.q1-t3{position:absolute;left:28px;top:28px;width:1040px;height:622px;border-radius:18px}
.q1-t3 .p-code{position:absolute;left:0;right:0;font-size:38px;padding:0 38px}
.q1-t3 .c1{top:76px}
.q1-t3 .cm{top:194px;opacity:0}
.q1-t3 .c2{top:253px}
.q1-t3 .rtag{opacity:0}
.q1-uni{margin-top:22px;opacity:0;transform-origin:0 50%}
.q1-lin i{font:700 32px/1 var(--sans);font-style:normal;color:#4b566b}
.q1-lin em{font:600 25px/1 var(--sans);font-style:normal;color:var(--ink-soft)}
.q1-gc{left:1096px;top:28px;width:652px;height:622px;padding:46px 44px 0}
.q1-gc h3{margin-top:20px;font:800 56px/1.02 var(--sans);letter-spacing:-.038em;color:var(--ink);white-space:nowrap}
.q1-lin{margin-top:28px;display:flex;align-items:center;gap:16px;font:700 29px/1 var(--mono);white-space:nowrap}
.q1-lin code{padding:11px 16px 12px;border-radius:10px;border:1.5px solid #2a3142;background:#0b0e14;color:#dfe4ec;font:inherit}
.q1-lin code.core{border-color:rgba(87,148,242,.7);background:rgba(87,148,242,.12);color:#9cc0fa}
.q1-lin.sm{margin-top:24px;gap:14px;font-size:26px;opacity:0}
.q1-hr{margin:36px 0 12px;height:1.5px;background:#1a2030}
.q1-bl{display:flex;align-items:center;gap:16px;margin-top:22px;font:600 28px/1.2 var(--sans);letter-spacing:-.015em;color:#e2e8f0;white-space:nowrap;opacity:0}
.q1-bl i{flex:none;width:10px;height:10px;border-radius:2px;background:#ff7a33;transform:rotate(45deg)}
.q1-bdg{margin-top:24px;padding:18px 22px 20px;border-radius:16px;border:1.5px solid rgba(87,148,242,.65);background:rgba(87,148,242,.11);box-shadow:0 0 44px rgba(87,148,242,.14);transform-origin:0 50%;opacity:0}
.q1-bdg b{display:block;font:800 32px/1 var(--sans);letter-spacing:-.028em;color:#f6f7f9;white-space:nowrap}
.q1-bdg span{display:block;margin-top:11px;font:600 24px/1 var(--sans);letter-spacing:-.012em;color:#9cc0fa;white-space:nowrap}
.q1-cta{position:absolute;left:44px;bottom:44px;display:flex;align-items:center;gap:14px;height:68px;padding:0 28px 0 24px;border-radius:16px;background:#ff7a33;color:#0b0e14;font:800 28px/1 var(--sans);letter-spacing:-.02em;white-space:nowrap;box-shadow:0 14px 38px rgba(0,0,0,.5);transform-origin:0 50%;opacity:0}
.q1-fb{width:380px;height:340px;top:78px;padding:26px 32px 0}
.q1-fb b{display:block;font:700 31px/1 var(--mono);letter-spacing:-.02em;color:#e9edf3;white-space:nowrap}
.q1-fb .s{margin-top:11px;font:500 23px/1 var(--sans);color:var(--ink-soft);white-space:nowrap}
.q1-bk{position:absolute;left:32px;top:112px;display:grid;grid-template-columns:repeat(6,46px);gap:8px}
.q1-bk i{position:relative;height:46px;border-radius:8px;border:1.5px dashed #2a3142}
.q1-bk i.lv{border:1.5px solid #73BF69;background:rgba(115,191,105,.22)}
.q1-bk i.dd{border:1.5px solid #F2495C;background:repeating-linear-gradient(135deg,#2a1119 0 7px,#1e0d14 7px 14px)}
.q1-bk i u{position:absolute;inset:-1.5px;border-radius:8px;border:1.5px solid #73BF69;background:rgba(115,191,105,.26);opacity:0}
.q1-pipe{position:absolute;left:818px;top:252px;width:440px;height:4px;background:#24304a}
.q1-pipe i{position:absolute;top:-5px;left:-7px;width:14px;height:14px;border-radius:50%;background:#5794F2;box-shadow:0 0 12px rgba(87,148,242,.8);opacity:0}
.q1-pchip{position:absolute;left:818px;width:440px;top:182px;display:flex;justify-content:center}
.q1-pchip span{display:flex;align-items:center;gap:9px;padding:9px 14px 10px;border-radius:10px;border:1.5px solid rgba(87,148,242,.6);background:#0f1726;font:600 23px/1 var(--mono);color:#9cc0fa;white-space:nowrap}
.q1-pchip.sw span{border-color:rgba(242,73,92,.7);background:#231017;color:#ff9aa6}
.q1-pnote{position:absolute;left:818px;width:440px;top:278px;text-align:center;font:500 22px/1 var(--sans);color:var(--ink-faint)}
.q1-lkc{position:absolute;left:438px;top:18px;width:1200px;height:46px}
.q1-lkc span{position:absolute;left:0;right:0;top:0;height:46px;display:flex;align-items:center;justify-content:center;opacity:0}
.q1-lkc u{display:flex;align-items:center;gap:10px;height:46px;padding:0 18px 0 13px;border-radius:12px;text-decoration:none;font:700 22px/1 var(--mono);letter-spacing:-.01em;white-space:nowrap}
.q1-lkc u em{font:600 21px/1 var(--sans);font-style:normal;letter-spacing:-.005em}
.q1-lkc svg{flex:none;display:block}
.q1-lkc .sue u{border:1.5px solid rgba(87,148,242,.65);background:#0f1726;color:#9cc0fa}
.q1-lkc .sue u em{color:#cfe0fb}
.q1-lkc .ae u{border:1.5px solid rgba(242,73,92,.7);background:#231017;color:#ff9aa6}
.q1-lkc .ae u em{color:#ffc4cb}
.q1-rw{position:absolute;left:0;top:0;width:124px;height:48px;border-radius:10px;display:flex;align-items:center;justify-content:center;font:700 22px/1 var(--mono)}
.q1-rw.rd{border:1.5px solid rgba(87,148,242,.7);background:#101a2c;color:#9cc0fa}
.q1-rw.wr{border:1.5px solid rgba(255,122,51,.7);background:#24160d;color:#ffb07a}
.q1-pr{position:absolute;left:138px;top:450px;width:1500px;height:120px}
.q1-pr .lb{position:absolute;left:0;top:8px;font:600 27px/1 var(--mono);letter-spacing:-.02em;color:#aeb7c7;white-space:nowrap}
.q1-pr .pc{position:absolute;right:0;top:-8px;font:800 46px/1 var(--sans);letter-spacing:-.03em;color:#f6f7f9;font-variant-numeric:tabular-nums}
.q1-ph{position:absolute;left:0;right:0;top:58px;display:grid;grid-template-columns:5fr 2.6fr 2.6fr 2.6fr;gap:10px}
.q1-ph u{display:block;height:18px;border-radius:9px;background:#1a2030;overflow:hidden;text-decoration:none}
.q1-ph u i{display:block;height:100%;width:0;border-radius:9px;background:#5794F2}
.q1-ph span{display:block;margin-top:14px;font:600 22px/1 var(--sans);color:#7d8799;white-space:nowrap}
.q1-ph .lk u i{background:#F2495C}
.q1-zq{position:absolute;left:818px;width:440px;top:92px;display:flex;justify-content:center}
.q1-zq span{position:absolute;padding:12px 20px 13px;border-radius:12px;border:1.5px solid rgba(255,255,255,.16);background:#141925;font:800 30px/1 var(--sans);letter-spacing:-.02em;color:#f6f7f9;white-space:nowrap;opacity:0}
.q1-zq span.al{color:#ff9a5c;border-color:rgba(255,122,51,.5)}
.q1-fnw{position:absolute;left:0;right:0;top:598px;display:flex;justify-content:center}
.q1-fn{display:flex;align-items:center;gap:11px;height:42px;padding:0 20px 0 13px;border-radius:999px;border:1.5px solid rgba(255,255,255,.12);background:#0d1119;font:500 21px/1 var(--sans);color:#aeb7c7;white-space:nowrap;opacity:0}
.q1-fn b{font-weight:600;color:#dfe4ec}
.q1-fn i{font-style:normal;color:#4b566b}
.q1-fn svg{flex:none;display:block}

/* s04 */
.q1-cv{left:1136px;top:28px;width:612px;height:622px;padding:46px 44px 0}
.q1-cv h3{margin-top:24px;font:800 45px/1.08 var(--sans);letter-spacing:-.036em;color:var(--ink);white-space:nowrap;opacity:0}
.q1-cv h3 em{font-style:normal}
.q1-cv .qt{margin-top:28px;padding:20px 24px 22px;border-radius:14px;border:1px solid rgba(255,122,51,.32);background:rgba(255,122,51,.07);font:700 27px/1.3 var(--sans);letter-spacing:-.02em;color:#ffd0b0;white-space:nowrap;opacity:0}
.q1-cv .qt span{display:block;font-weight:600;color:#f3b78f}
.q1-cv .rw{position:relative;margin-top:16px;display:flex;align-items:center;gap:14px;height:68px;padding:0 20px;border-radius:14px;border:1.5px solid #232a39;background:#0b0e14;font:600 25px/1 var(--mono);letter-spacing:-.02em;color:#dfe4ec;white-space:nowrap;opacity:0}
.q1-cv .rw.first{margin-top:32px}
.q1-cv .rw .am{position:absolute;inset:-1.5px;border-radius:14px;border:1.5px solid rgba(255,122,51,.8);background:rgba(255,122,51,.08);opacity:0}
.q1-cv .rw svg{margin-left:auto;flex:none;opacity:0}
.q1-hero{position:absolute;inset:0;display:flex;align-items:center}
.q1-hero .big{flex:none;width:650px;text-align:right;font:800 400px/1 var(--sans);letter-spacing:-.06em;color:#ff7a33;font-variant-numeric:tabular-nums;text-shadow:0 0 90px rgba(255,122,51,.28)}
.q1-hero .big span{display:inline-block;transform-origin:70% 60%}
.q1-hero .rt{margin-left:70px}
.q1-hero .lk{font:800 132px/1 var(--sans);letter-spacing:-.05em;color:var(--ink)}
.q1-hero .un{margin-top:14px;font:500 36px/1.15 var(--sans);letter-spacing:-.015em;color:#c0c9d8;white-space:nowrap;opacity:0}
.q1-hero .cmp{margin-top:34px;display:flex;align-items:center;gap:16px;font:600 26px/1 var(--mono);white-space:nowrap;opacity:0}
.q1-hero .cmp code{padding:12px 16px 13px;border-radius:10px;border:1.5px solid #2a3142;background:#0d1119;color:#dfe4ec;font:inherit}
.q1-hero .cmp i{font:700 24px/1 var(--sans);font-style:normal;color:var(--ink-faint)}
.q1-hero .cmp em{margin-left:10px;font:600 23px/1 var(--sans);font-style:normal;color:#9bdc92;opacity:0}
.q1-hero .cta{margin-top:40px;display:inline-flex;align-items:center;gap:14px;height:72px;padding:0 30px 0 24px;border-radius:16px;background:#ff7a33;color:#0b0e14;font:800 31px/1 var(--sans);letter-spacing:-.02em;white-space:nowrap;box-shadow:0 14px 38px rgba(0,0,0,.5);transform-origin:0 50%;opacity:0}

/* s05 */
.q1-tt{position:absolute;left:48px;top:26px;width:1680px;height:60px}
.q1-tt>div{position:absolute;left:0;top:0;height:60px;display:flex;align-items:center;gap:20px;white-space:nowrap}
.q1-tt .a b{font:800 38px/1 var(--sans);letter-spacing:-.03em;color:var(--ink)}
.q1-tt .b b{font:700 36px/1 var(--mono);letter-spacing:-.03em;color:#f6f7f9}
.q1-tg{padding:8px 13px;border-radius:8px;font:600 20px/1 var(--mono);white-space:nowrap}
.q1-tg.red{border:1.5px solid rgba(242,73,92,.5);background:rgba(242,73,92,.1);color:#ff8d9a}
.q1-tg.green{border:1.5px solid rgba(115,191,105,.5);background:rgba(115,191,105,.1);color:#9bdc92}
.q1-tg.idle{border:1.5px solid #2a3142;color:#7d8799}
.q1-th{position:absolute;left:48px;top:104px;width:1680px;height:34px;font:600 20px/34px var(--mono);letter-spacing:.06em;color:var(--ink-faint)}
.q1-th span{position:absolute;top:0}
.q1-rk{position:absolute;left:56px;width:120px;height:96px;display:flex;align-items:center;font:800 46px/1 var(--sans);letter-spacing:-.04em;color:#4b566b;font-variant-numeric:tabular-nums}
.q1-rk u{position:absolute;left:0;top:0;height:96px;display:flex;align-items:center;text-decoration:none;opacity:0}
.q1-rw5{position:absolute;left:180px;top:0;width:1548px;height:96px;border-radius:18px;background:linear-gradient(158deg,#141925,#0d1018 60%);border:1.5px solid rgba(255,255,255,.08)}
.q1-rw5 .nm{position:absolute;left:36px;top:0;height:96px;display:flex;align-items:center;font:600 32px/1 var(--mono);letter-spacing:-.02em;color:#dfe4ec}
.q1-rw5 .tg{position:absolute;left:400px;top:0;height:96px;display:flex;align-items:center;gap:12px}
.q1-rw5 .tg span{padding:8px 13px 9px;border-radius:8px;border:1.5px solid rgba(242,73,92,.55);background:rgba(242,73,92,.12);font:600 22px/1 var(--sans);color:#ff9aa6;white-space:nowrap;opacity:0}
.q1-rw5 .bar{position:absolute;left:1000px;top:40px;width:360px;height:16px;border-radius:8px;background:#1a2030;overflow:hidden;opacity:0}
.q1-rw5 .bar i{display:block;height:100%;width:0;border-radius:8px;background:#5794F2}
.q1-rw5.hot .bar i{background:#ff7a33}
.q1-rw5 .sc{position:absolute;right:36px;top:0;height:96px;display:flex;align-items:center;font:700 34px/1 var(--mono);color:#f6f7f9;font-variant-numeric:tabular-nums;opacity:0}
.q1-rw5 .ht{position:absolute;inset:-1.5px;border-radius:18px;border:1.5px solid rgba(255,122,51,.6);background:rgba(255,122,51,.06);opacity:0}
.q1-guc{position:absolute;left:72px;top:92px;font:700 32px/1 var(--mono);letter-spacing:-.02em;color:#f6f7f9;white-space:nowrap}
.q1-cnt{left:72px;top:156px;width:360px;height:290px;overflow:hidden}
.q1-cnt .strip{position:absolute;left:0;right:0;top:0}
.q1-cnt .d{height:290px;display:flex;align-items:center;justify-content:center;font:800 230px/1 var(--sans);letter-spacing:-.05em;color:#ff7a33;font-variant-numeric:tabular-nums}
.q1-cnt .d.z{color:#7d8799}
.q1-plus{left:464px;top:241px;width:120px;height:120px;border-radius:26px;display:flex;align-items:center;justify-content:center;font:700 84px/1 var(--sans);color:#f6f7f9}
.q1-plus .hl{position:absolute;inset:-1.5px;border-radius:26px;border:2px solid #ff7a33;background:rgba(255,122,51,.22);opacity:0}
.q1-ih{position:absolute;left:760px;top:36px;height:44px;display:flex;align-items:baseline;gap:14px;white-space:nowrap}
.q1-ih b{font:700 32px/1 var(--mono);color:#f6f7f9}
.q1-ih span{font:500 26px/1 var(--sans);color:var(--ink-soft)}
.q1-wl{left:760px;width:968px;height:104px;border-radius:18px}
.q1-wl .nm{position:absolute;left:28px;top:22px;font:600 26px/1 var(--mono);letter-spacing:-.02em;color:#dfe4ec;white-space:nowrap}
.q1-wl .q1-tg{position:absolute;right:24px;top:15px}
.q1-wl .tr{position:absolute;left:28px;right:26px;top:68px;height:14px;border-radius:7px;background:#1a2030;overflow:hidden}
.q1-wl .tr i{display:block;height:100%;width:0;border-radius:7px;background:#73BF69}
.q1-wl .hd{position:absolute;top:62px;left:24px;width:8px;height:26px;border-radius:4px;background:#fff;box-shadow:0 0 16px 4px rgba(115,191,105,.8);opacity:0}

/* s06 */
.q1-ax{font:500 22px "JetBrains Mono",monospace;fill:#7d8799}
.q1-ax.s{font-size:20px}
.q1-axt{font:600 24px "Inter",sans-serif;letter-spacing:.01em;fill:#aeb7c7}
.q1-cl{position:absolute;white-space:nowrap;opacity:0}
.q1-cl b{display:block;font:800 40px/1 var(--sans);letter-spacing:-.035em;font-variant-numeric:tabular-nums}
.q1-cl span{display:block;margin-top:8px;font:600 24px/1 var(--sans)}
.q1-cl.g{color:#8fd486}
.q1-cl.r{color:#ff6b7c}
.q1-cl.r span{font-size:27px;color:#ff9aa6}
.q1-zm{position:absolute;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:#0d1119;opacity:0}
.q1-zm svg{display:block}
.q1-zm em{position:absolute;right:16px;bottom:30px;font:600 20px/1 var(--mono);font-style:normal;letter-spacing:.06em;color:#5d687b}
.q1-pint{position:absolute;left:0;top:102px;opacity:0}
.q1-t6{position:absolute;left:1000px;top:28px;width:748px;height:622px}
.q1-t6 .p-code{position:absolute;left:0;top:46px;font-size:24px;line-height:1.45;padding:22px 24px}
.q1-t6 .q1-l{min-height:1.45em}
.q1-t6 .out .dim{color:#5d687b}
.q1-t6 .out{color:#9aa6b8}
.q1-t6 .out .adv{color:#8fd486;font-weight:600}
.q1-t6 .rtag{position:absolute;right:18px;top:9px;margin:0}
.q1-ft{position:absolute;left:24px;bottom:26px;display:flex;align-items:center;gap:10px;padding:10px 18px 11px 14px;border-radius:999px;border:1.5px solid rgba(115,191,105,.5);background:rgba(115,191,105,.1);font:600 22px/1 var(--sans);color:#c9efc3;white-space:nowrap;opacity:0}
.q1-ft.o{left:38px;bottom:34px;padding:12px 22px 13px 16px;border-color:rgba(255,122,51,.45);background:rgba(255,122,51,.09);font-size:24px;color:#ffd0b0}
.q1-fk{position:absolute;left:0;right:0;top:170px;text-align:center}
.q1-ft1{left:177px;top:249px;width:500px;height:180px;display:flex;align-items:center;justify-content:center;font:800 60px/1 var(--mono);letter-spacing:-.04em;color:#9cc0fa;border-color:rgba(87,148,242,.5)}
.q1-farr{position:absolute;left:701px;top:337px;width:124px;height:4px;background:#ff7a33;transform-origin:0 50%}
.q1-farr::after{content:"";position:absolute;right:-16px;top:-10px;width:18px;height:24px;background:#ff7a33;clip-path:polygon(0 0,100% 50%,0 100%)}
.q1-fp{position:absolute;left:867px;top:285px;height:108px;padding:0 38px;display:flex;align-items:center;border-radius:24px;background:#ff7a33;color:#0b0e14;font:800 38px/1 var(--sans);letter-spacing:-.03em;white-space:nowrap;box-shadow:0 20px 60px rgba(0,0,0,.55);opacity:0}
`;
  const styleEl = document.createElement('style');
  styleEl.id = 'q1-style';
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ------------------------------------------------------------------ helpers
  const $ = (r, s) => r.querySelector(s);
  const $$ = (r, s) => Array.from(r.querySelectorAll(s));
  const f2 = v => v.toFixed(2);
  const memo = fn => { let v = null; return scene => v || (v = fn(scene)); };
  // Narration anchors. w(rx, fb, nth) -> local seconds of the nth word matching rx; rx may be a list of
  // alternatives (tried in order), so one cue can name the wording of both narration cuts. The fraction
  // of the scene is only the last resort. w.opt(...) returns null instead, and can search from a time.
  const words = scene => {
    const all = window.__SLIDES ? window.__SLIDES.words : [];
    const own = all.filter(x => x.start >= scene.t0 - 0.05 && x.start <= scene.t1 + 0.05);
    const hit = (rx, nth, from) => {
      let seen = 0;
      for (const x of own) {
        const t = Math.max(0, x.start - scene.t0);
        if (t >= from && rx.test(x.word)) { if (seen === nth) return t; seen++; }
      }
      return null;
    };
    const find = (rx, nth, from) => {
      for (const r of [].concat(rx)) { const t = hit(r, nth, from); if (t !== null) return t; }
      return null;
    };
    const w = (rx, fb, nth = 0) => { const t = find(rx, nth, 0); return t === null ? scene.dur * fb : t; };
    w.opt = (rx, nth = 0, from = 0) => find(rx, nth, from);
    return w;
  };
  const pick = (...ts) => { for (const t of ts) if (t !== null && t !== undefined && !Number.isNaN(t)) return t; return 0; };
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const inWin = (lt, wins) => { for (const w of wins) if (lt > w[0] && lt < w[1]) return true; return false; };
  const frac = x => x - Math.floor(x);
  const LIGHTS = '<i class="dot r"></i><i class="dot y"></i><i class="dot g"></i>';
  const CHECK = (size, col = '#73BF69') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10.5" fill="none" stroke="${col}" stroke-width="2"/><path class="ck" d="M7 12.4l3.4 3.4L17.2 9" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const LOCK = (size, col) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.4" fill="${col}"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const UNLOCK = (size, col) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.4" fill="${col}"/><path d="M8 10.5V6.3a4 4 0 0 1 8 0v1" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/></svg>`;

  function op(el, o) { el.style.opacity = clamp(o).toFixed(3); }
  // fade + settle for flow or absolute elements (transform is owned by this helper)
  function rise(el, lt, t, d = 0.5, dy = 18, dx = 0) {
    const p = easeOut(prog(lt, t, t + d));
    el.style.opacity = p.toFixed(3);
    el.style.transform = `translate(${f2(dx * (1 - p))}px, ${f2(dy * (1 - p))}px)`;
    return p;
  }
  function popIn(el, lt, t, from = 0.86) {
    el.style.opacity = prog(lt, t, t + 0.16).toFixed(3);
    el.style.transform = `scale(${lerp(from, 1, easeOutBack(prog(lt, t, t + 0.42))).toFixed(4)})`;
  }
  function pill(el, lt, tIn, tOut = 1e9) {
    const o = prog(lt, tIn, tIn + 0.16) * (1 - prog(lt, tOut, tOut + 0.18));
    if (o <= 0.001) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.opacity = o.toFixed(3);
    el.style.transform = `scale(${lerp(0.86, 1, easeOutBack(prog(lt, tIn, tIn + 0.42))).toFixed(4)})`;
  }
  function ring(el, lt, tIn, tOut = 1e9) {
    const o = easeOut(prog(lt, tIn, tIn + 0.4)) * (1 - prog(lt, tOut, tOut + 0.2));
    if (o <= 0.001) { el.style.display = 'none'; return false; }
    el.style.display = 'block';
    el.style.opacity = o.toFixed(3);
    return true;
  }
  function box(el, r) {
    el.style.left = f2(r.l) + 'px'; el.style.top = f2(r.t) + 'px';
    el.style.width = f2(r.w) + 'px'; el.style.height = f2(r.h) + 'px';
  }
  const mixR = (a, b, p) => ({ l: lerp(a.l, b.l, p), t: lerp(a.t, b.t, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) });
  const mixV = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
  // horizontal page sequence: ps[i] is the 0..1 progress of the slide from page i to page i+1
  function pages(els, ps, lt) {
    for (let i = 0; i < els.length; i++) {
      const pin = i === 0 ? 1 : ps[i - 1], pout = i === els.length - 1 ? 0 : ps[i];
      const on = pin > 0 && pout < 1;
      els[i].style.display = on ? 'block' : 'none';
      if (!on) continue;
      const x = SLIDE * (1 - easeInOut(pin)) - SLIDE * easeInOut(pout);
      els[i].style.transform = Math.abs(x) < 0.01 ? 'none' : `translateX(${f2(x)}px)`;
    }
    els[0].style.opacity = easeOut(prog(lt, 0.05, 0.5)).toFixed(3);
  }

  // typed code: lines = [[cls, text], ...][]
  function typer(host, lines) {
    let html = '', n = 0;
    const starts = [];
    for (const toks of lines) {
      starts.push(n);
      html += '<span class="q1-l">';
      for (const [cls, s] of toks) for (const ch of s) { html += `<span class="q1-c${cls ? ' ' + cls : ''}">${esc(ch)}</span>`; n++; }
      html += '</span>';
    }
    host.innerHTML = html;
    const chars = $$(host, '.q1-c'), lns = $$(host, '.q1-l');
    const caret = document.createElement('i');
    caret.className = 'q1-caret';
    let last = -1;
    return {
      n,
      set(k, caretOn) {
        k = Math.round(clamp(k, 0, n));
        if (k !== last) {
          last = k;
          for (let i = 0; i < n; i++) chars[i].style.display = i < k ? '' : 'none';
          let cur = 0;
          for (let i = 0; i < lns.length; i++) {
            const on = i === 0 || k >= starts[i];
            lns[i].style.display = on ? 'block' : 'none';
            if (on) cur = i;
          }
          lns[cur].appendChild(caret);
        }
        caret.style.opacity = caretOn ? '1' : '0';
      },
    };
  }
  const blink = lt => frac(lt / 1.06) < 0.53;

  // real-screenshot frame + camera. All regions are given in the screenshot's own (native) pixels.
  function shotHTML(cls, x, y, w, h, src, url, tag) {
    return `<div class="q1-shot ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${K.makeShotFrame(src, url, tag)}</div>`;
  }
  function shotCtl(root, cls, natW, x, y, w, h) {
    const host = $(root, '.' + cls), vp = $(host, '.shot-viewport'), img = $(vp, 'img');
    const VW = w - 3, k = VW / natW;
    const S = {
      ox: x + 1.5, oy: y + 1.5 + BAR, k, c: { x: 0, y: 0, s: 1 },
      // v = [left, top, visibleWidth] in native px
      cam(v) {
        S.c = { x: v[0] * k, y: v[1] * k, s: VW / (v[2] * k) }; K.setCam(img, S.c);
        if (S.fd) { op(S.fd.l, clamp((v[0] - S.fd.x0) / 60)); op(S.fd.r, clamp((S.fd.x1 - v[0] - v[2]) / 60)); }
      },
      // x0..x1 = the page's text column (native px); an edge fades only while the crop cuts into it
      fades(x0, x1) {
        const mk = c => { const d = document.createElement('i'); d.className = 'q1-fade ' + c; vp.appendChild(d); return d; };
        S.fd = { x0, x1, l: mk('l'), r: mk('r') };
      },
      // r = [x, y, w, h] in native px -> rect in viewport px under view v (default: current camera)
      rect(r, pad = 8, v = null) {
        const c = v ? { x: v[0] * k, y: v[1] * k, s: VW / (v[2] * k) } : S.c;
        return { l: (r[0] * k - c.x) * c.s - pad, t: (r[1] * k - c.y) * c.s - pad, w: r[2] * k * c.s + pad * 2, h: r[3] * k * c.s + pad * 2 };
      },
      ring(cls2 = '') { const d = document.createElement('i'); d.className = 'p-ring ' + cls2; vp.appendChild(d); return d; },
    };
    return S;
  }

  // ================================================================== s00 — designed cover frame -> 3 pain-point hooks -> release reveal
  SC.s00 = (() => {
    let R = null;
    // Frame 0 is the poster social players show with autoplay off: everything on it is static and 100% opaque.
    const COVER = [
      ['<span class="k">REPACK</span> (<span class="k">CONCURRENTLY</span>)', 'Online rewrite, brief swap lock'],
      ['jit <span class="d">=</span> <span class="e">off</span>', 'New default'],
      ['<span class="k">DO SELECT</span>', 'Atomic get-or-create'],
      ['<span class="e">64-bit</span> MultiXact offsets', 'No 32-bit cliff'],
    ];
    const BLOCKED = 1284;
    // hook 2: mini latency chart on a LINEAR 0..9,000 ms axis; series is [u, ms]
    const CX0 = 132, CX1 = 836, CY0 = 446, CYT = 46, CMAX = 9000;
    const cx = u => CX0 + u * (CX1 - CX0), cy = ms => CY0 - ms / CMAX * (CY0 - CYT);
    const UJ0 = 0.30, UJ1 = 0.35, UP0 = 0.66, UP1 = 0.70, NC = 14;
    const CLIFF = (() => {
      const rnd = rng(7), pts = [];
      const calm = (u0, u1) => { for (let i = 0; i < NC; i++) pts.push([lerp(u0, u1, i / (NC - 1)), 12 + (rnd() - 0.5) * 6]); };
      calm(0, UJ0);
      pts.push([0.316, 4900], [0.334, 7900]);
      let x = 0;
      for (let i = 0; i < 22; i++) { x = 0.5 * x + (rnd() - 0.5) * 820; pts.push([lerp(UJ1, UP0, i / 21), clamp(8400 + x - (rnd() > 0.86 ? 420 : 0), 7500, 8850)]); }
      pts.push([0.674, 3300], [0.688, 70]);
      calm(UP1, 1);
      return pts;
    })();
    const IB0 = CLIFF.length - NC;
    function cliffMs(u) {
      for (let i = 1; i < CLIFF.length; i++) if (u <= CLIFF[i][0]) {
        const p0 = CLIFF[i - 1], p1 = CLIFF[i];
        return lerp(p0[1], p1[1], clamp((u - p0[0]) / Math.max(1e-9, p1[0] - p0[0])));
      }
      return CLIFF[CLIFF.length - 1][1];
    }
    // hook 3: active sessions per sample. REAL is CPU; FAKE is charted green as "CPU" until the reveal.
    const REAL = [2, 3, 2, 2, 3, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 2, 2];
    const FAKE = [0, 0, 0, 1, 4, 7, 9, 8, 9, 7, 5, 2, 0, 0, 0, 0, 0, 0];
    const UNIT = 32, PG_DX = 358;
    const cues = memo(scene => {
      const w = words(scene), D = scene.dur;
      const o = (rx, d, nth = 0, from = 0) => { const t = w.opt(rx, nth, from); return t === null ? null : t + d; };
      const c = { sw0: 1.4, sw1: 2.2 };     // the cover holds through cover_hold, then the wipe opens straight onto hook 1
      // b[i]: the moment hook 2 / hook 3 / the release reveal has landed (each slides in over the 0.5 s before).
      // Hook-first cut: "Watched a fast query…", "Or stared at a CPU spike…", "…shipped on November 19th".
      // The older roadmap cut has none of those words, so it gets an even split of the scene instead.
      const b2 = clamp(pick(o(/^watched/i, 0.35), o(/^hundreds/i, -1.1), D * 0.31), c.sw1 + 1.6, D - 9);
      const b3 = clamp(pick(o(/^stared/i, 0.45), o(/^CPU/i, -0.1), o(/^spike/i, -0.3), D * 0.52), b2 + 2.4, D - 6.5);
      const b4 = clamp(pick(o(/^November/i, -0.9), o(/^19th/i, -1.3), D * 0.70), b3 + 2.4, D - 4);
      c.b = [b2, b3, b4];
      c.sl = c.b.map(t => [t - 0.5, t]);
      // hook 1: the lock slams on "lock", then REPACK (CONCURRENTLY) cuts it before the page leaves
      const e1 = b2 - 0.5;
      c.slam = clamp(pick(w.opt(/^lock/i), c.sw0 + 0.9), c.sw0 + 0.5, e1 - 1.3);
      c.res = clamp(Math.max(c.slam + 0.7, lerp(c.sw0, e1, 0.58)), c.slam + 0.6, e1 - 0.6);
      // hook 2: calm baseline, the cliff on "suddenly … hundreds", pinned right after "slower"
      const e2 = b3 - 0.5;
      c.jump = clamp(pick(w.opt(/^suddenly/i), o(/^hundreds/i, -0.5), lerp(b2, e2, 0.28)), b2 + 0.3, e2 - 1.5);
      c.x700 = clamp(pick(w.opt(/^hundreds/i), c.jump + 0.45), c.jump + 0.3, c.jump + 0.9);
      c.pin = clamp(pick(o(/^slower/i, 0.3), lerp(b2, e2, 0.62)), c.jump + 0.9, e2 - 0.6);
      c.T2 = [b2 - 0.35, c.jump, c.jump + 0.22, c.pin, c.pin + 0.22, c.pin + 0.7];
      // hook 3: the spike grows green on "CPU spike", most of it turns gray on "not … CPU at all"
      const e3 = b4 - 0.5;
      c.spike = clamp(pick(w.opt(/^spike/i), lerp(b3, e3, 0.25)), b3 + 0.3, e3 - 1.4);
      c.flip = clamp(pick(w.opt(/^not$/i, 0, c.spike), lerp(b3, e3, 0.55)), c.spike + 0.5, e3 - 0.7);
      // release reveal: date on "November 19th", the three hooks tick off on "all three", then the agenda, then "verified"
      c.date = clamp(pick(w.opt(/^November/i), b4 + 0.45), b4 + 0.1, b4 + 2);
      c.three = clamp(pick(w.opt(/^three/i, 0, c.date), c.date + 1.5), c.date + 0.9, Math.max(c.date + 0.9, D - 4.2));
      const a1 = pick(w.opt([/^interesting/i, /^hand-picked/i, /^new\b/i], 0, c.three), c.three + 0.9);
      const a2 = pick(w.opt([/^simple/i, /^slow/i, /^hurting/i], 0, a1), a1 + 0.6);
      const a3 = pick(w.opt([/^speeds/i, /^buckle/i, /^check/i], 0, a2), a2 + 0.6);
      c.ag = [a1, a2, a3].map((t, i) => Math.min(t, D - 2.6 + 0.4 * i));
      c.ver = clamp(pick(w.opt(/^verified/i, 0, b4), c.ag[0] + 0.6), b4 + 0.8, D - 1.2);
      c.go = clamp(pick(w.opt([/^buckle/i, /^Let's/i], 0, c.ver), D - 1), c.ver + 0.5, D - 0.3);
      return c;
    });
    function mount(wrap) {
      wrap.classList.add('q1');
      const cover = COVER.map(([t, d]) => `<div class="q1-fc"><code>${t}</code><span>${d}</span></div>`).join('');
      const left = (kick, head, chips, pain, fix) => `<div class="q1-hkl"><span class="q1-kick">${kick}</span><p class="q1-hk">${head}</p>
        <div class="q1-slot">${chips}</div><div class="q1-capn"><span class="p">${pain}</span><span class="f">${fix}</span></div></div>`;
      const hook1 = left('01 / 03 · Table bloat', '<em>3 a.m.</em><br>table lock.',
        `<div class="q1-chip pain">${LOCK(26, '#ff9aa6')}VACUUM FULL · ACCESS EXCLUSIVE<i class="st"></i></div>
         <div class="q1-chip fix">${CHECK(28, '#0b0e14')}REPACK (CONCURRENTLY)</div>`,
        'Every read and write waits', 'Online rewrite · reads &amp; writes keep flowing') + `
        <div class="q1-lk"><i class="pr"></i><i class="pr"></i>
          <div class="dc idle">${LOCK(132, '#3a465c')}</div><div class="dc red">${LOCK(132, '#ff6b7c')}</div><div class="dc ok">${UNLOCK(132, '#8fd486')}</div>
          <i class="sl"><u></u></i><b class="cn">0</b><span class="cl">queries blocked</span></div>`;
      const P = q => `${cx(q[0]).toFixed(1)},${cy(q[1]).toFixed(1)}`;
      const red = CLIFF.slice(NC - 1, IB0 + 1);
      const ln = (pts, col) => `<polyline points="${pts.map(P).join(' ')}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      const chart = `<svg viewBox="0 0 860 520" width="860" height="520">
        <defs><clipPath id="q1-clip0"><rect class="clip" x="0" y="0" width="0" height="520"/></clipPath></defs>
        <line x1="${CX0}" x2="${CX1}" y1="${cy(8400)}" y2="${cy(8400)}" stroke="#232b3b" stroke-width="1.5" stroke-dasharray="4 7"/>
        <line x1="${CX0}" x2="${CX1}" y1="${CY0}" y2="${CY0}" stroke="#3a465c" stroke-width="2"/>
        <line x1="${CX0}" x2="${CX0}" y1="${CYT}" y2="${CY0}" stroke="#3a465c" stroke-width="2"/>
        <text class="q1-ax s hi" x="${CX0 - 14}" y="${cy(8400) + 7}" text-anchor="end">8,400 ms</text>
        <text class="q1-ax s" x="${CX0 - 14}" y="${CY0 + 7}" text-anchor="end">12 ms</text>
        <text class="q1-ax s" x="${CX0}" y="${CY0 + 44}">query latency · linear scale</text>
        <text class="q1-ax s" x="${CX1}" y="${CY0 + 44}" text-anchor="end">time →</text>
        <line class="pin" x1="${cx(0.69)}" x2="${cx(0.69)}" y1="${CYT}" y2="${CY0}" stroke="#73BF69" stroke-width="2.5" stroke-dasharray="9 8" opacity="0"/>
        <g clip-path="url(#q1-clip0)"><polygon fill="rgba(242,73,92,0.12)" points="${red.map(P).join(' ')} ${cx(red[red.length - 1][0]).toFixed(1)},${CY0} ${cx(red[0][0]).toFixed(1)},${CY0}"/>
          ${ln(CLIFF.slice(0, NC), '#73BF69')}${ln(red, '#F2495C')}${ln(CLIFF.slice(IB0), '#73BF69')}</g>
        <circle class="hd" r="8" fill="#fff" stroke="#0b0e14" stroke-width="3" opacity="0"/></svg>`;
      const hook2 = left('02 / 03 · Query planning', '<em>700×</em><br>query cliff.',
        `<div class="q1-chip calm lat">p95 latency<b>12 ms</b><i class="st"></i></div>
         <div class="q1-chip fix">${CHECK(28, '#0b0e14')}pg_stash_advice</div>`,
        'Hash Join flips to Nested Loop', 'Plan pinned · back to 12 ms') + `
        <div class="q1-clf">${chart}</div><span class="q1-tg green q1-pinc" style="left:${f2(856 + cx(0.69) + 14)}px">pinned</span>`;
      const bars = REAL.map((n, i) => `<div class="br" style="left:${20 + 44 * i}px">${FAKE[i] ? `<i class="fk" style="height:${FAKE[i] * UNIT - 3}px"><u></u></i>` : ''}<i style="height:${n * UNIT}px"></i></div>`).join('');
      const hook3 = left('03 / 03 · Observability', 'Fake <em>green</em><br>CPU spike.',
        `<div class="q1-chip calm cpu">Looks like CPU<i class="st"></i></div><div class="q1-chip gray">Uninstrumented time</div>`,
        'Active sessions pile up, all charted as CPU', 'Postgres 19 closes wait-event blind spots') + `
        <div class="q1-ash"><span class="yl">Active sessions</span><div class="lg"><span>CPU</span><span class="g">Uninstrumented</span></div>${bars}<i class="bs"></i></div>
        <div class="p-pill lft" style="left:1398px;top:318px">Not CPU — blind spot!</div>`;
      const fin = `<div class="q1-fin"><span class="q1-kick o">Shipped · goes after all three</span>
        <p class="q1-ft0"><span class="pn">Postgres <em>19</em></span><i>·</i><span class="dt">Nov 19, 2026</span></p>
        <div class="q1-rc">${['3 a.m. table lock', '700× query cliff', 'Fake green CPU spike'].map(t => `<span>${CHECK(30)}${t}</span>`).join('')}</div>
        <div class="q1-ag"><span>Hand-picked &amp; organized</span><i></i><span>Starts simple &amp; slow</span><i></i><span>Speeds up &mdash; buckle up</span></div>
        <div class="q1-ver">${CHECK(34)}<span>Verified against <code>REL_19_0</code> source</span></div></div>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Postgres <em>19</em> in 10 Minutes',
        subHtml: 'Everything that actually matters · REL_19_0 · Nov 19, 2026',
        withSweep: true,
        bodyHtml: `
          <div class="pgw q1-h1">${hook1}</div><div class="pgw q1-h2">${hook2}</div><div class="pgw q1-h3">${hook3}</div><div class="pgw q1-h4">${fin}</div>
          <div class="pgw q1-cv0"><div class="q1-cov">${cover}</div>
            <div class="q1-strip">${CHECK(30)}<span>VERIFIED AGAINST <b>REL_19_0</b> SOURCE · NO FLUFF</span></div></div>`,
      });
      const pg = ['.q1-h1', '.q1-h2', '.q1-h3', '.q1-h4'].map(q => $(wrap, q));
      const side = el => ({ em: $(el, '.q1-hk em'), chips: $$(el, '.q1-chip'), st: $(el, '.st'), capP: $(el, '.q1-capn .p'), capF: $(el, '.q1-capn .f') });
      R = { sweep: sh.sweep, cover: $(wrap, '.q1-cv0'), pg,
        a: { ...side(pg[0]), rings: $$(pg[0], '.pr'), red: $(pg[0], '.dc.red'), ok: $(pg[0], '.dc.ok'), sl: $(pg[0], '.sl u'), cn: $(pg[0], '.cn'), cl: $(pg[0], '.cl') },
        b: { ...side(pg[1]), num: $(pg[1], '.lat b'), clip: $(pg[1], '.clip'), hd: $(pg[1], '.hd'), pin: $(pg[1], '.pin'), pinc: $(pg[1], '.q1-pinc'), hi: $(pg[1], '.hi') },
        c: { ...side(pg[2]), bars: $$(pg[2], '.br').map(el => ({ el, gy: $(el, '.fk u') })), lg: $(pg[2], '.lg .g'), pill: $(pg[2], '.p-pill') },
        d: { pgn: $(pg[3], '.pn'), dot: $(pg[3], '.q1-ft0 i'), dt: $(pg[3], '.dt'), ft0: $(pg[3], '.q1-ft0'),
          rc: $$(pg[3], '.q1-rc span').map(el => ({ el, ck: $(el, '.ck') })), ag: $$(pg[3], '.q1-ag span'), ver: $(pg[3], '.q1-ver'), vck: $(pg[3], '.q1-ver .ck') } };
    }
    // pain chip -> struck through -> replaced by the fix chip, in the same slot
    function swap(s, lt, tIn, tFix) {
      const [pain, fix] = s.chips;
      pain.style.opacity = (prog(lt, tIn, tIn + 0.14) * (1 - prog(lt, tFix + 0.1, tFix + 0.3))).toFixed(3);
      pain.style.transform = `scale(${lerp(0.9, 1, easeOutBack(prog(lt, tIn, tIn + 0.4))).toFixed(4)})`;
      s.st.style.transform = `scaleX(${easeOut(prog(lt, tFix - 0.04, tFix + 0.16)).toFixed(4)})`;
      popIn(fix, lt, tFix + 0.18);
      rise(s.capF, lt, tFix + 0.28, 0.4, 10);
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const swp = prog(lt, c.sw0, c.sw1);
      K.updateSweep(r.sweep, r.cover, easeInOut(swp));
      r.cover.style.display = swp >= 1 ? 'none' : 'block';
      const ps = c.sl.map(s => prog(lt, s[0], s[1]));
      pages(r.pg, ps, lt);
      if (swp <= 0) { for (const el of r.pg) el.style.display = 'none'; return; }
      // ---- hook 1: 3 a.m. table lock
      if (ps[0] < 1) {
        const h = r.a, pain = prog(lt, c.slam - 0.03, c.slam + 0.1), fixd = prog(lt, c.res, c.res + 0.2);
        const beat = 1 + 0.035 * Math.sin((lt - c.slam) * Math.PI * 2 / 0.55) * pain * (1 - fixd);
        op(h.red, pain * (1 - fixd)); op(h.ok, fixd);
        h.red.style.transform = `scale(${(lerp(1.32, 1, easeOutBack(prog(lt, c.slam, c.slam + 0.38))) * beat).toFixed(4)})`;
        h.ok.style.transform = `scale(${lerp(0.84, 1, easeOutBack(prog(lt, c.res, c.res + 0.42))).toFixed(4)})`;
        h.rings.forEach((el, k) => {
          const ph = frac(Math.max(0, lt - c.slam) / 1.0 + k * 0.5);
          el.style.transform = `scale(${(1 + 0.34 * ph).toFixed(4)})`;
          op(el, lt >= c.slam + k * 0.5 ? 0.7 * (1 - ph) * (1 - fixd) : 0);
        });
        op(h.sl, prog(lt, c.res - 0.06, c.res) * (1 - prog(lt, c.res + 0.22, c.res + 0.5)));
        h.sl.style.transform = `scaleX(${easeOut(prog(lt, c.res - 0.06, c.res + 0.14)).toFixed(4)})`;
        const drained = easeOut(prog(lt, c.res, c.res + 0.45));
        h.cn.textContent = Math.round(BLOCKED * Math.pow(prog(lt, c.slam, c.res), 1.4) * (1 - drained)).toLocaleString('en-US');
        h.cn.style.color = drained >= 1 ? '#8fd486' : lt >= c.slam ? '#ff6b7c' : '#4b566b';
        h.cl.style.color = drained >= 1 ? '#9bdc92' : lt >= c.slam ? '#ff9aa6' : '#7d8799';
        swap(h, lt, c.slam, c.res);
        op(h.capP, pain * (1 - fixd));
      }
      // ---- hook 2: 700x query cliff
      if (ps[0] > 0 && ps[1] < 1) {
        const h = r.b, U = [0, UJ0, UJ1, UP0, UP1, 1];
        let u = 0;
        for (let i = 0; i < 5; i++) if (lt >= c.T2[i]) u = lerp(U[i], U[i + 1], prog(lt, c.T2[i], c.T2[i + 1]));
        const ms = cliffMs(u), hot = lt >= c.jump + 0.04;
        h.clip.setAttribute('width', f2(cx(u) + 1));
        h.hd.setAttribute('cx', f2(cx(u))); h.hd.setAttribute('cy', f2(cy(ms)));
        h.hd.setAttribute('opacity', prog(lt, c.T2[0], c.T2[0] + 0.15).toFixed(3));
        h.hd.setAttribute('fill', ms > 200 ? '#ff8d9a' : '#c9efc3');
        h.hi.style.fill = hot ? '#ff8d9a' : '#7d8799';
        h.pin.setAttribute('opacity', prog(lt, c.pin - 0.1, c.pin + 0.08).toFixed(3));
        popIn(h.pinc, lt, c.pin + 0.12);
        const up = easeOut(prog(lt, c.jump + 0.02, c.jump + 0.4));
        h.num.textContent = Math.round(lerp(12, 8400, up)).toLocaleString('en-US') + ' ms';
        h.chips[0].className = 'q1-chip lat ' + (hot ? 'pain' : 'calm');
        h.em.style.transform = `scale(${(1 + 0.12 * Math.sin(Math.PI * prog(lt, c.x700, c.x700 + 0.42))).toFixed(4)})`;
        swap(h, lt, c.b[0] - 0.4, c.pin);
        op(h.capP, prog(lt, c.jump + 0.1, c.jump + 0.35) * (1 - prog(lt, c.pin, c.pin + 0.2)));
      }
      // ---- hook 3: fake green CPU spike
      if (ps[1] > 0 && ps[2] < 1) {
        const h = r.c, n = h.bars.length, g0 = c.b[1] - 0.45, g1 = c.spike - 0.18;
        h.bars.forEach((b, i) => {
          const t = lerp(g0, g1, i / (n - 1));
          b.el.style.transform = `scaleY(${easeOut(prog(lt, t, t + 0.3)).toFixed(4)})`;
          if (b.gy) op(b.gy, prog(lt, c.flip + 0.025 * i, c.flip + 0.025 * i + 0.2));
        });
        const gp = prog(lt, c.flip + 0.05, c.flip + 0.35);
        h.em.style.color = `rgb(${Math.round(lerp(115, 157, gp))},${Math.round(lerp(191, 165, gp))},${Math.round(lerp(105, 176, gp))})`;
        op(h.lg, prog(lt, c.flip, c.flip + 0.25));
        swap(h, lt, c.spike - 0.2, c.flip);
        op(h.capP, prog(lt, c.spike - 0.1, c.spike + 0.2) * (1 - prog(lt, c.flip, c.flip + 0.2)));
        rise(h.capF, lt, c.flip + 0.5, 0.4, 10);
        pill(h.pill, lt, c.flip + 0.3);
      }
      // ---- release reveal
      if (ps[2] > 0) {
        const h = r.d, dp = easeOut(prog(lt, c.date, c.date + 0.42));
        h.pgn.style.transform = `translateX(${f2(PG_DX * (1 - dp))}px)`;
        op(h.dot, prog(lt, c.date, c.date + 0.2));
        op(h.dt, prog(lt, c.date, c.date + 0.16));
        h.dt.style.transform = `translateX(${f2(46 * (1 - dp))}px) scale(${lerp(0.9, 1, easeOutBack(prog(lt, c.date, c.date + 0.46))).toFixed(4)})`;
        h.ft0.style.transform = `scale(${(1 + 0.018 * Math.sin(Math.PI * prog(lt, c.go, c.go + 0.5))).toFixed(4)})`;
        h.rc.forEach((it, i) => {
          const t = c.three - 0.5 + 0.22 * i;
          op(it.el, lerp(0.32, 1, easeOut(prog(lt, t, t + 0.3))));
          op(it.ck, prog(lt, t, t + 0.18));
        });
        h.ag.forEach((el, i) => op(el, lerp(0.3, 1, easeOut(prog(lt, c.ag[i] - 0.1, c.ag[i] + 0.3)))));
        op(h.ver, lerp(0.36, 1, easeOut(prog(lt, c.ver - 0.1, c.ver + 0.4))));
        const vp = prog(lt, c.ver, c.ver + 0.25), pulse = Math.sin(Math.PI * prog(lt, c.ver, c.ver + 0.6));
        op(h.vck, vp);
        h.ver.style.boxShadow = `0 0 ${f2(20 + 30 * pulse)}px rgba(115,191,105,${(0.12 * vp + 0.3 * pulse).toFixed(3)})`;
      }
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) {
        const c = cues(scene);
        return inWin(lt, [[c.sw0, c.sw1], ...c.sl, [c.slam, c.slam + 0.3], [c.res - 0.06, c.res + 0.3], [c.jump, c.jump + 0.25], [c.pin, c.pin + 0.25], [c.date, c.date + 0.4]]);
      },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.sw0 + 0.05, name: 'whoosh', gain: 0.42, dur: 0.8 }, { t: c.slam, name: 'thud', gain: 0.4 }, { t: c.res, name: 'chime', gain: 0.26, dur: 0.5 },
          ...c.sl.map(s => ({ t: s[0], name: 'whoosh', gain: 0.3, dur: 0.5 })),
          { t: c.jump, name: 'alert', gain: 0.28, dur: 0.5 }, { t: c.pin, name: 'chime', gain: 0.24, dur: 0.5 },
          { t: c.flip, name: 'pop', gain: 0.3 }, { t: c.date, name: 'thud', gain: 0.34 },
          ...[0, 1, 2].map(i => ({ t: c.three - 0.5 + 0.22 * i, name: 'tick', gain: 0.28 })), { t: c.ver, name: 'chime', gain: 0.28, dur: 0.6 }];
      },
    };
  })();

  // ================================================================== s01 — release date + committed & reverted for stability
  SC.s01 = (() => {
    let R = null;
    const NODES = [[120, 'Aug'], [540, 'Sep'], [960, 'Oct'], [1500, 'Nov 19, 2026']];
    const CARDS = [
      ['SQL/PGQ', '2b9e1aff4d3', ''],
      ['Partition SPLIT/MERGE', '3e8bcc8644f', '2nd revert, after Postgres 17'],
      ['GROUP BY ALL', '372b8d1adb7', ''],
      ['Online Data Checksums', 'c05d5ce1236', ''],
    ];
    const cues = memo(scene => {
      const w = words(scene), D = scene.dur;
      // Each cue is a narration word, bounded by a share of the scene, so the beat stays tight: in the
      // snappy ~15 s cut every animation has landed by ~13.9 s even when a word comes late or is missed.
      const at = (rx, fb, lim, nth = 0) => Math.min(w(rx, fb, nth), D * lim);
      const c = { d19: at(/^November/i, 0.09, 0.14), later: at(/^later/i, 0.14, 0.2), usual: at(/^usual/i, 0.17, 0.24), stab: at(/^stability/i, 0.27, 0.34) };
      // "pulled ... back out" in one cut, "reverted several big committed features" in the other: the first verb is the call
      const verb = Math.min(pick(w.opt(/^pulled/i), 1e9), pick(w.opt(/^reverted/i), 1e9));
      c.pulled = clamp(verb < 1e9 ? verb : D * 0.33, c.stab + 0.3, D * 0.4);
      c.dock0 = c.pulled - 0.55; c.dock1 = c.pulled + 0.15;
      const lim = [0.56, 0.66, 0.78, 0.84];
      c.f = [w(/^SQL\/PGQ/i, 0.46), w(/^partition/i, 0.55), w(/^GROUP/i, 0.71), w([/^online/i, /^checksums/i], 0.78)].map((t, i) => Math.min(t, D * lim[i]));
      c.f[0] = Math.max(c.f[0], c.dock1 + 0.25);
      for (let i = 1; i < 4; i++) c.f[i] = Math.max(c.f[i], c.f[i - 1] + 0.35);
      c.second = Math.max(at(/^second/i, 0.62, 0.74), c.f[1] + 0.3);
      c.also = Math.min(c.f[3] + 0.6, Math.max(c.f[3] + 0.3, D * 0.875));
      c.strong = Math.max(at([/^Fewer/i, /^Flashy/i, /^rock/i], 0.86, 0.885), c.also + 0.3);
      return c;
    });
    function mount(wrap) {
      wrap.classList.add('q1');
      const nodes = NODES.map(([x, l], i) => `<div class="nd${i === 3 ? ' rel' : ''}" style="left:${x}px"><i></i><span>${l}</span></div>`).join('');
      const cards = CARDS.map(([nm, hash, note]) => `<div class="q1-pc"><div class="r1"><span class="nm">${nm}</span><span class="bd"><u>committed</u><i>→</i><b>reverted</b></span></div>
        <div class="r2"><u>revert</u><span>${hash}</span>${note ? `<em>· ${note}</em>` : ''}</div></div>`).join('');
      K.mountShell(wrap, {
        h1Html: 'Committed &amp; <em>Reverted for Stability.</em>',
        subHtml: 'Shipped Nov 19, 2026 · a stability-first call pulled big features back out.',
        bodyHtml: `
          <div class="pgw clear q1-tlw"><div class="q1-tl">
            <div class="band"></div><div class="bandl">Usual autumn rhythm</div>
            <i class="base"></i><i class="fill"></i>${nodes}
            <i class="stabm"></i><div class="stab">Stability-first call</div>
            <div class="p-pill up" style="left:1338px;top:51px;--px:154px">Later than usual</div>
          </div></div>
          <div class="q1-cards">${cards}</div>
          <div class="q1-foot"><div class="q1-also">Also deferred:<b>FOR PORTION OF</b><i>·</i><code>pg_get_*_ddl()</code></div>
            <div class="q1-calm">${CHECK(26, '#0b0e14')}Fewer flashy headlines · rock-solid core first</div></div>`,
      });
      R = { tlw: $(wrap, '.q1-tlw'), fill: $(wrap, '.q1-tl .fill'), band: $(wrap, '.q1-tl .band'), bandl: $(wrap, '.q1-tl .bandl'),
        nodes: $$(wrap, '.q1-tl .nd').map(el => ({ el, dot: $(el, 'i'), lab: $(el, 'span') })),
        stab: $(wrap, '.q1-tl .stab'), stabm: $(wrap, '.q1-tl .stabm'), pill: $(wrap, '.q1-tl .p-pill'),
        cards: $$(wrap, '.q1-pc').map(el => ({ el, rv: $(el, '.bd b'), arrow: $(el, '.bd i'), note: $(el, 'em') })),
        also: $(wrap, '.q1-also'), calm: $(wrap, '.q1-calm') };
      R.pill.style.transformOrigin = '162px 100%';
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      op(r.tlw, easeOut(prog(lt, 0.05, 0.5)));
      const dock = easeInOut(prog(lt, c.dock0, c.dock1));
      r.tlw.style.transform = `translateY(${f2(200 * (1 - dock))}px)`;
      const hx = lerp(120, 1500, easeInOut(prog(lt, 0.4, c.d19 + 0.15)));
      r.fill.style.width = f2(hx - 120) + 'px';
      for (let i = 0; i < 3; i++) {
        const on = clamp((hx - NODES[i][0] + 24) / 48);
        r.nodes[i].dot.style.borderColor = on > 0.5 ? '#5794F2' : '#3a465c';
        r.nodes[i].lab.style.color = on > 0.5 ? '#dfe4ec' : '#9aa6b8';
      }
      const rel = r.nodes[3];
      op(rel.el, prog(lt, c.d19, c.d19 + 0.15));
      rel.dot.style.transform = `scale(${lerp(0.3, 1, easeOutBack(prog(lt, c.d19, c.d19 + 0.45))).toFixed(4)})`;
      const us = prog(lt, c.usual - 0.1, c.usual + 0.3);
      op(r.band, lerp(0.45, 1, us)); op(r.bandl, lerp(0.5, 1, us));
      pill(r.pill, lt, c.later);
      rise(r.stab, lt, c.stab, 0.45, 10);
      op(r.stabm, prog(lt, c.stab - 0.05, c.stab + 0.2));
      for (let i = 0; i < 4; i++) {
        const cd = r.cards[i];
        rise(cd.el, lt, c.f[i] - 0.12, 0.45, 22);
        op(cd.arrow, prog(lt, c.f[i] + 0.14, c.f[i] + 0.26));
        popIn(cd.rv, lt, c.f[i] + 0.2, 0.9);
        if (cd.note) op(cd.note, prog(lt, c.second - 0.05, c.second + 0.3));
      }
      rise(r.also, lt, c.also, 0.4, 12);
      popIn(r.calm, lt, c.strong, 0.9);
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[0.4, c.d19 + 0.15], [c.dock0, c.dock1], ...c.f.map(t => [t - 0.12, t + 0.2])]); },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.d19, name: 'pop', gain: 0.3 }, { t: c.dock0, name: 'whoosh', gain: 0.26, dur: 0.6 },
          ...c.f.map(t => ({ t: t - 0.1, name: 'thud', gain: 0.26 })), { t: c.also, name: 'tick', gain: 0.24 }, { t: c.strong, name: 'chime', gain: 0.24, dur: 0.6 }];
      },
    };
  })();

  // ================================================================== s02 — table bloat, VACUUM FULL, pg_repack
  SC.s02 = (() => {
    let R = null;
    const EV = [[1], [3], [5, 1], [2], [1], [4], [6, 1], [3], [2], [1], [4], [3]];   // [row id, isDelete]
    const X0 = -170, VEL = 560, PW = 150, STOP0 = 1226 - PW, QGAP = 164;
    const cues = memo(scene => {
      const w = words(scene);
      const c = { upd: w([/^versions/i, /^Updates/i], 0.13), vac: w([/^autovacuum/i, /^Once$/i, /^clears/i], 0.32),
        bigger: w([/^empty/i, /^bloating/i, /^inflating/i, /^over$/i], 0.42), vf: w(/^VACUUM/i, 0.57),
        ae: w(/^ACCESS/i, 0.67), blocked: w([/^everything/i, /^blocking/i], 0.72),
        years: w([/^Teams$/i, /^pg_repack/i, /^years/i], 0.76), works: w(/^solid/i, 0.85), but: w(/^but$/i, 0.87, 1),
        rows: [w(/^extension/i, 0.89), w(/^separate/i, 0.92), w(/^triggers/i, 0.96)] };
      c.s12 = [c.vf - 0.55, c.vf + 0.1]; c.s23 = [c.years - 0.45, c.years + 0.2];
      // heap page events: a new row version lands in the next free slot, the old one dies
      const liveFrom = Array(16).fill(1e9), deadAt = Array(16).fill(1e9), clearAt = Array(16).fill(1e9), lab = Array(16).fill(null);
      const cur = {}, ver = {};
      for (let i = 0; i < 6; i++) { liveFrom[i] = -1; lab[i] = [i + 1, 1]; cur[i + 1] = i; ver[i + 1] = 1; }
      let free = 6;
      const evEnd = Math.max(c.upd + 2.2, c.vac - 0.55);
      c.ev = EV.map(([id, del], k) => {
        const t = c.upd + Math.pow(k / (EV.length - 1), 0.9) * (evEnd - c.upd);
        deadAt[cur[id]] = t;
        if (!del) { ver[id]++; liveFrom[free] = t; lab[free] = [id, ver[id]]; cur[id] = free; free++; }
        return t;
      });
      // autovacuum sweeps all 12 dead tuples into empty FREE pockets, leaving live rows scattered
      let ck = 0;
      for (let i = 0; i < 16; i++) {
        if (deadAt[i] < 1e8) { clearAt[i] = c.vac + 0.12 + (ck++ / 11) * 1.15; }
      }
      c.liveFrom = liveFrom; c.deadAt = deadAt; c.clearAt = clearAt; c.lab = lab;
      // client packets: free flow until the lock barrier drops, then they queue
      c.pk = [0, 1].map(lane => {
        const base = c.ae - 4.26 + lane * 0.31;
        let q = 0;
        return Array.from({ length: 9 }, (_, k) => {
          const s = base + 0.62 * k, tb = s + (STOP0 - X0) / VEL;
          if (tb < c.ae - 0.1) return { s, pass: true };
          const stop = STOP0 - q * QGAP; q++;
          return { s, pass: false, stop, arr: s + (stop - X0) / VEL };
        });
      });
      return c;
    });
    function mount(wrap, scene) {
      wrap.classList.add('q1');
      const c = cues(scene);
      const cells = c.lab.map(([id, v]) => {
        const inner = `<b>row ${id}</b><span>v${v}</span>`;
        return `<div class="q1-hc"><div class="fr">FREE</div><div class="ly lv">${inner}<em>LIVE</em></div><div class="ly dd">${inner}<em>DEAD</em></div></div>`;
      }).join('');
      const pk = (cls, txt) => Array.from({ length: 9 }, () => `<div class="q1-pk ${cls}">${txt}<i class="blk"></i></div>`).join('');
      K.mountShell(wrap, {
        h1Html: 'Table bloat: <em>the 3 AM headache.</em>',
        subHtml: 'Dead tuples pile up, mass deletes leave empty space &mdash; reclaiming it wasn&rsquo;t painless.',
        bodyHtml: `
          <div class="pgw q1-p1">
            <div class="q1-hh"><b><span class="kw">table</span> orders · page 0 · 8 KiB</b><div class="q1-lg"><u class="lv">LIVE</u><u class="dd">DEAD</u><u>FREE</u></div></div>
            <div class="q1-hg">${cells}</div>
            <div class="q1-bm"><span class="l">Dead tuples</span><div class="bar"><i></i></div><b class="v">0 of 16</b></div>
            <i class="p-ring nodim" style="left:34px;top:490px;width:1708px;height:92px"></i>
            <div class="p-pill" style="left:610px;top:598px">Empty pockets inside table files · slower queries</div>
          </div>
          <div class="pgw q1-p2">
            <div class="p-term q1-t2"><div class="p-tabbar">${LIGHTS}<b>psql · prod</b></div><div class="p-code"></div></div>
            <i class="q1-ln" style="top:339px"></i><i class="q1-ln" style="top:499px"></i>
            <div class="q1-lane a">${pk('rd', 'select')}</div><div class="q1-lane b">${pk('wr', 'update')}</div>
            <div class="q1-glass q1-tb"><b>orders</b><span class="s a">reads &amp; writes flowing</span><span class="s b">full table rewrite…</span><div class="pb"><i></i></div><i class="lk"></i></div>
            <i class="q1-wall"></i>
            <div class="q1-plate">${LOCK(22, '#fff')}ACCESS EXCLUSIVE</div>
            <div class="p-pill" style="left:812px;top:396px;--px:300px">Blocks every read and write</div>
          </div>
          <div class="pgw q1-p3">
            <div class="q1-id"><span class="q1-kick">For years</span><b>pg_repack</b>
              <span class="ok">${CHECK(26)}It&rsquo;s solid</span><span class="but">…with strings attached</span></div>
            <div class="p-nums q1-rows">
              <div class="p-nrow"><b>1</b><div><p class="l1">Extension required</p><p class="l2">not shipped with Postgres</p></div></div>
              <div class="p-nrow"><b>2</b><div><p class="l1">Separate CLI &amp; coordination</p><p class="l2">run from outside the database</p></div></div>
              <div class="p-nrow"><b>3</b><div><p class="l1">Triggers</p><p class="l2">can get tricky under heavy write load</p></div></div>
            </div>
          </div>`,
      });
      const p1 = $(wrap, '.q1-p1'), p2 = $(wrap, '.q1-p2'), p3 = $(wrap, '.q1-p3');
      R = { pg: [p1, p2, p3],
        cells: $$(p1, '.q1-hc').map(el => ({ fr: $(el, '.fr'), lv: $(el, '.lv'), dd: $(el, '.dd') })), lbl: $(p1, '.q1-bm .l'), bar: $(p1, '.q1-bm .bar i'), val: $(p1, '.q1-bm .v'),
        ring1: $(p1, '.p-ring'), pill1: $(p1, '.p-pill'),
        ty: typer($(p2, '.p-code'), [[['kw', 'vacuum full'], ['', ' orders;']]]),
        pk: [$$(p2, '.q1-lane.a .q1-pk'), $$(p2, '.q1-lane.b .q1-pk')].map(a => a.map(el => ({ el, blk: $(el, '.blk') }))),
        sa: $(p2, '.s.a'), sb: $(p2, '.s.b'), pb: $(p2, '.pb i'), lk: $(p2, '.lk'), wall: $(p2, '.q1-wall'), plate: $(p2, '.q1-plate'), pill2: $(p2, '.p-pill'),
        ok: $(p3, '.ok'), but: $(p3, '.but'), rows: $$(p3, '.p-nrow') };
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const p12 = prog(lt, c.s12[0], c.s12[1]), p23 = prog(lt, c.s23[0], c.s23[1]);
      pages(r.pg, [p12, p23], lt);
      if (p12 < 1) {
        let sum = 0, nDead = 0, nFree = 0;
        for (let i = 0; i < 16; i++) {
          const lf = c.liveFrom[i], da = c.deadAt[i], ca = c.clearAt[i], cell = r.cells[i];
          const lv = lf < 0 ? 1 : easeOut(prog(lt, lf, lf + 0.25));
          const dd = prog(lt, da, da + 0.22);
          const cl = prog(lt, ca, ca + 0.26);
          // FREE clears just before the new tuple version lands, then returns as empty space once autovacuum clears the dead tuple
          const frInit = lf < 0 ? 0 : 1 - prog(lt, lf - 0.12, lf - 0.02);
          op(cell.fr, Math.max(frInit, cl));
          op(cell.lv, lv * (1 - cl));
          op(cell.dd, dd * (1 - cl));
          cell.lv.style.transform = `scale(${lerp(0.86, 1, lf < 0 ? 1 : easeOutBack(prog(lt, lf, lf + 0.32))).toFixed(4)})`;
          sum += dd;
          if (lt >= ca + 0.12) nFree++;
          else if (lt >= da) nDead++;
        }
        r.bar.style.width = (sum / 16 * 100).toFixed(2) + '%';
        if (nFree > 0) {
          r.lbl.textContent = 'Empty space (bloat)';
          r.val.textContent = `${nFree} of 16`;
        } else {
          r.lbl.textContent = 'Dead tuples';
          r.val.textContent = `${nDead} of 16`;
        }
        ring(r.ring1, lt, c.bigger - 0.1);
        pill(r.pill1, lt, c.bigger + 0.05);
      }
      if (p12 > 0 && p23 < 1) {
        const typing = lt > c.vf + 0.05 && lt < c.vf + 0.95;
        r.ty.set(r.ty.n * prog(lt, c.vf + 0.05, c.vf + 0.95), typing || blink(lt));
        op(r.sa, 1 - prog(lt, c.vf + 0.95, c.vf + 1.2)); op(r.sb, prog(lt, c.vf + 1.1, c.vf + 1.4));
        r.pb.style.width = (62 * prog(lt, c.vf + 1.15, c.vf + 8)).toFixed(2) + '%';
        const dp = prog(lt, c.ae - 0.05, c.ae + 0.24);
        r.wall.style.display = dp > 0 ? 'block' : 'none';
        r.wall.style.transform = `translateY(${f2(-440 * (1 - easeOut(dp)))}px)`;
        const pp = prog(lt, c.ae + 0.12, c.ae + 0.5);
        r.plate.style.display = pp > 0 ? 'flex' : 'none';
        op(r.plate, prog(lt, c.ae + 0.12, c.ae + 0.28));
        r.plate.style.transform = `scale(${lerp(0.86, 1, easeOutBack(pp)).toFixed(4)})`;
        op(r.lk, prog(lt, c.ae + 0.15, c.ae + 0.45));
        for (let lane = 0; lane < 2; lane++) {
          const y = lane === 0 ? 312 : 472;
          for (let k = 0; k < 9; k++) {
            const d = c.pk[lane][k], e = r.pk[lane][k];
            let x = X0 + VEL * (lt - d.s), o = 1, blk = 0;
            if (d.pass) o = 1 - prog(x, 1150, 1300);
            else if (lt >= d.arr) { const b = prog(lt, d.arr, d.arr + 0.3); x = d.stop - 9 * Math.sin(Math.PI * b) * (1 - b); blk = prog(lt, d.arr, d.arr + 0.25); }
            if (x < -165 || o <= 0.001) { e.el.style.display = 'none'; continue; }
            e.el.style.display = 'flex';
            e.el.style.opacity = o.toFixed(3);
            e.el.style.transform = `translate(${f2(x)}px, ${y}px)`;
            op(e.blk, blk);
          }
        }
        pill(r.pill2, lt, c.blocked - 0.25);
      }
      if (p23 > 0) {
        popIn(r.ok, lt, c.works - 0.3);
        rise(r.but, lt, c.but - 0.05, 0.45, 10);
        for (let i = 0; i < 3; i++) {
          const on = easeOut(prog(lt, c.rows[i] - 0.1, c.rows[i] + 0.35));
          op(r.rows[i], lerp(0.28, 1, on));
          r.rows[i].style.transform = `translateX(${f2(26 * (1 - on))}px)`;
        }
      }
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[c.vac, c.vac + 1.6], c.s12, c.s23, [c.ae - 0.05, c.ae + 0.3], ...c.rows.map(t => [t - 0.1, t + 0.2])]); },
      sfx(scene) {
        const c = cues(scene);
        return [...c.ev.filter((_, i) => i % 2 === 0).map(t => ({ t, name: 'tick', gain: 0.22 })),
          { t: c.s12[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, { t: c.vf + 0.05, name: 'type', gain: 0.3, dur: 0.9 },
          { t: c.ae + 0.18, name: 'thud', gain: 0.42 }, { t: c.blocked - 0.25, name: 'alert', gain: 0.24, dur: 0.5 },
          { t: c.s23[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, ...c.rows.map(t => ({ t: t - 0.08, name: 'pop', gain: 0.26 }))];
      },
    };
  })();

  // ================================================================== s03 — native REPACK (CONCURRENTLY)
  SC.s03 = (() => {
    let R = null;
    // Real PostgresFM page, framed whole: the full text column with page margins on both sides, and the
    // top/bottom crop falling in blank bands between blocks, so no line of the page is ever cut.
    const VB0 = [65, 0, 2350], VB1 = [190, 244, 2100];
    const B_TITLE = [272, 432, 402, 78], B_PARA = [272, 900, 1898, 130], B_PLAY = [278, 526, 353, 122];
    const OLD = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1];   // 1 = dead block
    const PHASES = ['Heap scan', 'WAL decode', 'Catch up', 'Brief swap lock'];
    const SPLIT = [0, 0.5, 0.76, 1];   // share of the online work per phase; the swap is its own short step
    const INFO = '<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10" fill="none" stroke="#ff9a5c" stroke-width="2"/><path d="M12 11v6" stroke="#ff9a5c" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.4" r="1.4" fill="#ff9a5c"/></svg>';
    const cues = memo(scene => {
      const w = words(scene), D = scene.dur;
      const c = { rep: w(/^REPACK/i, 0.05, 0), unify: w(/^unifying/i, 0.093), rc: w(/^REPACK/i, 0.171, 1), squeeze: w(/^pg_squeeze/i, 0.211, 0),
        logi: w([/^logical/i, /^reading/i, /^write-ahead/i], 0.262), antonin: w(/^Antonin/i, 0.333), pfm: w(/^PostgresFM/i, 0.346),
        story: w([/^behind/i, /^working/i, /^engine/i], 0.424), edge: w(/^wild/i, 0.531), listen: w(/^listen/i, 0.612),
        during: w(/^During/i, 0.675), view: w(/^pg_stat_progress_repack/i, 0.79), zero: w(/^Zero/i, 0.85), almost: w(/^Almost/i, 0.883),
        fin: w([/^upgrades/i, /^final/i], 0.913) };
      c.weHad = pick(w.opt(/^We$/), w.opt(/^Its$/), c.antonin - 0.4);       // "We had Antonin…" / "Its original creator, Antonin Houska…"
      c.badge = clamp(pick(w.opt(/^creator/i), c.antonin + 0.2), c.weHad + 0.3, c.antonin + 0.3);
      c.light = w.opt([/^light$/i, /^holds/i], 0, c.almost);                 // "it holds a light lock…" (null in the older cut)
      c.sw0 = c.rep - 0.5; c.sw1 = c.sw0 + 1.2;
      c.sAB = [c.weHad - 0.55, c.weHad + 0.15]; c.sBC = [c.during - 0.55, c.during + 0.15];
      c.ty1 = [c.rc - 0.1, c.rc + 1.0];
      const t2 = Math.max(c.squeeze + 0.3, c.ty1[1] + 0.35);
      c.ty2 = [t2, Math.min(Math.max(c.logi - 0.15, t2 + 1.5), c.sAB[0] - 0.25)];
      c.zb0 = c.pfm - 0.3; c.zb1 = c.pfm + 0.8;
      c.click = c.listen + 0.12;
      c.p0 = c.during + 0.45; c.p1 = c.zero - 0.2;
      c.fn = Math.min(c.p0 + 1.6, c.p1);
      return c;
    });
    function mount(wrap) {
      wrap.classList.add('q1');
      const blocks = arr => arr.map(d => `<i class="${d ? 'dd' : 'lv'}"></i>`).join('');
      const rw = (cls, txt) => Array.from({ length: 3 }, () => `<div class="q1-rw ${cls}">${txt}</div>`).join('');
      const ARROW = '<svg viewBox="0 0 44 20" width="44" height="20"><path d="M2 10h36M30 3l8 7-8 7" fill="none" stroke="#7d8799" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const PLAY = (w2, h2) => `<svg viewBox="0 0 20 22" width="${w2}" height="${h2}"><path d="M2 1.5l16 9.5-16 9.5z" fill="#0b0e14"/></svg>`;
      const sh = K.mountShell(wrap, {
        h1Html: 'Native <em class="blue">REPACK (CONCURRENTLY).</em>',
        subHtml: 'VACUUM FULL + CLUSTER unified right inside Postgres 19 core.',
        withSweep: true, withCursor: true,
        bodyHtml: `
          <div class="pgw q1-pa">
            <div class="pgw q1-aft">
              <div class="p-term q1-t3"><div class="p-tabbar">${LIGHTS}<b>psql · Postgres 19</b><span class="rtag blue">logical decoding · no triggers</span></div>
                <div class="p-code c1"></div>
                <div class="p-code cm"><span class="cmt">-- watch it live from another session</span></div>
                <div class="p-code c2"></div>
                <div class="q1-ft o">${LOCK(22, '#ff9a5c')}Online rewrite · brief swap lock</div>
              </div>
              <div class="q1-glass q1-gc"><span class="q1-kick o">One command · in core</span>
                <div class="q1-lin"><code>vacuum full</code><i>+</i><code>cluster</code></div>
                <div class="q1-lin q1-uni">${ARROW}<code class="core">repack</code><em>one command</em></div>
                <div class="q1-hr"></div>
                <div class="q1-bl"><i></i>Grew out of the pg_squeeze extension</div>
                <div class="q1-bl"><i></i>Logical decoding of WAL · no triggers</div>
              </div>
            </div>
            <div class="pgw q1-bef"><div class="q1-old"><span class="q1-kick">Before Postgres 19</span>
              <div class="row"><span class="cmd">vacuum full</span><span class="plus">+</span><span class="cmd">cluster</span></div>
              <p>Two separate rewrite commands</p></div></div>
          </div>
          <div class="pgw q1-pb">${shotHTML('q1-s3b', 28, 28, 1040, 622, 'shots/pfm_antonin.png', 'postgres.fm/episodes/pg_squeeze', 'POSTGRESFM GUEST')}
            <div class="q1-glass q1-gc"><span class="q1-kick o">From extension to core</span><h3>Antonin Houska</h3>
              <div class="q1-bdg"><b>Creator of pg_squeeze</b><span>engine brought into Postgres 19 core</span></div>
              <div class="q1-lin sm"><code>pg_squeeze</code>${ARROW}<code class="core">Postgres 19 core</code></div>
              <div class="q1-bl"><i></i>PostgresFM guest · pg_squeeze episode</div>
              <div class="q1-bl"><i></i>Edge cases of rewriting live tables</div>
              <div class="q1-cta">${PLAY(20, 22)}Listen · linked below</div>
            </div>
          </div>
          <div class="pgw q1-pc3">
            <div class="q1-lkc"><span class="sue"><u>${UNLOCK(22, '#9cc0fa')}SHARE UPDATE EXCLUSIVE<em>(reads &amp; writes flow)</em></u></span>
              <span class="ae"><u>${LOCK(22, '#ff9aa6')}ACCESS EXCLUSIVE<em>(brief final swap)</em></u></span></div>
            <div class="q1-lane3">${rw('rd', 'READ')}${rw('wr', 'WRITE')}</div>
            <div class="q1-glass q1-fb" style="left:438px"><b>orders</b><div class="s">bloated heap</div><div class="q1-bk">${blocks(OLD)}</div></div>
            <div class="q1-glass q1-fb nw" style="left:1258px"><b>new compact file</b><div class="s">live tuples only</div><div class="q1-bk">${Array.from({ length: 24 }, (_, i) => `<i>${i < 12 ? '<u></u>' : ''}</i>`).join('')}</div></div>
            <div class="q1-pipe"><i></i><i></i><i></i><i></i></div>
            <div class="q1-pchip ld"><span>logical decoding</span></div>
            <div class="q1-pchip sw"><span>${LOCK(20, '#ff9aa6')}file swap</span></div>
            <div class="q1-pnote">no triggers</div>
            <div class="q1-zq"><span class="zl">Zero blocking?</span><span class="al">Almost.</span></div>
            <div class="q1-pr"><span class="lb">pg_stat_progress_repack</span><span class="pc">0%</span>
              <div class="q1-ph">${PHASES.map((n, i) => `<div${i === 3 ? ' class="lk"' : ''}><u><i></i></u><span>${n}</span></div>`).join('')}</div></div>
            <div class="q1-fnw"><div class="q1-fn">${INFO}<b>Requires PK or replica identity index</b><i>·</i>not MVCC-safe for older snapshots</div></div>
            <i class="p-ring lite" style="left:868px;top:166px;width:340px;height:146px"></i>
            <div class="q1-ctr" style="left:638px;width:800px;top:436px"><div class="p-pill ctr">Final swap: brief ACCESS EXCLUSIVE lock</div></div>
          </div>`,
      });
      const pa = $(wrap, '.q1-pa'), pb = $(wrap, '.q1-pb'), pc = $(wrap, '.q1-pc3');
      const SB = shotCtl(wrap, 'q1-s3b', 2480, 28, 28, 1040, 622);
      const play = SB.rect(B_PLAY, 8, VB1);
      R = { sweep: sh.sweep, cursor: sh.cursor, pg: [pa, pb, pc], bef: $(pa, '.q1-bef'), SB,
        rtag: $(pa, '.q1-t3 .rtag'), cm: $(pa, '.q1-t3 .cm'), ftA: $(pa, '.q1-ft'), uni: $(pa, '.q1-uni'), blA: $$(pa, '.q1-bl'),
        ty1: typer($(pa, '.q1-t3 .c1'), [[['kw', 'repack'], ['', ' ('], ['kw', 'concurrently'], ['', ') orders;']]]),
        ty2: typer($(pa, '.q1-t3 .c2'), [[['kw', 'select']], [['', '  phase,']], [['', '  heap_tuples_scanned']], [['kw', 'from'], ['', ' pg_stat_progress_repack;']]]),
        rb: SB.ring('lite'), rB: [SB.rect(B_TITLE, 8, VB1), SB.rect(B_PARA, 8, VB1), play],
        playPt: { x: SB.ox + play.l + play.w * 0.62, y: SB.oy + play.t + play.h * 0.6 },
        h3: $(pb, 'h3'), bdg: $(pb, '.q1-bdg'), lin: $(pb, '.q1-lin'), bl: $$(pb, '.q1-bl'), cta: $(pb, '.q1-cta'),
        rw: [$$(pc, '.q1-rw.rd'), $$(pc, '.q1-rw.wr')], nb: $$(pc, '.nw .q1-bk u'), dots: $$(pc, '.q1-pipe i'),
        sue: $(pc, '.q1-lkc .sue'), ae: $(pc, '.q1-lkc .ae'), fn: $(pc, '.q1-fn'),
        ld: $(pc, '.q1-pchip.ld'), swc: $(pc, '.q1-pchip.sw'), zl: $(pc, '.zl'), al: $(pc, '.al'),
        lb: $(pc, '.q1-pr .lb'), pcn2: $(pc, '.q1-pr .pc'), ph: $$(pc, '.q1-ph > div').map(el => ({ fill: $(el, 'u i'), lab: $(el, 'span') })),
        rc: $(pc, '.p-ring'), pf: $(pc, '.p-pill.ctr') };
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const pAB = prog(lt, c.sAB[0], c.sAB[1]), pBC = prog(lt, c.sBC[0], c.sBC[1]);
      pages(r.pg, [pAB, pBC], lt);
      // ---- A: two old commands -> sweep -> one native command in a clean terminal
      const swp = prog(lt, c.sw0, c.sw1);
      K.updateSweep(r.sweep, r.bef, pAB < 1 ? easeInOut(swp) : 1);
      r.bef.style.display = swp >= 1 ? 'none' : 'block';
      if (pAB < 1) {
        popIn(r.uni, lt, c.unify - 0.05, 0.9);
        const t1 = lt > c.ty1[0] && lt < c.ty1[1], t2 = lt > c.ty2[0] && lt < c.ty2[1];
        r.ty1.set(r.ty1.n * prog(lt, c.ty1[0], c.ty1[1]), t1 || (lt < c.ty2[0] && blink(lt)));
        rise(r.ftA, lt, c.ty1[1] + 0.1, 0.45, 12);
        op(r.cm, prog(lt, c.ty2[0] - 0.3, c.ty2[0] - 0.05));
        r.ty2.set(r.ty2.n * prog(lt, c.ty2[0], c.ty2[1]), lt >= c.ty2[0] && (t2 || blink(lt)));
        rise(r.blA[0], lt, c.squeeze - 0.1, 0.5, 0, 22);
        rise(r.blA[1], lt, c.logi - 0.1, 0.5, 0, 22);
        op(r.rtag, prog(lt, c.logi - 0.05, c.logi + 0.3));
      }
      // ---- B: the real PostgresFM episode with the creator of pg_squeeze
      let curO = 0, cx = 0, cy = 0, click = 0;
      if (pAB > 0 && pBC < 1) {
        r.SB.cam(mixV(VB0, VB1, easeInOut(prog(lt, c.zb0, c.zb1))));
        if (ring(r.rb, lt, c.zb1, c.sBC[0] - 0.1)) {
          const a = mixR(r.rB[0], r.rB[1], easeInOut(prog(lt, c.story - 0.1, c.story + 0.4)));
          box(r.rb, mixR(a, r.rB[2], easeInOut(prog(lt, c.listen - 0.5, c.listen))));
        }
        rise(r.h3, lt, c.antonin - 0.2, 0.5, 16);
        popIn(r.bdg, lt, c.badge, 0.9);
        rise(r.lin, lt, c.badge + 0.45, 0.5, 14);
        rise(r.bl[0], lt, c.pfm - 0.1, 0.5, 0, 22);
        rise(r.bl[1], lt, c.edge - 0.1, 0.5, 0, 22);
        popIn(r.cta, lt, c.listen - 0.2);
        const mv = easeInOut(prog(lt, c.listen - 0.75, c.click - 0.08));
        cx = lerp(r.playPt.x + 250, r.playPt.x, mv); cy = lerp(r.playPt.y + 190, r.playPt.y, mv);
        curO = prog(lt, c.listen - 0.8, c.listen - 0.6) * (1 - prog(lt, c.click + 0.7, c.click + 0.9));
        click = lt > c.click - 0.06 ? clamp((lt - (c.click - 0.06)) / 0.5) : 0;
      }
      K.updateCursor(r.cursor, cx, cy, curO, click >= 1 ? 0 : click);
      // ---- C: live logical-decoding pipeline under SHARE UPDATE EXCLUSIVE -> brief ACCESS EXCLUSIVE swap
      if (pBC > 0) {
        const pr = prog(lt, c.p0, c.p1), p = lerp(pr, easeInOut(pr), 0.5);
        const stop = prog(lt, c.fin, c.fin + 0.5);
        const tf = lt < c.fin ? lt : c.fin + (0.5 / 3) * easeOut(stop);
        for (let lane = 0; lane < 2; lane++) for (let i = 0; i < 3; i++) {
          const ph = frac(tf * 0.42 + i / 3 + lane * 0.17);
          const e = r.rw[lane][i];
          const x = lerp(-130, 330, ph);
          e.style.transform = `translate(${f2(x)}px, ${lane === 0 ? 158 : 278}px)`;
          op(e, prog(x, 10, 72) * (1 - prog(ph, 0.72, 1)));   // fully inside the lens before it shows
        }
        const flow = prog(lt, c.p0 - 0.15, c.p0 + 0.15) * (1 - prog(lt, c.p1, c.p1 + 0.3));
        r.dots.forEach((d, i) => {
          const ph = frac(lt * 0.9 + i / 4);
          d.style.transform = `translateX(${f2(ph * 440)}px)`;
          op(d, flow * Math.sin(Math.PI * ph));
        });
        r.nb.forEach((u, i) => op(u, clamp(p * 12 - i)));
        const sw = prog(lt, c.fin - 0.05, c.fin + 0.2), lock = prog(lt, c.fin, c.fin + 0.45);
        for (let i = 0; i < 4; i++) {
          const f = i < 3 ? prog(p, SPLIT[i], SPLIT[i + 1]) : lock;
          r.ph[i].fill.style.width = (f * 100).toFixed(2) + '%';
          r.ph[i].lab.style.color = f <= 0 ? '#7d8799' : i === 3 ? '#ff9aa6' : '#e2e8f0';
        }
        r.pcn2.textContent = Math.round(96 * p + 4 * lock) + '%';
        r.lb.style.color = lt >= c.view - 0.05 ? '#f6f7f9' : '#aeb7c7';
        const zq = prog(lt, c.zero - 0.05, c.zero + 0.15) * (1 - prog(lt, c.fin - 0.2, c.fin));
        const al = prog(lt, c.almost - 0.05, c.almost + 0.12);
        op(r.zl, zq * (1 - al)); op(r.al, zq * al);
        op(r.ld, 1 - sw); op(r.swc, sw);
        // lock level held right now: light lock while the rebuild runs, the strong one only for the swap
        const held = easeOut(prog(lt, c.p0 - 0.1, c.p0 + 0.3));
        const nudge = c.light === null ? 0 : Math.sin(Math.PI * prog(lt, c.light - 0.05, c.light + 0.5));
        op(r.sue, held * (1 - sw));
        r.sue.style.transform = `translateY(${f2(-10 * (1 - held))}px) scale(${(1 + 0.05 * nudge).toFixed(4)})`;
        op(r.ae, sw);
        r.ae.style.transform = `scale(${lerp(0.9, 1, easeOutBack(prog(lt, c.fin - 0.05, c.fin + 0.37))).toFixed(4)})`;
        rise(r.fn, lt, c.fn, 0.45, 10);
        ring(r.rc, lt, c.fin);
        pill(r.pf, lt, c.fin + 0.25);
      }
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[c.sw0, c.sw1], c.sAB, [c.zb0, c.zb1], c.sBC]); },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.sw0 + 0.05, name: 'whoosh', gain: 0.42, dur: 0.9 }, { t: c.unify - 0.05, name: 'pop', gain: 0.26 },
          { t: c.ty1[0], name: 'type', gain: 0.3, dur: 1.1 }, { t: c.ty2[0], name: 'type', gain: 0.26, dur: Math.min(1.6, c.ty2[1] - c.ty2[0]) },
          { t: c.sAB[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, { t: c.badge, name: 'pop', gain: 0.28 },
          { t: c.pfm - 0.1, name: 'tick', gain: 0.26 }, { t: c.edge - 0.1, name: 'tick', gain: 0.26 },
          { t: c.click, name: 'click', gain: 0.34 }, { t: c.sBC[0], name: 'whoosh', gain: 0.3, dur: 0.6 },
          { t: c.p1, name: 'chime', gain: 0.24, dur: 0.5 }, { t: c.fin + 0.05, name: 'thud', gain: 0.36 }];
      },
    };
  })();

  // ================================================================== s04 — multi-TiB open question + the 19-likes study
  SC.s04 = (() => {
    let R = null;
    // Real PostgresFM page, framed whole (same rule as s03): full text column, crop edges in blank bands.
    const V0 = [40, 0, 2400], V1 = [160, 255, 2160];
    const HEAD = [270, 418, 1586, 238];
    const ASK = '<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="10" fill="none" stroke="#ff7a33" stroke-width="2.2"/><path d="M9.1 9.4a3 3 0 1 1 4.5 2.6c-.9.5-1.6 1.1-1.6 2.2" fill="none" stroke="#ff7a33" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="17.5" r="1.3" fill="#ff7a33"/></svg>';
    const THUMB = '<svg viewBox="0 0 24 24" width="32" height="32"><path d="M2 21h4V9H2v12zm20-11c0-1.1-.9-2-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7c.1-.3.2-.5.2-.8v-2z" fill="#0b0e14"/></svg>';
    const cues = memo(scene => {
      const w = words(scene);
      const c = { multi: w(/^multi/i, 0.127), rc: w(/^REPACK/i, 0.307, 0), pgr: w(/^pg_repack/i, 0.392, 0),
        open: w([/^may$/i, /^yet$/i, /^tested/i], 0.436), study: w([/^smooth/i, /^studied/i, /^limits/i], 0.497),
        iff: w(/^If$/, 0.562, 0), n19: w(/^19$/, 0.609), likes: w(/^likes/i, 0.632), run: w(/^run$/i, 0.693),
        push: w([/^push/i, /^measure/i], 0.828), pub: w(/^publish/i, 0.924) };
      c.z0 = 0.5; c.z1 = 1.7;
      c.title = Math.max(0.45, Math.min(c.multi, c.rc) - 0.35);     // the card title leads whichever is named first
      c.study = Math.max(c.study, c.open + 0.4);
      c.sAB = [c.iff - 0.45, c.iff + 0.25];
      return c;
    });
    function mount(wrap) {
      wrap.classList.add('q1');
      K.mountShell(wrap, {
        h1Html: 'Multi-TiB reality &amp; <em>the 19-likes study.</em>',
        subHtml: 'Where do REPACK (CONCURRENTLY) and pg_repack actually hit limits?',
        bodyHtml: `
          <div class="pgw q1-pa">${shotHTML('q1-s4', 28, 28, 1080, 622, 'shots/pfm_pg19.png', 'postgres.fm/episodes/postgres-19', 'POSTGRESFM · V19')}
            <div class="p-pill">Our full Postgres 19 episode</div>
            <div class="q1-glass q1-cv"><span class="q1-kick o">Open question · candid caveat</span>
              <h3><em>Multi-TiB</em> under<br>heavy write load</h3>
              <div class="rw first"><i class="am"></i>REPACK (CONCURRENTLY)${ASK}</div>
              <div class="rw"><i class="am"></i>pg_repack${ASK}</div>
              <p class="qt">Yet to be tested &amp; studied<span>finding real practical limits</span></p>
            </div>
          </div>
          <div class="pgw q1-pb"><div class="q1-hero">
            <b class="big"><span>0</span></b>
            <div class="rt"><p class="lk">likes</p><p class="un">unlocks a full DBLab Forge REPACK study</p>
              <div class="cmp"><code>REPACK (CONCURRENTLY)</code><i>vs</i><code>pg_repack</code><em>· all results published</em></div>
              <div class="cta">${THUMB}Hit like &amp; drop a comment</div></div>
          </div></div>`,
      });
      const pa = $(wrap, '.q1-pa'), pb = $(wrap, '.q1-pb');
      const S = shotCtl(wrap, 'q1-s4', 2480, 28, 28, 1080, 622);
      const rh = S.rect(HEAD, 8, V1);
      const pl = $(pa, '.p-pill');
      // sits in the blank band right of the page's own buttons, so no real UI hides behind it
      pl.style.left = f2(S.ox + rh.l + 470) + 'px'; pl.style.top = f2(S.oy + rh.t + rh.h + 30) + 'px';
      R = { pg: [pa, pb], S, ring: S.ring('lite'), pill: pl, kick: $(pa, '.q1-kick'), h3: $(pa, 'h3'), h3em: $(pa, 'h3 em'), qt: $(pa, '.qt'),
        rows: $$(pa, '.rw').map(el => ({ el, am: $(el, '.am'), ic: $(el, 'svg') })),
        big: $(pb, '.big'), num: $(pb, '.big span'), un: $(pb, '.un'), cmp: $(pb, '.cmp'), pub: $(pb, '.cmp em'), cta: $(pb, '.cta') };
      box(R.ring, rh);
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const pAB = prog(lt, c.sAB[0], c.sAB[1]);
      pages(r.pg, [pAB], lt);
      if (pAB < 1) {
        r.S.cam(mixV(V0, V1, easeInOut(prog(lt, c.z0, c.z1))));
        ring(r.ring, lt, c.z1 - 0.1);
        pill(r.pill, lt, c.z1 + 0.35);
        rise(r.kick, lt, 0.25, 0.45, 10);
        rise(r.h3, lt, c.title, 0.5, 16);
        const hot = prog(lt, c.multi - 0.05, c.multi + 0.3);
        r.h3em.style.color = `rgb(${Math.round(lerp(246, 255, hot))},${Math.round(lerp(247, 154, hot))},${Math.round(lerp(249, 92, hot))})`;
        const am = prog(lt, c.study - 0.15, c.study + 0.2);
        [c.rc, c.pgr].forEach((t, i) => { rise(r.rows[i].el, lt, t - 0.1, 0.45, 14); op(r.rows[i].am, am); op(r.rows[i].ic, am); });
        rise(r.qt, lt, c.open - 0.1, 0.5, 14);
      }
      if (pAB > 0) {
        const cp = prog(lt, c.sAB[0] + 0.3, c.n19);
        const n = lt >= c.n19 ? 19 : Math.min(18, Math.floor(19 * Math.pow(cp, 0.8)));
        r.num.textContent = String(n);
        op(r.big, lerp(0.4, 1, n / 19));
        r.num.style.transform = `scale(${(1 + 0.07 * Math.sin(Math.PI * prog(lt, c.n19, c.n19 + 0.45))).toFixed(4)})`;
        rise(r.un, lt, c.run - 0.15, 0.5, 14);
        rise(r.cmp, lt, c.push - 0.1, 0.5, 14);
        op(r.pub, prog(lt, c.pub - 0.05, c.pub + 0.3));
        popIn(r.cta, lt, c.likes + 0.1);
      }
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[c.z0, c.z1], c.sAB]); },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.z1 + 0.35, name: 'pop', gain: 0.24 }, { t: c.open - 0.1, name: 'pop', gain: 0.26 }, { t: c.study - 0.15, name: 'tick', gain: 0.24 },
          { t: c.sAB[0], name: 'whoosh', gain: 0.32, dur: 0.6 }, { t: c.n19, name: 'thud', gain: 0.4 },
          { t: c.likes + 0.1, name: 'click', gain: 0.3 }, { t: c.push - 0.1, name: 'tick', gain: 0.26 }];
      },
    };
  })();

  // ================================================================== s05 — autovacuum priority scoring (per database) + parallel index vacuuming
  SC.s05 = (() => {
    let R = null;
    const ROWS = [['audit_log', 1.31], ['sessions', 1.12], ['events_archive', 1.04], ['orders', 4.72]];   // queue order before 19
    const AFTER = [1, 2, 3, 0];
    const TOP = s => 150 + s * 112;
    const IDX = ['orders_pkey', 'orders_customer_id_idx', 'orders_created_at_idx', 'orders_status_idx'];
    const SWEEP = [2.6, 3.0, 2.4, 2.8];
    const PLUS = { x: 524, y: 301 };
    const cues = memo(scene => {
      // the newer cut says "wraparound" once before the hot table shows up, so later cues search from the earlier ones
      const w = words(scene), D = scene.dur;
      const c = { noglob: w([/^global/i, /^urgency/i, /^ranking/i], 0.28), hot: w(/^hot$/i, 0.336), scoring: w(/^priority/i, 0.549),
        view: w(/^pg_stat_autovacuum_scores/i, 0.606), risk: w(/^riskiest/i, 0.702), raise: w(/^raise/i, 0.87), def: w(/^default/i, 0.956) };
      c.bloat = pick(w.opt(/^bloat/i, 0, c.hot), D * 0.372);
      c.wrap = pick(w.opt(/^wraparound/i, 0, c.bloat), D * 0.415);
      c.behind = pick(w.opt(/^behind/i, 0, c.wrap), D * 0.45);
      c.in19 = pick(w.opt(/^In$/, 0, c.behind), D * 0.477);
      c.also = pick(w.opt(/^It$/, 0, c.risk), w.opt(/^also/i, 0, c.risk), D * 0.758);
      c.mv0 = c.risk - 0.3; c.mv1 = c.risk + 0.5;
      c.sAB = [c.also - 0.15, c.also + 0.55];
      c.ck = [0, 1, 2, 3].map(i => c.raise + 0.12 + 0.26 * i);
      return c;
    });
    function mount(wrap) {
      wrap.classList.add('q1');
      const ranks = [0, 1, 2, 3].map(s => `<div class="q1-rk" style="top:${TOP(s)}px">#${s + 1}<u style="color:${s === 0 ? '#ff7a33' : '#F2495C'}">#${s + 1}</u></div>`).join('');
      const rows = ROWS.map(([nm], i) => `<div class="q1-rw5${i === 3 ? ' hot' : ''}"><i class="ht"></i><span class="nm">${nm}</span>
        ${i === 3 ? '<div class="tg"><span>dead tuples</span><span>wraparound risk</span></div>' : ''}<div class="bar"><i></i></div><span class="sc">0.00</span></div>`).join('');
      const lanes = IDX.map((nm, i) => `<div class="q1-glass q1-wl" style="top:${104 + i * 126}px"><span class="nm">${nm}</span>
        <span class="q1-tg idle">idle</span><span class="q1-tg green">worker ${i + 1}</span><div class="tr"><i></i></div><i class="hd"></i></div>`).join('');
      const sh = K.mountShell(wrap, {
        h1Html: 'Autovacuum: <em>riskiest table first.</em>',
        subHtml: 'Priority scoring within each database + parallel index vacuuming.',
        withCursor: true,
        bodyHtml: `
          <div class="pgw q1-pa">
            <div class="q1-tt"><div class="a"><b>Autovacuum queue</b><span class="q1-tg red">before 19 · no urgency ranking</span></div>
              <div class="b"><b>pg_stat_autovacuum_scores</b><span class="q1-tg green">Postgres 19 · scored within each database</span></div></div>
            <div class="q1-th"><span style="left:8px">#</span><span style="left:168px">relname</span><span class="sch" style="left:1132px">score</span></div>
            ${ranks}${rows}
            <i class="p-ring nodim"></i>
            <div class="p-pill" style="left:690px;top:266px">Urgency-ranked within each database</div>
          </div>
          <div class="pgw q1-pb">
            <span class="q1-kick" style="position:absolute;left:72px;top:52px">Server setting · default 0</span>
            <div class="q1-guc">autovacuum_max_parallel_workers</div>
            <div class="q1-glass q1-cnt"><div class="strip">${[0, 1, 2, 3, 4].map(d => `<div class="d${d ? '' : ' z'}">${d}</div>`).join('')}</div></div>
            <div class="q1-glass q1-plus"><i class="hl"></i>+</div>
            <div class="p-pill" style="left:72px;top:482px;--px:150px">Default is 0 — raise to enable</div>
            <div class="q1-ih"><b>orders</b><span>parallel index vacuuming</span></div>
            ${lanes}
          </div>`,
      });
      const pa = $(wrap, '.q1-pa'), pb = $(wrap, '.q1-pb');
      R = { cursor: sh.cursor, pg: [pa, pb], ta: $(pa, '.q1-tt .a'), tagA: $(pa, '.q1-tt .a .q1-tg'), tb: $(pa, '.q1-tt .b'), sch: $(pa, '.sch'),
        rk: $$(pa, '.q1-rk u'), rows: $$(pa, '.q1-rw5').map(el => ({ el, ht: $(el, '.ht'), tags: $$(el, '.tg span'), barW: $(el, '.bar'), bar: $(el, '.bar i'), sc: $(el, '.sc') })),
        ring: $(pa, '.p-ring'), pill: $(pa, '.p-pill'), vname: $(pa, '.q1-tt .b b'),
        strip: $(pb, '.strip'), hl: $(pb, '.hl'), pillB: $(pb, '.p-pill'),
        lanes: $$(pb, '.q1-wl').map(el => ({ el, idle: $(el, '.idle'), wk: $(el, '.green'), fill: $(el, '.tr i'), hd: $(el, '.hd') })) };
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const pAB = prog(lt, c.sAB[0], c.sAB[1]);
      pages(r.pg, [pAB], lt);
      if (pAB < 1) {
        const m = easeInOut(prog(lt, c.mv0, c.mv1));
        op(r.ta, 1 - prog(lt, c.in19 - 0.1, c.in19 + 0.2)); op(r.tb, prog(lt, c.in19 + 0.1, c.in19 + 0.45));
        op(r.tagA, prog(lt, c.noglob - 0.1, c.noglob + 0.25));
        op(r.sch, prog(lt, c.scoring, c.scoring + 0.3));
        r.vname.style.color = lt >= c.view - 0.05 ? '#f6f7f9' : '#9aa6b8';
        r.vname.style.textShadow = `0 0 ${f2(26 * Math.sin(Math.PI * prog(lt, c.view - 0.05, c.view + 0.9)))}px rgba(87,148,242,.9)`;
        op(r.rk[3], prog(lt, c.behind - 0.1, c.behind + 0.2) * (1 - m)); op(r.rk[0], m);
        let oy = 0;
        for (let i = 0; i < 4; i++) {
          const row = r.rows[i], y = lerp(TOP(i), TOP(AFTER[i]), m);
          if (i === 3) oy = y;
          const lift = i === 3 ? 1 + 0.012 * Math.sin(Math.PI * m) : 1;
          row.el.style.transform = `translateY(${f2(y)}px) scale(${lift.toFixed(4)})`;
          row.el.style.zIndex = i === 3 ? '3' : '1';
          op(row.el, easeOut(prog(lt, 0.3 + 0.12 * i, 0.8 + 0.12 * i)));
          const sp = easeOut(prog(lt, c.scoring + 0.1 + 0.08 * i, c.scoring + 0.9 + 0.08 * i));
          op(row.barW, prog(lt, c.scoring, c.scoring + 0.3)); op(row.sc, prog(lt, c.scoring + 0.05, c.scoring + 0.35));
          row.bar.style.width = (ROWS[i][1] / 5 * 100 * sp).toFixed(2) + '%';
          row.sc.textContent = (ROWS[i][1] * sp).toFixed(2);
        }
        const hot = r.rows[3];
        op(hot.ht, prog(lt, c.hot - 0.1, c.hot + 0.3));
        popIn(hot.tags[0], lt, c.bloat - 0.1); popIn(hot.tags[1], lt, c.wrap - 0.1);
        if (ring(r.ring, lt, c.mv0 - 0.35)) box(r.ring, { l: 172, t: oy - 8, w: 1564, h: 112 });
        pill(r.pill, lt, c.mv1 + 0.05);
      }
      let curO = 0, cx = 0, cy = 0, click = 0;
      if (pAB > 0) {
        let val = 0, hl = 0;
        for (let i = 0; i < 4; i++) {
          const t = c.ck[i];
          val += easeOut(prog(lt, t, t + 0.2));
          if (lt >= t) hl = Math.max(hl, 1 - prog(lt, t, t + 0.25));
          if (lt >= t - 0.05) click = clamp((lt - (t - 0.05)) / 0.26);
          const ln = r.lanes[i], on = easeOut(prog(lt, t, t + 0.35));
          const sp = prog(lt, t + 0.15, t + 0.15 + SWEEP[i]);
          op(ln.el, lerp(0.42, 1, on)); op(ln.idle, 1 - on); op(ln.wk, on);
          ln.fill.style.width = (sp * 100).toFixed(2) + '%';
          ln.hd.style.transform = `translateX(${f2(sp * 914)}px)`;
          op(ln.hd, on * (1 - prog(sp, 0.97, 1)));
        }
        r.strip.style.transform = `translateY(${f2(-290 * val)}px)`;
        const mv = easeInOut(prog(lt, c.raise - 0.8, c.raise + 0.02));
        cx = lerp(PLUS.x + 150, PLUS.x, mv); cy = lerp(PLUS.y + 250, PLUS.y, mv);
        curO = prog(lt, c.raise - 0.85, c.raise - 0.65) * (1 - prog(lt, c.ck[3] + 0.6, c.ck[3] + 0.8));
        op(r.hl, Math.max(hl, 0.5 * prog(lt, c.raise - 0.1, c.raise + 0.05) * (1 - prog(lt, c.ck[3] + 0.5, c.ck[3] + 0.8))));
        pill(r.pillB, lt, c.sAB[1] - 0.25);
        if (lt > c.def) r.pillB.style.transform = `scale(${(1 + 0.05 * Math.sin(Math.PI * prog(lt, c.def, c.def + 0.5))).toFixed(4)})`;
      }
      K.updateCursor(r.cursor, cx, cy, curO, click >= 1 ? 0 : click);
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[c.mv0, c.mv1], c.sAB, [c.ck[0], c.ck[3] + 0.25]]); },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.hot - 0.1, name: 'alert', gain: 0.2, dur: 0.5 }, { t: c.scoring + 0.1, name: 'tick', gain: 0.26 },
          { t: c.mv0, name: 'whoosh', gain: 0.3, dur: 0.7 }, { t: c.mv1 + 0.05, name: 'pop', gain: 0.3 },
          { t: c.sAB[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, ...c.ck.map(t => ({ t, name: 'click', gain: 0.32 })), { t: c.ck[3] + 0.25, name: 'chime', gain: 0.22, dur: 0.5 }];
      },
    };
  })();

  // ================================================================== s06 — query plan advice + postgres_fdw
  SC.s06 = (() => {
    let R = null;
    // LINEAR y-axis, 0..9,000 ms (never a log scale). The time axis compresses when the terminal slides in.
    const PX0 = 232, PXW = 1700, PXN = 932, PY0 = 556, PH = 462, YMAX = 9000;
    const yOf = ms => PY0 - ms / YMAX * PH;
    const U1 = 0.27, U2 = 0.30, UF = 0.52, U3 = 0.66, U4 = 0.685, UE = 0.985;
    const NA = 34, NB = 28;
    // Deterministic production-style series: [u, ms, regime]. Hash Join 10..18 ms, Nested Loop 7,450..8,850 ms.
    const SER = (() => {
      let sd = 19;
      const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const fold = (v, lo, hi) => v > hi ? hi - (v - hi) * 0.6 : v < lo ? lo + (lo - v) * 0.6 : v;
      const pts = [];
      const base = (u0, u1, n, lo, hi, mean) => {
        let x = 0;
        for (let i = 0; i < n; i++) {
          x = 0.45 * x + (rnd() - 0.5) * 4.4;
          const v = mean + x + (rnd() < 0.13 ? 2.2 + rnd() * 2.6 : 0);
          pts.push([lerp(u0, u1, i / (n - 1)), fold(v, lo, hi), 0]);
        }
      };
      base(0, U1, NA, 10, 18, 12.1);
      [[0.2, 900], [0.42, 4300], [0.66, 7350], [0.86, 8620]].forEach(([f, v]) => pts.push([lerp(U1, U2, f), v, 1]));
      let x = 0;
      for (let i = 0; i < 48; i++) {
        x = 0.55 * x + (rnd() - 0.5) * 760;
        const k = rnd();
        const v = 8420 + x + (k < 0.07 ? 280 + rnd() * 240 : k > 0.89 ? -(380 + rnd() * 420) : 0);
        pts.push([lerp(U2, U3, i / 47), fold(v, 7450, 8850), 1]);
      }
      [[0.3, 5200], [0.62, 1150], [0.86, 96]].forEach(([f, v]) => pts.push([lerp(U3, U4, f), v, 1]));
      base(U4, 1, NB, 10, 17, 12.0);
      return pts;
    })();
    const IB = SER.length - NB;
    function msAt(u) {
      if (u <= SER[0][0]) return SER[0][1];
      for (let i = 1; i < SER.length; i++) if (u <= SER[i][0]) {
        const p0 = SER[i - 1], p1 = SER[i];
        return lerp(p0[1], p1[1], (u - p0[0]) / Math.max(1e-9, p1[0] - p0[0]));
      }
      return SER[SER.length - 1][1];
    }
    const TX = 1000, FS = 24, LH = FS * 1.45, CODE_T = 28 + 1 + 46 + 22, CODE_L = TX + 1 + 24, CW = FS * 0.6;
    const NQ = 10, ADV = NQ + 2;      // query lines; first advice line (after the elided plan + its heading)
    const cues = memo(scene => {
      const w = words(scene);
      const c = { hash: w(/^hash/i, 0.081), flip: w(/^flip/i, 0.103), drift: w(/^stats/i, 0.186, 0), pg19: w(/^Postgres$/, 0.23), explain: w(/^EXPLAIN/i, 0.273),
        print: w(/^print/i, 0.347), jo: w(/^join/i, 0.358, 1), scan: w(/^scan/i, 0.38), mini: w(/^mini/i, 0.435), stash: w(/^pg_stash/i, 0.487), shared: w(/^shared/i, 0.588),
        keep: w(/^Keep/i, 0.682), plus: w(/^Plus/i, 0.857), fdw: w(/^postgres_fdw/i, 0.882), imp: w(/^import/i, 0.93) };
      c.sp = [c.pg19 - 0.15, c.pg19 + 0.75];          // chart makes room, terminal slides in
      c.pin = c.shared;                                // the stash call lands -> latency drops
      c.sBC = [c.plus - 0.35, c.plus + 0.35];
      c.T = [0.7, c.flip, c.flip + 0.5, c.sp[0] - 0.1, c.pin, c.pin + 0.4, c.pin + 3.2];
      c.U = [0, U1, U2, UF, U3, U4, UE];
      // terminal A: `load` goes in as the terminal lands, then the query; the plan advice prints on "print"
      c.tyL = [c.sp[1] - 0.05, c.sp[1] + 0.45];
      c.tyQ = [c.tyL[1] + 0.15, Math.max(c.print - 0.15, c.tyL[1] + 1.45)];
      c.out = Math.max(c.print, c.tyQ[1] + 0.1);
      c.outT = [c.out - 0.05, c.out + 0.05, Math.max(c.jo, c.out + 0.25), Math.max(c.jo, c.out + 0.25) + 0.3, Math.max(c.scan, c.out + 0.85)];
      c.ty2 = [c.stash + 0.1, c.pin - 0.3];
      return c;
    });
    function headU(c, lt) {
      let u = 0;
      for (let i = 0; i < c.T.length - 1; i++) if (lt >= c.T[i]) u = lerp(c.U[i], c.U[i + 1], prog(lt, c.T[i], c.T[i + 1]));
      return u;
    }
    // honest zoom inset: on a 0..9,000 ms axis the 10..18 ms jitter is sub-pixel, so it gets its own 0..20 ms window
    function zoomHTML(cls, pts, w, h) {
      const L = 84, RT = 16, T = 24, B = 24, pw = w - L - RT, ph = h - T - B;
      const y = ms => T + ph - ms / 20 * ph, u0 = pts[0][0], u1 = pts[pts.length - 1][0];
      const line = pts.map(q => `${(L + (q[0] - u0) / (u1 - u0) * pw).toFixed(1)},${y(q[1]).toFixed(1)}`).join(' ');
      const grid = [0, 10, 20].map(v => `<line x1="${L}" x2="${w - RT}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#1f2737' : '#3a465c'}" stroke-width="1.5"${v ? ' stroke-dasharray="4 6"' : ''}/>
        <text class="q1-ax s" x="${L - 12}" y="${y(v) + 7}" text-anchor="end">${v} ms</text>`).join('');
      return `<div class="q1-zm ${cls}" data-l="${L}" data-pw="${pw}" style="width:${w}px;height:${h}px"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <defs><clipPath id="q1-zc-${cls}"><rect class="zc" x="0" y="0" width="0" height="${h}"/></clipPath></defs>${grid}
        <polyline clip-path="url(#q1-zc-${cls})" points="${line}" fill="none" stroke="#73BF69" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg><em>zoom</em></div>`;
    }
    function layout(r, px1) {
      if (r.px1 === px1) return;
      r.px1 = px1;
      const P = q => `${(PX0 + q[0] * (px1 - PX0)).toFixed(1)},${yOf(q[1]).toFixed(1)}`;
      const red = SER.slice(NA - 1, IB + 1);
      r.ga.setAttribute('points', SER.slice(0, NA).map(P).join(' '));
      r.rd.setAttribute('points', red.map(P).join(' '));
      r.gb.setAttribute('points', SER.slice(IB).map(P).join(' '));
      const xa = PX0 + red[0][0] * (px1 - PX0), xb = PX0 + red[red.length - 1][0] * (px1 - PX0);
      r.ar.setAttribute('points', `${red.map(P).join(' ')} ${xb.toFixed(1)},${PY0} ${xa.toFixed(1)},${PY0}`);
      r.gl.forEach(l => l.setAttribute('x2', f2(px1)));
      r.tm.setAttribute('x', f2(px1));
      const xp = f2(PX0 + U3 * (px1 - PX0));
      r.pin.setAttribute('x1', xp); r.pin.setAttribute('x2', xp);
    }
    function mount(wrap) {
      wrap.classList.add('q1');
      const tick = v => `<line class="gl" x1="${PX0}" x2="${PXW}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="${v ? '#1a2030' : '#3a465c'}" stroke-width="${v ? 1.5 : 2}"/>
        <text class="q1-ax" x="${PX0 - 18}" y="${yOf(v) + 8}" text-anchor="end">${v.toLocaleString('en-US')} ms</text>`;
      const ln = (cls, col) => `<polyline class="${cls}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      const svg = `<svg class="q1-ch" viewBox="0 0 1776 678" width="1776" height="678" style="position:absolute;left:0;top:0">
        <defs><clipPath id="q1-clip6"><rect class="clip" x="0" y="0" width="0" height="678"/></clipPath></defs>
        ${[0, 3000, 6000, 9000].map(tick).join('')}
        <line x1="${PX0}" x2="${PX0}" y1="${yOf(YMAX)}" y2="${PY0}" stroke="#3a465c" stroke-width="2"/>
        <text class="q1-axt" transform="translate(52 ${(PY0 + yOf(YMAX)) / 2}) rotate(-90)" text-anchor="middle">Latency (ms)</text>
        <text class="q1-ax" x="${PX0}" y="${PY0 + 44}">p95 query latency · linear scale from 0</text>
        <text class="q1-ax tm" x="${PXW}" y="${PY0 + 44}" text-anchor="end">time →</text>
        <line class="pin" y1="${yOf(YMAX)}" y2="${PY0}" stroke="#73BF69" stroke-width="2.5" stroke-dasharray="9 8" opacity="0"/>
        <g clip-path="url(#q1-clip6)"><polygon class="ar" fill="rgba(242,73,92,0.12)"/>${ln('ga', '#73BF69')}${ln('rd', '#F2495C')}${ln('gb', '#73BF69')}</g>
        <circle class="hd" r="8" fill="#fff" stroke="#0b0e14" stroke-width="3"/>
      </svg>`;
      // Terminal A — contrib module pg_plan_advice
      const L1 = [[['kw', 'load'], ['', ' '], ['str', "'pg_plan_advice'"], ['', ';']],
        [],
        [['kw', 'explain'], ['', ' ('], ['kw', 'verbose'], ['', ', '], ['kw', 'plan_advice'], ['', ')']],
        [['kw', 'select']],
        [['', '  ord.id,']],
        [['', '  cust.email']],
        [['kw', 'from'], ['', ' orders '], ['kw', 'as'], ['', ' ord']],
        [['kw', 'inner join'], ['', ' customers '], ['kw', 'as'], ['', ' cust']],
        [['', '  '], ['kw', 'on'], ['', ' ord.customer_id = cust.id']],
        [['kw', 'where'], ['', ' ord.status = '], ['str', "'open'"], ['', ';']]];
      // Terminal B — contrib module pg_stash_advice (advice keywords stay uppercase: that is the mini-language)
      const L2 = [[['kw', 'select'], ['', ' '], ['fn', 'pg_create_advice_stash'], ['', '('], ['str', "'plan_fixes'"], ['', ');']],
        [],
        [['kw', 'select'], ['', ' '], ['fn', 'pg_set_stashed_advice'], ['', '(']],
        [['', '  '], ['str', "'plan_fixes'"], ['', ',']],
        [['', '  '], ['num', '4127650983215'], ['', ',']],
        [['', '  '], ['str', "'HASH_JOIN(cust)'"]],
        [['', ');']],
        [],
        [['kw', 'set'], ['', ' pg_stash_advice.stash_name = '], ['str', "'plan_fixes'"], ['', ';']]];
      const NL1 = L1[0].reduce((n, t) => n + t[1].length, 0);
      K.mountShell(wrap, {
        h1Html: 'Query plan advice, <em>surgically pinned.</em>',
        subHtml: 'Two contrib modules: <code>pg_plan_advice</code> + <code>pg_stash_advice</code>, pinned in shared memory.',
        bodyHtml: `
          <div class="pgw q1-pa">${svg}
            ${zoomHTML('z1', SER.slice(0, NA), 350, 172)}
            <div class="q1-cl g l1" style="top:428px"><b>~12 ms avg</b><span>Hash Join</span></div>
            <div class="q1-cl r l2" style="top:206px"><b>~12 ms</b><span>Nested Loop</span></div>
            <div class="p-pill a">700× slower · stats drift</div>
            <span class="q1-tg green q1-pint">pg_stash_advice pin</span>
            ${zoomHTML('z2', SER.slice(IB), 222, 150)}
            <div class="q1-cl g l3" style="top:400px"><b>~12 ms avg</b><span>Hash Join, pinned</span></div>
            <div class="p-term q1-t6"><div class="p-tabbar">${LIGHTS}<b>psql · prod</b><span class="rtag blue">pg_plan_advice</span><span class="rtag">pg_stash_advice</span></div>
              <div class="p-code c1"></div><div class="p-code c1o" style="top:${f2(46 + NQ * LH)}px"><span class="q1-l out"><span class="dim"> …</span></span><span class="q1-l out"> Generated Plan Advice:</span><span class="q1-l out"><span class="adv">   JOIN_ORDER(ord cust)</span></span><span class="q1-l out"><span class="adv">   HASH_JOIN(cust)</span></span><span class="q1-l out"><span class="adv">   SEQ_SCAN(ord cust)</span></span></div>
              <div class="p-code c2"></div>
              <div class="q1-ft">${CHECK(24)}Shared memory · no app code changes</div></div>
            <i class="p-ring nodim m" style="left:${f2(CODE_L + 3 * CW - 12)}px;top:${f2(CODE_T + ADV * LH - 4)}px;width:${f2(20 * CW + 24)}px;height:${f2(3 * LH + 8)}px"></i>
            <div class="p-pill lft m" style="left:${f2(CODE_L + 23 * CW + 38)}px;top:${f2(CODE_T + (ADV + 1.5) * LH - 23.5)}px">Readable mini-language</div>
            <i class="p-ring nodim k" style="left:${f2(CODE_L + 2 * CW - 12)}px;top:${f2(CODE_T + 5 * LH - 4)}px;width:${f2(17 * CW + 24)}px;height:${f2(LH + 8)}px"></i>
            <div class="p-pill lft k" style="left:${f2(CODE_L + 19 * CW + 38)}px;top:${f2(CODE_T + 5.5 * LH - 23.5)}px">A hint, not a rigid plan</div>
          </div>
          <div class="pgw q1-pc6">
            <div class="q1-fk"><span class="q1-kick o">Plus</span></div>
            <div class="q1-glass q1-ft1">postgres_fdw</div><i class="q1-farr"></i>
            <div class="q1-fp">Imports remote table stats directly</div>
          </div>`,
      });
      const pa = $(wrap, '.q1-pa'), pc = $(wrap, '.q1-pc6');
      const zm = el => ({ el, zc: $(el, '.zc'), l: Number(el.dataset.l), pw: Number(el.dataset.pw) });
      const rt = $$(pa, '.rtag');
      R = { pg: [pa, pc], px1: 0, clip: $(pa, '.clip'), hd: $(pa, '.hd'), ga: $(pa, '.ga'), rd: $(pa, '.rd'), gb: $(pa, '.gb'), ar: $(pa, '.ar'),
        gl: $$(pa, '.gl'), tm: $(pa, '.tm'), pin: $(pa, '.pin'), pint: $(pa, '.q1-pint'),
        z1: zm($(pa, '.z1')), z2: zm($(pa, '.z2')), l1: $(pa, '.l1'), l1n: $(pa, '.l1 b'), l2: $(pa, '.l2'), l2n: $(pa, '.l2 b'), l3: $(pa, '.l3'), l3n: $(pa, '.l3 b'),
        pillA: $(pa, '.p-pill.a'), term: $(pa, '.q1-t6'), tagA: rt[0], tagB: rt[1], c1: $(pa, '.c1'), c1o: $(pa, '.c1o'), out: $$(pa, '.c1o .q1-l'), c2: $(pa, '.c2'),
        ty1: typer($(pa, '.c1'), L1), nl1: NL1, ty2: typer($(pa, '.c2'), L2), ft: $(pa, '.q1-ft'),
        rm: $(pa, '.p-ring.m'), pm: $(pa, '.p-pill.m'), rk: $(pa, '.p-ring.k'), pk: $(pa, '.p-pill.k'),
        tile: $(pc, '.q1-ft1'), kick: $(pc, '.q1-fk'), arr: $(pc, '.q1-farr'), fp: $(pc, '.q1-fp') };
      R.z1.el.style.left = '268px'; R.z1.el.style.top = '240px'; R.z2.el.style.top = '236px';
      R.l3n.style.fontSize = '32px';
      layout(R, PXW);
    }
    function seek(lt, dur, scene) {
      const c = cues(scene), r = R;
      const pBC = prog(lt, c.sBC[0], c.sBC[1]);
      pages(r.pg, [pBC], lt);
      if (pBC < 1) {
        // ---- chart: Hash Join baseline -> plan flip -> Nested Loop plateau -> pinned, back to baseline
        const g = easeInOut(prog(lt, c.sp[0], c.sp[1]));
        const px1 = lerp(PXW, PXN, g), X = u => PX0 + u * (px1 - PX0);
        layout(r, px1);
        const u = headU(c, lt), ms = msAt(u), hx = X(u);
        r.clip.setAttribute('width', f2(hx + 1));
        r.hd.setAttribute('cx', f2(hx)); r.hd.setAttribute('cy', f2(yOf(ms)));
        r.hd.setAttribute('opacity', prog(lt, 0.7, 0.9).toFixed(3));
        r.hd.setAttribute('fill', ms > 200 ? '#ff8d9a' : '#c9efc3');
        op(r.z1.el, prog(lt, 0.75, 1.1) * (1 - prog(lt, c.sp[0] - 0.4, c.sp[0] - 0.1)));
        r.z1.zc.setAttribute('width', f2(r.z1.l + r.z1.pw * prog(u, 0, U1) + 2));
        rise(r.l1, lt, c.hash - 0.1, 0.45, 12);
        r.l1.style.left = f2(lerp(268, 248, g)) + 'px';
        r.l1n.style.fontSize = f2(lerp(40, 32, g)) + 'px';
        rise(r.l2, lt, c.flip + 0.2, 0.4, 14);
        const big = lerp(68, 44, g);
        r.l2.style.left = f2(X(U2) + 28) + 'px';
        r.l2n.style.fontSize = f2(big) + 'px';
        r.l2n.textContent = '~' + Math.round(lerp(12, 8400, easeOut(prog(lt, c.flip + 0.05, c.flip + 0.55)))).toLocaleString('en-US') + ' ms';
        r.pillA.style.left = f2(X(U2) + 28) + 'px'; r.pillA.style.top = f2(206 + big + 66) + 'px';
        pill(r.pillA, lt, c.drift, c.stash - 0.3);
        r.pin.setAttribute('opacity', prog(lt, c.pin - 0.15, c.pin + 0.05).toFixed(3));
        r.pint.style.left = f2(X(U3) + 16) + 'px';
        op(r.pint, prog(lt, c.pin - 0.05, c.pin + 0.2));
        r.z2.el.style.left = f2(X(U4) + 8) + 'px';
        op(r.z2.el, prog(lt, c.pin + 0.35, c.pin + 0.7));
        r.z2.zc.setAttribute('width', f2(r.z2.l + r.z2.pw * prog(u, U4, UE) + 2));
        r.l3.style.left = f2(X(U4) + 8) + 'px';
        rise(r.l3, lt, c.pin + 0.55, 0.45, 12);
        // ---- terminal: explain (verbose, plan_advice) -> pg_set_stashed_advice(...)
        r.term.style.display = g > 0 ? 'block' : 'none';
        r.term.style.transform = `translateX(${f2(780 * (1 - g))}px)`;
        const ph2 = prog(lt, c.stash - 0.25, c.stash);
        op(r.c1, 1 - ph2); op(r.c1o, 1 - ph2); op(r.c2, prog(lt, c.stash, c.stash + 0.15));
        op(r.tagA, 1 - ph2); op(r.tagB, prog(lt, c.stash, c.stash + 0.25));
        const t1 = (lt > c.tyL[0] && lt < c.tyL[1]) || (lt > c.tyQ[0] && lt < c.tyQ[1]), t2 = lt > c.ty2[0] && lt < c.ty2[1];
        r.ty1.set(r.nl1 * prog(lt, c.tyL[0], c.tyL[1]) + (r.ty1.n - r.nl1) * prog(lt, c.tyQ[0], c.tyQ[1]), t1 || (lt < c.out && blink(lt)));
        c.outT.forEach((t, i) => rise(r.out[i], lt, t, 0.3, 0, -10));
        r.ty2.set(r.ty2.n * prog(lt, c.ty2[0], c.ty2[1]), lt > c.ty2[0] && (t2 || blink(lt)));
        ring(r.rm, lt, c.mini - 0.35, c.stash - 0.35);
        pill(r.pm, lt, c.mini - 0.2, c.stash - 0.4);
        rise(r.ft, lt, c.pin + 0.4, 0.45, 12);
        ring(r.rk, lt, c.keep - 0.05);
        pill(r.pk, lt, c.keep + 0.1);
      }
      if (pBC > 0) {
        rise(r.kick, lt, c.sBC[0] + 0.3, 0.45, 10);
        rise(r.tile, lt, c.sBC[0] + 0.3, 0.5, 18);
        const ap = easeOut(prog(lt, c.fdw + 0.8, c.fdw + 1.3));
        r.arr.style.transform = `scaleX(${ap.toFixed(4)})`;
        op(r.arr, prog(lt, c.fdw + 0.8, c.fdw + 0.95));
        const sp = easeOut(prog(lt, c.imp - 0.35, c.imp + 0.25));
        op(r.fp, prog(lt, c.imp - 0.35, c.imp - 0.1));
        r.fp.style.transform = `translateX(${f2(260 * (1 - sp))}px)`;
      }
    }
    return {
      mount, seek,
      isMoving(lt, dur, scene) { const c = cues(scene); return inWin(lt, [[c.flip, c.flip + 0.5], c.sp, [c.pin, c.pin + 0.4], c.sBC, [c.imp - 0.35, c.imp + 0.25]]); },
      sfx(scene) {
        const c = cues(scene);
        return [{ t: c.flip + 0.1, name: 'alert', gain: 0.3, dur: 0.6 }, { t: c.drift, name: 'pop', gain: 0.28 },
          { t: c.sp[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, { t: c.tyL[0], name: 'type', gain: 0.28, dur: Math.min(2.4, c.tyQ[1] - c.tyL[0]) }, { t: c.mini - 0.2, name: 'pop', gain: 0.24 },
          { t: c.ty2[0], name: 'type', gain: 0.28, dur: 2.3 }, { t: c.pin + 0.2, name: 'chime', gain: 0.26, dur: 0.5 }, { t: c.keep + 0.1, name: 'pop', gain: 0.3 },
          { t: c.sBC[0], name: 'whoosh', gain: 0.3, dur: 0.6 }, { t: c.imp - 0.3, name: 'whoosh', gain: 0.22, dur: 0.45 }, { t: c.imp + 0.2, name: 'pop', gain: 0.26 }];
      },
    };
  })();
})();
