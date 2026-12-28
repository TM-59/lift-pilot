// Local only: photographs the title stages, the records page and every scene on a PC and on phones in both
// languages, and fails on small words, small targets, words outside the screen or a covered answer.
//   VIEWS=pc,tall,wide LANGS=en,ja PARTS=title,scenes node scripts/records-shots.cjs   (after make web)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const DIST = path.resolve('dist'),
  OUT = 'build/records-shots';
/** @type {Record<string, string>} */
const MIME = {
  '.html': 'text/html',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json',
};
/** @type {Record<string, { width: number, height: number }>} */
const VIEWS = {
  pc: { width: 1280, height: 800 },
  tall: { width: 390, height: 844 },
  wide: { width: 844, height: 390 },
};
/** @param {string} name @param {string} all */
const pick = (name, all) => (process.env[name] || all).split(',');
const SCENES = ['hangar', 'weir', 'orchard', 'buyer', 'mill', 'doors'];
/** @type {string[]} */
const bad = [];
let shots = 0;

const server = http.createServer((request, response) => {
  const file = path.join(DIST, (request.url ?? '/').split('?')[0].replace(/\/$/, '/index.html'));
  if (!file.startsWith(DIST) || !fs.existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'text/plain' });
  response.end(fs.readFileSync(file));
});
/** @param {import('playwright').Page} page @param {string} name @param {string} root */
async function snap(page, name, root) {
  await page.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode().catch(() => 0))),
  );
  if (root !== '#records')
    await page.evaluate(() =>
      document.querySelector('.flight-panel')?.scrollIntoView({ block: 'start' }),
    );
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 86 });
  shots++;
  const found = await page.evaluate((selector) => {
    const box = document.querySelector(selector);
    /** @type {string[]} */
    const wrong = [];
    if (!box) return ['missing'];
    for (const el of box.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || el.closest('[hidden],[aria-hidden="true"]')) continue;
      const said = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (el.tagName === 'BUTTON' && (r.width < 44 || r.height < 44))
        wrong.push(`target ${el.textContent}`);
      if (said && parseFloat(getComputedStyle(el).fontSize) < 14)
        wrong.push(`small ${el.textContent}`);
      if (said && (r.left < -1 || r.right > innerWidth + 1))
        wrong.push(`outside ${el.textContent}`);
    }
    if (selector !== '#records' && box.scrollHeight > box.clientHeight + 1)
      wrong.push(`does not fit ${box.scrollHeight} > ${box.clientHeight}`);
    return wrong;
  }, root);
  for (const f of found) bad.push(`${name}: ${f}`);
}
/** @param {number} far */
const stored = (far) => {
  const strips = Array.from({ length: far }, (_, i) => `strip.${i + 1}`);
  const scenes = ['hangar', 'weir', 'orchard', 'buyer', 'mill', 'doors', 'end0'].slice(0, far + 2);
  return {
    v: 1,
    far,
    open: far ? [...strips, ...scenes.map((k) => `scene.${k}`), 'feat.clean', 'way.quarry'] : [],
    shown: strips,
  };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(null)));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('no port');
  const base = `http://127.0.0.1:${address.port}/`;
  const browser = await chromium.launch();
  try {
    for (const view of pick('VIEWS', 'pc,tall,wide'))
      for (const lang of pick('LANGS', 'en,ja')) {
        const page = await browser.newPage({ viewport: VIEWS[view], reducedMotion: 'reduce' });
        page.on('pageerror', (e) => bad.push(`error ${e.message}`));
        const ready = () => page.waitForSelector('#welcome-start:enabled');
        await page.goto(`${base}?lang=${lang}`);
        await ready();
        if (pick('PARTS', 'title,scenes').includes('title'))
          for (const far of [0, 1, 2, 3, 4, 5]) {
            await page.evaluate((s) => {
              localStorage.clear();
              localStorage.setItem('lift-pilot.records.v1', JSON.stringify(s));
            }, stored(far));
            await page.reload();
            await ready();
            if (!far) assert.match((await page.textContent('#records-open')) ?? '', / 0%$/);
            assert.equal(await page.getAttribute('#welcome', 'data-stage'), String(far));
            await snap(page, `title${far}-${view}-${lang}`, '#welcome');
            if (far !== 0 && far !== 4) continue;
            await page.click('#records-open');
            await snap(page, `records${far}-${view}-${lang}`, '#records');
            // The page keeps the records in its close event, which comes after the click: wait for it,
            // or it would write over the next stage.
            const closed = page.evaluate(
              () =>
                new Promise((done) => {
                  const page = document.querySelector('#records');
                  page?.addEventListener('close', () => done(null), { once: true });
                }),
            );
            await page.click('#records-back');
            await closed;
            assert.ok(await page.isVisible('#welcome-start'), 'back to the title');
          }
        if (pick('PARTS', 'title,scenes').includes('scenes')) {
          // The real C ferry: every hop is left to the trailer (nose down into the ground three times).
          for (const mill of [0, 1]) {
            await page.reload();
            await ready();
            // The landing words fade by themselves; the words under them are what is checked here.
            await page.addStyleTag({ content: '#cheer { display: none !important; }' });
            await page.click('#welcome-start');
            let done = false;
            while (!done) {
              const id = await page.evaluate(() => window.liftView?.snapshot.sceneId ?? null);
              if (!id) {
                await page.evaluate(() => {
                  const c = /** @type {import('../web/physics.mjs').FlightModule} */ (
                    window.liftView?.engine
                  );
                  c._fw_tick(400, -10, 0);
                });
                await page.waitForTimeout(30);
                continue;
              }
              const key = id === 'coast' ? `end${mill}` : id;
              for (let n = 0; ; n++) {
                if (!mill || id === 'coast')
                  await snap(page, `${key}-${n}-${view}-${lang}`, '#story');
                const next = page.locator('#story-options .first');
                const label = await page.locator('#story-options button').allTextContents();
                if (!label.includes(lang === 'ja' ? '次へ' : 'Next')) break;
                await next.click();
              }
              if (id === 'coast') done = true;
              else
                await page
                  .locator('#story-options button')
                  .nth(id === 'mill' ? mill : 0)
                  .click();
            }
          }
          const kept = await page.evaluate(() =>
            JSON.parse(localStorage.getItem('lift-pilot.records.v1') ?? '{}'),
          );
          for (const k of [...SCENES, 'end0', 'end1'])
            if (!kept.open.includes(`scene.${k}`))
              bad.push(`${view}-${lang}: ${k} was not recorded`);
        }
        await page.close();
      }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`[records-shots] ${shots} shots, ${bad.length} problems`);
  for (const b of new Set(bad)) console.log(` x ${b}`);
  process.exit(bad.length ? 1 : 0);
})();
