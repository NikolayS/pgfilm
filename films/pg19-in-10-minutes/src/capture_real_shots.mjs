import { chromium } from './node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('web/shots');
fs.mkdirSync(OUT, { recursive: true });

const TARGETS = [
  { name: 'docs_release19', url: 'https://www.postgresql.org/docs/19/release-19.html', w: 1280, h: 860 },
  { name: 'docs_repack', url: 'https://www.postgresql.org/docs/19/sql-repack.html', w: 1280, h: 860 },
  { name: 'docs_plan_advice', url: 'https://www.postgresql.org/docs/19/pgplanadvice.html', w: 1280, h: 860 },
  { name: 'docs_publication', url: 'https://www.postgresql.org/docs/19/sql-createpublication.html', w: 1280, h: 860 },
  { name: 'docs_wait_lsn', url: 'https://www.postgresql.org/docs/19/sql-wait.html', w: 1280, h: 860 },
  { name: 'docs_insert_doselect', url: 'https://www.postgresql.org/docs/19/sql-insert.html', w: 1280, h: 860, findText: 'DO SELECT' },
  { name: 'docs_copy', url: 'https://www.postgresql.org/docs/19/sql-copy.html', w: 1280, h: 860, findText: 'FORCE_ARRAY' },
  { name: 'docs_pgbench', url: 'https://www.postgresql.org/docs/19/pgbench.html', w: 1280, h: 860, findText: '--continue-on-error' },
  { name: 'blog_haki', url: 'https://hakibenita.com/postgresql-get-or-create', w: 1280, h: 900 },
  { name: 'blog_jooq_notin', url: 'https://blog.jooq.org/not-in-vs-not-exists/', w: 1280, h: 900 },
  { name: 'site_gaps_wait', url: 'https://gaps.wait.events', w: 1360, h: 920 },
  { name: 'pfm_antonin', url: 'https://postgres.fm/episodes/pg_squeeze', w: 1240, h: 860 },
  { name: 'pfm_haki', url: 'https://postgres.fm/episodes/get-or-create', w: 1240, h: 860 },
  { name: 'pfm_lukas', url: 'https://postgres.fm/episodes/jooq', w: 1240, h: 860 },
  { name: 'pfm_multixact', url: 'https://postgres.fm/episodes/multixact-member-space-exhaustion', w: 1240, h: 860 },
  { name: 'pfm_pg19', url: 'https://postgres.fm/episodes/postgres-19', w: 1240, h: 860 },
];

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--force-color-profile=srgb', '--hide-scrollbars'],
});

for (const t of TARGETS) {
  const ctx = await browser.newContext({
    viewport: { width: t.w, height: t.h },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  try {
    await page.goto(t.url, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(900);
    // Dismiss cookie banners gently if present (never alter page design!)
    for (const sel of ['button:has-text("Accept")', 'button:has-text("OK")', 'button:has-text("Got it")', '[aria-label="Close"]']) {
      const btn = page.locator(sel).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click({ timeout: 1000 }).catch(() => {});
        await page.waitForTimeout(250);
      }
    }
    if (t.findText) {
      await page.evaluate((needle) => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          if (node.nodeValue && node.nodeValue.includes(needle)) {
            const el = node.parentElement;
            if (el) {
              const r = el.getBoundingClientRect();
              window.scrollTo(0, Math.max(0, window.scrollY + r.top - 160));
              break;
            }
          }
        }
      }, t.findText);
      await page.waitForTimeout(300);
    }
    const out = path.join(OUT, `${t.name}.png`);
    await page.screenshot({ path: out, type: 'png' });
    const sz = (fs.statSync(out).size / 1024).toFixed(0);
    console.log(`OK ${t.name}.png (${sz} KB) <- ${t.url}`);
  } catch (e) {
    console.error(`ERR ${t.name}: ${e.message}`);
  } finally {
    await ctx.close();
  }
}

await browser.close();
