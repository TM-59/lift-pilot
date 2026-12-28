/* Local verification: native/WASM comparison, real controls and actual screenshots.
 *   node scripts/smoke.cjs                 every group, writes docs/validation.json
 *   node scripts/smoke.cjs lab,ferry-weir  these groups only, writes build/smoke/<group>.json
 *   node scripts/smoke.cjs --merge         docs/validation.json from the parts; fails when one is missing or older than dist
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const root = path.resolve('dist');
/** @type {Record<string, string>} */
const mime = {
  '.html': 'text/html',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const server = http.createServer((req, res) => {
  const file = path.resolve(
    root,
    `.${decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)}`,
  );
  const target = file === root ? path.join(root, 'index.html') : file;
  if (!target.startsWith(root + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  fs.readFile(target, (error, data) => {
    if (error) res.writeHead(404).end();
    else {
      res.setHeader('Content-Type', mime[path.extname(target)] || 'application/octet-stream');
      res.end(data);
    }
  });
});
/** @type {import('playwright').Browser | undefined} */
let browser;
let checks = 0;
/**
 * @param {unknown} value
 * @param {string} message
 */
const check = (value, message) => {
  assert.ok(value, message);
  checks++;
};
/** @param {import('playwright').Page} page */
const snapshot = async (page) => {
  const view = await page.evaluate(() => window.liftView?.snapshot);
  if (!view) throw new Error('the page has no liftView yet');
  return view;
};
/**
 * @param {import('playwright').Page} page
 * @param {string} name
 */
async function capture(page, name) {
  await page.screenshot({
    path: `docs/images/${name}.jpg`,
    type: 'jpeg',
    quality: 88,
    fullPage: true,
  });
}
/**
 * @param {import('playwright').Page} page
 * @param {string} url
 */
async function ready(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.liftView?.snapshot?.artReady);
  await page.clock.install();
}

async function compareWasm() {
  const createFlight = (await import(pathToFileURL(path.resolve('dist/physics.mjs')).href)).default;
  const engine = await createFlight({ wasmBinary: fs.readFileSync('dist/physics.wasm') });
  const rows = fs
    .readFileSync('build/native-trace.csv', 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(',').map(Number));
  let row = 0,
    maxError = 0;
  for (let mode = 0; mode < 3; mode++) {
    engine._lp_reset(mode);
    for (let step = 0; step <= 6000; step++) {
      if (step % 20 === 0) {
        const native = rows[row++];
        assert.equal(native[0], mode);
        assert.equal(native[1], step);
        for (let field = 0; field < native.length - 2; field++) {
          const error = Math.abs(engine._lp_value(field) - native[field + 2]);
          maxError = Math.max(error, maxError);
          assert.ok(
            Number.isFinite(error) && error < 1e-8,
            `WASM/native mode=${mode} step=${step} field=${field}: ${error}`,
          );
        }
      }
      if (mode === 0 && step === 100) engine._lp_controls(7, 0.2);
      if (mode === 0 && step === 400) engine._lp_controls(3, 0);
      if (mode === 0 && step === 800) engine._lp_controls(4, 0);
      engine._lp_step(1);
    }
  }
  check(row === rows.length, 'all native trajectory samples checked');
  // Pitch laboratory: the WebAssembly eigenvalues against the native values written by make theory-figs.
  const values = Object.fromEntries(
    [
      ...fs
        .readFileSync('docs/theory/figures/values.md', 'utf8')
        .matchAll(/^\| `([^`]+)` \| [^|]+ \| ([^ |]+) \|/gm),
    ].map((m) => [m[1], Number(m[2])]),
  );
  engine._pl_reset(0.15);
  const pitch = {
    spRe: engine._pl_value(17),
    spIm: engine._pl_value(21),
    phRe: engine._pl_value(19),
    phIm: engine._pl_value(23),
    trimAfterStep: 0,
  };
  /** @type {['spRe' | 'spIm' | 'phRe' | 'phIm', string][]} */
  const pairs = [
    ['spRe', 'sp-eig-re'],
    ['spIm', 'sp-eig-im'],
    ['phRe', 'ph-eig-re'],
    ['phIm', 'ph-eig-im'],
  ];
  for (const [key, id] of pairs)
    check(
      Math.abs(pitch[key] / values[id] - 1) < 1e-5,
      `WASM ${key} ${pitch[key]} vs native ${id} ${values[id]}`,
    );
  engine._pl_elevator(-1);
  pitch.trimAfterStep = engine._pl_value(7);
  check(
    Math.abs(pitch.trimAfterStep - values['step-alpha']) < 1e-4,
    `WASM steady alpha ${pitch.trimAfterStep} vs native ${values['step-alpha']}`,
  );
  return { rows: row, fields: rows[0].length - 2, maxError, tolerance: 1e-8, pitch };
}

/**
 * The groups of the smoke. Each runs on its own page, so they can be run apart; together they are the whole smoke.
 * @type {Record<string, (at: { browser: import('playwright').Browser, context: import('playwright').BrowserContext, origin: string, track: (page: import('playwright').Page) => void }) => Promise<Record<string, unknown>>>}
 */
const GROUPS = {
  lab: async ({ browser, context, origin, track }) => ({
    equivalence: await compareWasm(),
    ...(await labCheck(browser, context, origin, track)),
  }),
  'ferry-orchard': async ({ context, origin, track }) =>
    flyFerry(context, origin, track, { weir: 0, mill: 0, shots: true }),
  'ferry-weir': async ({ context, origin, track }) =>
    flyFerry(context, origin, track, { weir: 1, mill: 1, shots: false }),
  phone: async ({ browser, origin, track }) => ferryPhone(browser, origin, track),
  guide: async ({ browser, origin, track }) => guideCheck(browser, origin, track),
  pitchLab: async ({ browser, origin, track }) => pitchLabCheck(browser, origin, track),
  language: async ({ browser, origin, track }) => langCheck(browser, origin, track),
  practice: async ({ browser, origin, track }) => practiceCheck(browser, origin, track),
};
const PARTS = 'build/smoke';
/** @typedef {{ checks: number, seconds: number, errors: number, externalRequests: number, result: Record<string, unknown> }} Part */
/** @param {Record<string, Part>} parts */
function writeResult(parts) {
  /** @param {(part: Part) => number} value */
  const sum = (value) => Object.values(parts).reduce((total, part) => total + value(part), 0);
  const result = {
    checks: sum((part) => part.checks),
    seconds: sum((part) => part.seconds),
    errors: sum((part) => part.errors),
    externalRequests: sum((part) => part.externalRequests),
    ...parts.lab.result,
    ferry: [parts['ferry-orchard'].result, parts['ferry-weir'].result],
    phone: parts.phone.result,
    guide: parts.guide.result,
    pitchLab: parts.pitchLab.result,
    language: parts.language.result,
    practice: parts.practice.result,
    screenshots: fs
      .readdirSync('docs/images')
      .filter((file) => file.endsWith('.jpg'))
      .sort(),
  };
  fs.writeFileSync('docs/validation.json', `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
}
function merge() {
  const built = fs.statSync('dist/index.html').mtimeMs;
  /** @type {Record<string, Part>} */
  const parts = {};
  for (const name of Object.keys(GROUPS)) {
    const file = `${PARTS}/${name}.json`;
    assert.ok(fs.existsSync(file), `${name} has not passed yet`);
    assert.ok(fs.statSync(file).mtimeMs > built, `${name} is older than dist`);
    parts[name] = JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  writeResult(parts);
}
/** @param {string[]} names */
async function run(names) {
  for (const name of names) assert.ok(name in GROUPS, `no such group: ${name}`);
  fs.mkdirSync('docs/images', { recursive: true });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(undefined));
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('the server has no port');
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  /** @type {string[]} */
  const errors = [],
    /** @type {string[]} */
    external = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
  });
  /** @param {import('playwright').Page} page */
  const track = (page) => {
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', (req) => {
      if (!req.url().startsWith(origin) && !req.url().startsWith('data:')) external.push(req.url());
    });
  };
  fs.mkdirSync(PARTS, { recursive: true });
  /** @type {Record<string, Part>} */
  const parts = {};
  for (const name of names) {
    const started = performance.now(),
      earlier = checks;
    fs.rmSync(`${PARTS}/${name}.json`, { force: true });
    const result = await GROUPS[name]({ browser, context, origin, track });
    check(errors.length === 0, `${name}: console/page errors ${errors.join(';')}`);
    check(external.length === 0, `${name}: no external requests`);
    parts[name] = {
      checks: checks - earlier,
      seconds: (performance.now() - started) / 1000,
      errors: errors.length,
      externalRequests: external.length,
      result,
    };
    fs.writeFileSync(`${PARTS}/${name}.json`, `${JSON.stringify(parts[name], null, 2)}\n`);
    console.log(`${name}: ${parts[name].checks} checks, ${parts[name].seconds.toFixed(0)} s`);
  }
  if (names.length === Object.keys(GROUPS).length) writeResult(parts);
}
// The laboratory page: keyboard and buttons, the demonstrations, a phone, and what is left when art or WASM fails.
/**
 * @param {import('playwright').Browser} browser
 * @param {import('playwright').BrowserContext} context
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function labCheck(browser, context, origin, track) {
  const before = await context.newPage();
  const terminal = execFileSync('./lift-pilot', ['--snapshot'], { encoding: 'utf8' });
  await before.setContent(
    '<html lang="en"><body style="margin:0;background:#0c1220;color:#dce8e9;padding:40px"><p style="font:16px monospace">Original terminal output / ./lift-pilot --snapshot</p><pre style="font:16px/1.45 monospace"></pre></body></html>',
  );
  await before.locator('pre').evaluate((el, text) => (el.textContent = text), terminal);
  await capture(before, 'before-terminal');
  await before.close();
  const page = await context.newPage();
  track(page);
  await ready(page, `${origin}/`);
  check((await snapshot(page)).paused, 'starts paused');
  await capture(page, 'observatory');
  const initial = await snapshot(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.keyboard.press('w');
  await page.keyboard.press('r');
  await page.clock.runFor(1500);
  const manual = await snapshot(page);
  check(
    Math.abs(manual.command - 5) < 1e-10 && Math.abs(manual.throttle - 0.05) < 1e-10,
    'keyboard reaches C controls',
  );
  check(manual.time > 1 && manual.h !== initial.h, 'manual flight advances');
  await page.keyboard.press('p');
  const paused = await snapshot(page);
  await page.clock.runFor(500);
  check((await snapshot(page)).time === paused.time, 'pause freezes C state');
  await capture(page, 'manual-flight');
  await page.getByRole('button', { name: 'Trimmed landing', exact: true }).click();
  await page.clock.runFor(2000);
  // The demonstration (#70): the controls say they are locked and the guide says it flies itself.
  check(
    (await page.locator('.demo-lock').isVisible()) &&
      (await page.locator('#pitch').isDisabled()) &&
      /flies itself/.test((await snapshot(page)).guide.next),
    'the demonstration shows its lock',
  );
  await page.clock.runFor(92000);
  const landing = await snapshot(page);
  check(landing.status === 1 && landing.onRunway === 1, 'UI demo lands gently on runway');
  check(landing.sink < 2 && Math.abs(landing.gamma) < 0.15, 'landing matches C thresholds');
  check(landing.paused, 'touchdown stops simulation');
  check(
    (await page.locator('#status').textContent()) === 'Demonstration landed · on runway' &&
      /not your landing/.test(landing.guide.next) &&
      !(await page.locator('.demo-lock').isVisible()),
    'the demonstration landing is not counted as the player’s',
  );
  await capture(page, 'landing');
  await page.getByRole('button', { name: 'Speed ↔ height', exact: true }).click();
  await page.clock.runFor(30000);
  const phugoid = await snapshot(page);
  check(phugoid.mode === 2 && phugoid.samples > 100, 'phugoid has measured history');
  check(await page.locator('#pitch').isDisabled(), 'demo locks manual controls');
  await page.getByRole('button', { name: 'Pause flight' }).click();
  await capture(page, 'phugoid');
  await page.getByRole('button', { name: 'Resume flight' }).click();
  await page.clock.runFor(91000);
  check(
    (await snapshot(page)).paused && (await snapshot(page)).time >= 120,
    'phugoid stops at observation limit',
  );
  check(
    await page.getByText('Observation complete · 120 s').isVisible(),
    'completed observation is clearly labelled',
  );
  await page.getByRole('button', { name: 'Reset flight', exact: true }).click();
  check(
    (await snapshot(page)).mode === 0 && (await snapshot(page)).time === 0,
    'reset clears mode and time',
  );
  await page.locator('#pitch').fill('20');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.clock.runFor(1300);
  check(
    (await snapshot(page)).stall === 1 && (await page.locator('#stall').isVisible()),
    'real C stall is visible',
  );
  await page.keyboard.press('p');
  await capture(page, 'stall');
  check(
    await page.locator('body').evaluate((el) => el.scrollWidth <= innerWidth),
    'desktop has no horizontal overflow',
  );
  await page.getByRole('button', { name: 'Reset flight', exact: true }).click();
  await page.locator('#pitch').fill('-10');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.clock.runFor(30000);
  const crash = await snapshot(page);
  check(crash.status === 2 && crash.paused, 'hard landing is distinguished from a gentle landing');
  await page.getByRole('link', { name: 'How it flies' }).click();
  check(
    page.url().endsWith('#field-notes') &&
      (await page
        .locator('#field-notes')
        .evaluate((el) => el.getBoundingClientRect().top < innerHeight)),
    'field notes link reaches explanation',
  );
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const mobile = await mobileContext.newPage();
  track(mobile);
  await ready(mobile, `${origin}/`);
  await mobile.getByRole('button', { name: 'Increase angle of attack' }).tap();
  check((await snapshot(mobile)).command === 5, 'touch control reaches C');
  await mobile.getByRole('button', { name: 'Start flying' }).tap();
  await mobile.clock.runFor(600);
  check((await snapshot(mobile)).time > 0.4, 'touch starts real simulation');
  await mobile.getByRole('button', { name: 'Pause flight' }).tap();
  check(
    await mobile.locator('body').evaluate((el) => el.scrollWidth <= innerWidth),
    '390px has no overflow',
  );
  for (const el of await mobile.locator('button').all()) {
    const rect = await el.boundingBox();
    if (!rect) continue;
    check(rect.width >= 44 && rect.height >= 44, 'buttons have 44px touch target');
  }
  await mobile.evaluate(() => scrollTo(0, 0));
  await capture(mobile, 'mobile');
  await mobileContext.close();
  // Degraded art must not block the physics or produce a synthetic replacement drawing.
  const fallback = await context.newPage();
  track(fallback);
  await fallback.route('**/art/**', (route) => route.fulfill({ status: 200, body: '' }));
  await fallback.goto(`${origin}/`);
  await fallback.waitForFunction(() => window.liftView?.snapshot);
  await fallback.clock.install();
  await fallback.getByRole('button', { name: 'Start flying' }).click();
  await fallback.clock.runFor(300);
  check(
    (await snapshot(fallback)).time > 0 && !(await snapshot(fallback)).artReady,
    'art failure leaves controls usable',
  );
  await fallback.close();
  // Engine failure is a visible, noninteractive error state, not fake telemetry.
  const broken = await context.newPage();
  await broken.route('**/physics.wasm', (route) => route.fulfill({ status: 200, body: '' }));
  await broken.goto(`${origin}/`);
  await broken.getByText('Flight model unavailable — reload to retry').waitFor();
  check(
    (await broken.locator('#toggle').isDisabled()) && (await broken.locator('#pitch').isDisabled()),
    'WASM failure disables controls',
  );
  await broken.getByText('Pitch model unavailable — reload the page to retry').waitFor();
  check(
    (await broken.locator('#pl-step').isDisabled()) &&
      (await broken.locator('#pl-margin').isDisabled()),
    'WASM failure disables the pitch laboratory',
  );
  await broken.close();
  return {
    landing: {
      time: landing.time,
      x: landing.x,
      sink: landing.sink,
      status: landing.status,
      onRunway: landing.onRunway,
    },
    manual: { time: manual.time, command: manual.command, throttle: manual.throttle },
    phugoid: { time: phugoid.time, samples: phugoid.samples },
  };
}
// The last ferry, flown through the page with real clicks and the real sliders: a simple pilot that reads the
// glide gauges on screen (motor on when the glide needed is steeper than the glide being made, if there is a motor).
const ORDER = ['hangar', 'weir', 'orchard', 'buyer', 'mill', 'doors', 'coast'];
const HEAVY = ['buyer', 'mill', 'doors'];
/**
 * Reads a scene to its last line, one voice at a time (#116), until the answers are on screen.
 * @param {import('playwright').Page} page
 */
async function readScene(page) {
  const lines = [];
  while ((await page.locator('#story-options .first').textContent()) === 'Next') {
    check(
      (await page.locator('#story-text p:not(.note):not(.choice-hint)').count()) === 1,
      'one voice at a time',
    );
    lines.push(await page.locator('#story-text').textContent());
    await page.locator('#story-options .first').click();
  }
  return lines.join(' ');
}
/**
 * @param {import('playwright').BrowserContext} context
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 * @param {{ weir: number, mill: number, shots: boolean }} path
 */
async function flyFerry(context, origin, track, path) {
  const page = await context.newPage();
  track(page);
  await ready(page, `${origin}/`);
  check((await snapshot(page)).welcome, 'welcome card on first load');
  await page.getByRole('button', { name: 'Fly the last ferry', exact: false }).first().click();
  let snap = await snapshot(page);
  check(
    snap.ferry &&
      snap.sceneId === 'hangar' &&
      (snap.sceneText ?? '').includes("They're not in the sale."),
    'the ferry opens in the hangar',
  );
  if (path.shots) await capture(page, 'ferry-hangar');
  /** @type {string[]} */
  const seen = [],
    /** @type {string[]} */
    quietAfter = [];
  let shot = false,
    gaugeSeen = false,
    frames = 0;
  /** @type {Set<string>} the landing moments already photographed (#66) */
  const cheerShots = new Set();
  let told = '';
  if (path.shots) fs.mkdirSync('build/cheer-shots', { recursive: true });
  while (frames++ < 6000) {
    snap = await snapshot(page);
    if (snap.firstShown) {
      // What is new on this hop (#71): read, then "Got it" (the flight is not held meanwhile).
      if (path.shots && !cheerShots.has(`first-${snap.hop}`)) {
        cheerShots.add(`first-${snap.hop}`);
        await page
          .locator('.scene')
          .screenshot({ path: `build/cheer-shots/first-${snap.hop + 1}.jpg`, type: 'jpeg' });
      }
      await page.locator('#first-ok').click();
    }
    const moment = snap.cheerLog[snap.cheerLog.length - 1];
    if (path.shots && snap.cheerShown && moment && !cheerShots.has(moment.kind)) {
      cheerShots.add(moment.kind);
      await page
        .locator('.scene')
        .screenshot({ path: `build/cheer-shots/${moment.kind}-${moment.hop}.jpg`, type: 'jpeg' });
    }
    if (snap.sceneId) {
      const id = snap.sceneId;
      if (!seen.length || seen[seen.length - 1] !== id) seen.push(id);
      if (HEAVY.includes(id)) {
        check(
          !snap.bannerShown &&
            (await page.locator('#story').evaluate((el) => el.classList.contains('heavy'))),
          `${id} is shown dark with no banner`,
        );
        if (path.shots && id === 'mill') await capture(page, 'ferry-mill');
      }
      told = await readScene(page);
      if (id === 'coast') {
        // The yard (#68): every hop and the totals, written plainly.
        check(
          (await page.locator('#story-result li').count()) === 5 &&
            /arrives (with|without) her motor/.test(
              (await page.locator('#story-result').textContent()) ?? '',
            ) &&
            (await page.locator('#story-result').evaluate((el) => el.classList.contains('quiet'))),
          'the yard lists the five hops and the motor, quietly',
        );
        break;
      }
      const option = id === 'weir' ? path.weir : id === 'mill' ? path.mill : 0;
      await page.locator('#story-options button').nth(option).click();
      if (HEAVY.includes(id)) {
        await page.clock.runFor(100);
        const after = await snapshot(page);
        quietAfter.push(id);
        check(after.banner !== 1 && !after.bannerShown, `no strip-made banner after ${id}`);
      }
      continue;
    }
    const low = snap.lowOn && snap.motor && snap.charge > 0;
    const pitch = low ? '6.5' : '4.5',
      throttle = low ? '100' : '0';
    if (String(snap.inputCommand) !== pitch) await page.locator('#pitch').fill(pitch);
    if (
      snap.motor &&
      String(Math.round(snap.inputThrottle * 100)) !== throttle &&
      (await page.locator('#throttle').isEnabled())
    )
      await page.locator('#throttle').fill(throttle);
    if (!gaugeSeen && snap.hop === 0 && snap.x > 600) {
      // The approach gauge (#67): in the corner, the same distance as the instruments below.
      gaugeSeen = true;
      check(
        (await page.locator('#gauge').isVisible()) &&
          (await page.locator('#g-dist').textContent()) ===
            (await page.locator('#f-strip').textContent()),
        'the approach gauge shows the C distance to the strip',
      );
    }
    if (path.shots && !shot && snap.hop === 1 && snap.x > 1200) {
      shot = true;
      await capture(page, 'ferry-flight');
    }
    await page.clock.runFor(1000);
  }
  snap = await snapshot(page);
  check(snap.sceneId === 'coast', 'the ferry reaches the coast');
  check(JSON.stringify(seen) === JSON.stringify(ORDER), `scenes in order: ${seen.join(',')}`);
  check(
    snap.heavyLog.map((h) => h.id).join() === HEAVY.join() &&
      snap.heavyLog.every((h) => !h.bannerShown && h.banner !== 1),
    'heavy scenes logged quiet',
  );
  // The landing moments (#66): a strip made fills the view only where C raised its banner, never into a heavy
  // scene or the ending; every outlanding is marked; the heavy scenes open with a quiet mark.
  const made = snap.cheerLog.filter((c) => c.kind === 'made');
  check(
    made.length === snap.loud &&
      made.every((c) => c.scene && !HEAVY.includes(c.scene) && c.scene !== 'coast'),
    `strip made shown ${made.length} times, C banners ${snap.loud}, none into a heavy scene`,
  );
  check(
    snap.cheerLog.filter((c) => c.kind === 'out' || c.kind === 'trailer').length ===
      snap.outlandings,
    'every outlanding has its moment',
  );
  check(
    snap.hopLog.length === 5 &&
      snap.hopLog.reduce((a, r) => a + r.outs, 0) === snap.outlandings &&
      snap.hopLog.every((r, i) => r.hop === i + 1),
    'five hop results that add up to the C outlandings',
  );
  check(
    // buyer follows the orchard scene (src/ferry.c ferry_answer); mill and doors open on landing.
    ['mill', 'doors'].every((id) =>
      snap.cheerLog.some((c) => c.scene === id && (c.kind === 'landed' || c.kind === 'trailer')),
    ),
    'heavy scenes open with a quiet landing mark',
  );
  // The first appearances (#71): the approach and the battery on the first hop, each condition once, one choice hint.
  check(
    snap.firstLog[0] === 'approach' &&
      snap.firstLog[1] === 'battery' &&
      new Set(snap.firstLog).size === snap.firstLog.length &&
      snap.firstLog.includes('choice'),
    `first appearances explained once: ${snap.firstLog.join(',')}`,
  );
  const ending = path.mill === 0 ? 'reading glasses' : 'logbook under your arm';
  check(told.includes(ending), `ending for mill=${path.mill}`);
  check(snap.pulled === path.mill && snap.route === path.weir, 'choices reached C');
  if (path.shots) await capture(page, 'ferry-ending');
  const result = {
    path: { weir: path.weir, mill: path.mill },
    scenes: seen.length,
    time: +snap.time.toFixed(1),
    outlandings: snap.outlandings,
    trailered: snap.trailered,
    low: +snap.low.toFixed(1),
    moments: snap.cheerLog.map((c) => `${c.kind}:${c.hop}`).join(' '),
    firsts: snap.firstLog.join(' '),
  };
  await page.getByRole('button', { name: 'Start again' }).click();
  check((await snapshot(page)).sceneId === 'hangar', 'start again returns to the hangar');
  await page.close();
  return result;
}
// Phone-sized, touch only: the welcome card, the first scene and its answer are readable and tappable.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function ferryPhone(browser, origin, track) {
  /** @type {Record<string, object>} */
  const out = {};
  /** @type {[string, { width: number, height: number }][]} */
  const views = [
    ['portrait', { width: 375, height: 812 }],
    ['landscape', { width: 812, height: 375 }],
  ];
  for (const [name, viewport] of views) {
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    track(page);
    await ready(page, `${origin}/`);
    await page.locator('#welcome-start').tap();
    const sizes = await page.evaluate(() => {
      const fonts = [
        ...document.querySelectorAll('#story-text p,#story-options button,#story h3'),
      ].map((el) => parseFloat(getComputedStyle(el).fontSize));
      const targets = [...document.querySelectorAll('#story-options button')].map((el) => {
        const r = el.getBoundingClientRect();
        return Math.min(r.width, r.height);
      });
      const view = document.getElementById('scene');
      if (!view) throw new Error('missing #scene');
      const c = view.getBoundingClientRect();
      return {
        font: Math.min(...fonts),
        target: Math.min(...targets),
        area: +(
          (Math.min(c.width, innerWidth) * Math.min(c.height, innerHeight)) /
          (innerWidth * innerHeight)
        ).toFixed(3),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(
      sizes.font >= 14 && sizes.target >= 44 && !sizes.overflow && sizes.area >= 0.5,
      `${name}: scene text ${sizes.font}px, answers ${sizes.target}px, view ${sizes.area}`,
    );
    await page.locator('#story-options .quiet-button').tap();
    await page.locator('#story-options button').first().tap();
    await page.clock.runFor(2000);
    const snap = await snapshot(page);
    check(
      snap.hop === 0 &&
        !snap.sceneId &&
        snap.time > 1 &&
        (await page.evaluate(() => window.__tmGate?.goal())),
      `${name}: the skip and one tap take off`,
    );
    if (name === 'portrait') await capture(page, 'mobile-ferry');
    out[name] = sizes;
    await ctx.close();
  }
  return out;
}
// The goal and the next step (bug #10): always on screen above the view, 14 CSS px or larger, the same words as
// __tmGate.objective()/hint(), and never over the view, the instruments, the quick controls or the alerts.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function guideCheck(browser, origin, track) {
  /** @type {Record<string, object>} */
  const out = {};
  /** @param {import('playwright').Page} page */
  const measure = (page) =>
    page.evaluate(() => {
      /** @param {Element} el */
      const R = (el) => el.getBoundingClientRect(),
        g = document.getElementById('guide'),
        gate = window.__tmGate,
        view = window.liftView;
      if (!g || !gate || !view) throw new Error('missing #guide, __tmGate or liftView');
      const rg = R(g);
      /**
       * @param {DOMRect} a
       * @param {DOMRect} b
       */
      const hit = (a, b) =>
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top < b.bottom - 0.5 &&
        b.top < a.bottom - 0.5;
      const others = [
        'scene',
        'lab-telemetry',
        'ferry-telemetry',
        '.quick',
        '.alerts',
        '.control-panel',
      ]
        .map((sel) => (sel[0] === '.' ? document.querySelector(sel) : document.getElementById(sel)))
        .filter((el) => el !== null && el.getClientRects().length > 0);
      const quick = [...document.querySelectorAll('.quick button')]
        .filter((el) => el.getClientRects().length)
        .map(R);
      return {
        goal: document.getElementById('goal-line')?.textContent ?? '',
        next: document.getElementById('next-step')?.textContent ?? '',
        hook:
          gate.objective() === document.getElementById('goal-line')?.textContent &&
          gate.hint() === document.getElementById('next-step')?.textContent,
        font: Math.min(
          ...[...g.querySelectorAll('span')].map((el) => parseFloat(getComputedStyle(el).fontSize)),
        ),
        overlaps: others.filter((el) => el !== null && hit(rg, R(el))).length,
        inView: rg.top >= 0 && rg.bottom <= innerHeight,
        quick: quick.length,
        quickInView: quick.every((r) => r.bottom <= innerHeight && r.width >= 44 && r.height >= 44),
        target: view.snapshot.guide.target,
        next2: gate.nextTarget(),
      };
    });
  /**
   * @param {import('playwright').Page} page
   * @param {number} value
   */
  const pitch = (page, value) =>
    page.evaluate((v) => {
      const el = document.getElementById('pitch');
      if (!(el instanceof HTMLInputElement)) throw new Error('missing #pitch');
      el.value = String(v);
      el.dispatchEvent(new Event('input'));
    }, value);
  /** @type {[string, { width: number, height: number }][]} */
  const guideViews = [
    ['portrait', { width: 375, height: 812 }],
    ['landscape', { width: 812, height: 375 }],
    ['small-landscape', { width: 667, height: 375 }],
    ['desktop', { width: 1440, height: 1000 }],
  ];
  for (const [name, viewport] of guideViews) {
    const phone = name !== 'desktop';
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: phone,
      hasTouch: phone,
    });
    const page = await ctx.newPage();
    track(page);
    await ready(page, `${origin}/`);
    /** @type {Record<string, Awaited<ReturnType<typeof measure>>>} */
    const states = { welcome: await measure(page) };
    await page.locator('#welcome-start').click();
    states.scene = await measure(page);
    await readScene(page);
    await page.locator('#story-options button').first().click();
    await page.clock.runFor(2000);
    states.glide = await measure(page);
    for (let i = 0; i < 40 && !(await snapshot(page)).lowOn; i++) {
      await pitch(page, 12);
      await page.clock.runFor(1000);
    }
    states.low = await measure(page);
    await pitch(page, 20);
    await page.clock.runFor(1500);
    states.stall = await measure(page);
    if (name === 'portrait') {
      await capture(page, 'mobile-guide');
      // Scrolled down to the instruments, the goal and the next step stay pinned at the top of the screen.
      const pinned = await page.evaluate(() => {
        scrollTo(0, 420);
        const guide = document.getElementById('guide');
        if (!guide) throw new Error('missing #guide');
        const r = guide.getBoundingClientRect();
        const top = r.top;
        scrollTo(0, 0);
        return top >= 0 && r.bottom <= innerHeight;
      });
      check(pinned, 'portrait: the guide stays on screen when the page is scrolled');
    }
    for (const [state, m] of Object.entries(states)) {
      check(
        m.hook && m.goal && m.next,
        `${name} ${state}: goal and next step shown and equal to the hook`,
      );
      check(
        m.font >= 14 && m.inView && m.overlaps === 0,
        `${name} ${state}: guide ${m.font}px, in view ${m.inView}, overlaps ${m.overlaps}`,
      );
      if (name === 'portrait')
        check(m.quick === 4 && m.quickInView, `${name} ${state}: quick controls on screen`);
    }
    check(
      states.welcome.target === 'welcome' && states.scene.target === 'answer',
      'first steps point at the welcome button and the answer',
    );
    check(
      states.low.target === 'motor-full' && /Motor 100%/.test(states.low.next),
      `${name}: LOW asks for the motor (${states.low.next})`,
    );
    check(
      states.stall.target === 'down' && /nose down/.test(states.stall.next) && states.stall.next2,
      `${name}: a stall asks for nose down`,
    );
    out[name] = Object.fromEntries(Object.entries(states).map(([k, m]) => [k, m.next]));
    await ctx.close();
  }
  // Every branch of the next step in the laboratory: start, flying, a hard landing.
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  track(page);
  await ready(page, `${origin}/`);
  await page.getByRole('button', { name: 'Open the flight laboratory instead' }).tap();
  const start = await measure(page);
  check(/Start flying/.test(start.next) && start.target === 'toggle', 'lab: start flying first');
  await pitch(page, -10);
  await page.locator('#toggle').tap();
  await page.clock.runFor(30000);
  const hard = await measure(page);
  check(/Hard landing/.test(hard.next) && hard.hook, 'lab: a hard landing says what to change');
  out.lab = { start: start.next, hard: hard.next };
  await ctx.close();
  return out;
}
const wanted = process.argv[2];
(wanted === '--merge'
  ? Promise.resolve().then(merge)
  : run(wanted ? wanted.split(',') : Object.keys(GROUPS))
)
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    server.close();
  });

// The first manual flight (#69): the guide asks for each control once and moves on when C shows it used;
// the angle of attack is seen following the command. Photographs go to build/coach-shots (ignored by git).
/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function practiceCheck(browser, origin, track) {
  fs.mkdirSync('build/coach-shots', { recursive: true });
  /** @type {Record<string, object>} */
  const out = {};
  /** @type {[string, string, { width: number, height: number }][]} */
  const views = [
    ['pc', 'en', { width: 1280, height: 720 }],
    ['portrait', 'ja', { width: 390, height: 844 }],
  ];
  for (const [name, lang, viewport] of views) {
    const phone = name === 'portrait';
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: phone,
      hasTouch: phone,
    });
    const page = await ctx.newPage();
    track(page);
    await ready(page, `${origin}/?lang=${lang}`);
    await page.locator('#welcome-lab').click();
    await page.locator('#toggle').click();
    /** @type {string[]} */
    const asked = [];
    for (const [i, want] of ['up', 'down', 'motor-full', 'motor-off'].entries()) {
      const before = await snapshot(page);
      check(
        before.practice === i && before.guide.target === want && before.guide.tone === 'coach',
        `${name}: step ${i + 1} asks for ${want}`,
      );
      asked.push(before.guide.target ?? '');
      await page.screenshot({
        path: `build/coach-shots/${name}-${lang}-${i + 1}.jpg`,
        type: 'jpeg',
        quality: 85,
      });
      const target = page.locator('.next-target');
      const range = await target.evaluate((el) => el instanceof HTMLInputElement);
      if (range) await target.fill(want === 'motor-full' ? '100' : '0');
      else await target.click();
      const after = await snapshot(page);
      if (want === 'up') {
        // First-order lag: just after the step the angle of attack is still below the command, then follows it.
        const lag = after.command - after.alpha * (180 / Math.PI);
        await page.clock.runFor(3000);
        const later = await snapshot(page);
        check(
          lag > 0.3 && Math.abs(later.command - later.alpha * (180 / Math.PI)) < lag,
          `${name}: α follows the command (${lag.toFixed(2)}° behind at first)`,
        );
      }
      check(after.practice === i + 1, `${name}: ${want} used moves the practice on`);
    }
    const done = await snapshot(page);
    check(done.practice === 4 && done.guide.tone === 'coach', `${name}: practice done`);
    // Read once in this page (#73): a new approach has no practice; the how-to dialog starts it again; it can be skipped.
    await page.locator('#reset').click();
    await page.locator('#toggle').click();
    await page.clock.runFor(5000);
    const again = await snapshot(page);
    check(again.practice === 4 && again.guide.tone !== 'coach', `${name}: practice not repeated`);
    // The How to play page stops the flight; its last button opens the controls and practice.
    await page.locator('#help-guide').click();
    check(
      (await page.locator('#tmhelp').isVisible()) &&
        (await page.locator('#tmhelp svg').count()) === 5,
      `${name}: How to play opens with a picture per step`,
    );
    const held = (await snapshot(page)).time;
    await page.clock.runFor(1000);
    check((await snapshot(page)).time === held, `${name}: the flight waits behind the page`);
    await page.locator('#tmhelp .row button').click();
    check(
      (await page.locator('#howto').isVisible()) && (await page.locator('#howto li').count()) === 6,
      `${name}: the controls and practice page opens`,
    );
    await page.locator('#howto-practice').click();
    const redo = await snapshot(page);
    check(
      !(await page.locator('#howto').isVisible()) &&
        redo.practice === 0 &&
        redo.guide.target === 'up' &&
        (await page.locator('#coach-skip').isVisible()),
      `${name}: practise again restarts the steps`,
    );
    await page.locator('#coach-skip').click();
    const skipped = await snapshot(page);
    check(
      skipped.practice === 5 &&
        skipped.guide.tone !== 'coach' &&
        !(await page.locator('#coach-skip').isVisible()) &&
        // Only the Records may stay on the device (docs/records.md).
        (await page.evaluate(
          () =>
            sessionStorage.length === 0 &&
            Object.keys(localStorage).every((key) => key === 'lift-pilot.records.v1'),
        )),
      `${name}: the practice can be skipped and only the Records are stored`,
    );
    // The finished practice opened its card, but a new page starts the practice from the beginning again.
    await ready(page, page.url());
    const fresh = (await snapshot(page)).practice;
    check(fresh === -1, `${name}: a new page forgets the practice (${fresh})`);
    out[name] = { lang, asked: asked.join(' ') };
    await ctx.close();
  }
  return out;
}
// The language switch (#65): ?lang= and the header button change html lang and the switch's own words;
// a reload without ?lang= starts again from the browser language (nothing is stored). The four views are
// written to build/lang-shots (ignored by git) for the before/after comparison of the pull request.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function langCheck(browser, origin, track) {
  fs.mkdirSync('build/lang-shots', { recursive: true });
  // Every key has both languages: an English-only or Japanese-only entry is an untranslated or lost text.
  const { DICT } = await import(pathToFileURL(path.resolve('web/i18n.mjs')).href);
  const en = Object.keys(DICT.en),
    ja = Object.keys(DICT.ja);
  check(
    en.length === ja.length && en.every((key) => key in DICT.ja),
    `the dictionary pairs every key: en only ${en.filter((k) => !(k in DICT.ja))}, ja only ${ja.filter((k) => !(k in DICT.en))}`,
  );
  /** @type {Record<string, object>} */
  const out = {};
  /** @type {[string, { width: number, height: number }][]} */
  const views = [
    ['pc', { width: 1280, height: 720 }],
    ['portrait', { width: 390, height: 844 }],
  ];
  for (const [name, viewport] of views) {
    const phone = name === 'portrait';
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: phone,
      hasTouch: phone,
      locale: 'en-US',
    });
    const page = await ctx.newPage();
    track(page);
    await ready(page, `${origin}/?lang=ja`);
    const ja = await snapshot(page);
    const button = page.locator('#lang');
    check(ja.lang === 'ja', `${name}: ?lang=ja starts in Japanese`);
    check((await page.getAttribute('html', 'lang')) === 'ja', `${name}: html lang=ja`);
    check((await button.textContent()) === 'English', `${name}: the switch names English`);
    const box = await button.boundingBox();
    check(box && box.height >= 44 && box.width >= 44, `${name}: the switch is 44 px or larger`);
    // Every English key now has its Japanese (#74 moved the entry words), so nothing falls back to English.
    check(ja.untranslated === 0, `${name}: no English fallback left (${ja.untranslated})`);
    // The ferry instruments are in the dictionary (#75): Japanese labels now, English after the switch.
    const stripLabel = page.locator('[data-i18n="ftel.strip"]');
    check((await stripLabel.textContent()) === '滑走路まで', `${name}: ferry labels in Japanese`);
    // The pitch laboratory too (#78).
    check(
      (await page.locator('#pl-step').textContent()) === '昇降舵を切る',
      `${name}: pitch laboratory words in Japanese`,
    );
    // The entry and the laboratory are in the dictionary too (#74).
    check(
      (await page.locator('#welcome-lab').textContent()) === '飛行の実験室を開く' &&
        (await page.locator('[data-i18n="tel.airspeed"]').textContent()) === '対気速度',
      `${name}: entry and laboratory words in Japanese`,
    );
    await page.screenshot({ path: `build/lang-shots/${name}-ja.jpg`, type: 'jpeg', quality: 85 });
    await button.click();
    const en = await snapshot(page);
    check(en.lang === 'en', `${name}: the switch returns to English`);
    check((await page.getAttribute('html', 'lang')) === 'en', `${name}: html lang=en`);
    check((await button.textContent()) === '日本語', `${name}: the switch names Japanese`);
    check(
      (await stripLabel.textContent()) === 'TO THE STRIP',
      `${name}: ferry labels back in English`,
    );
    await page.screenshot({ path: `build/lang-shots/${name}-en.jpg`, type: 'jpeg', quality: 85 });
    await button.click();
    await ready(page, `${origin}/`);
    check((await snapshot(page)).lang === 'en', `${name}: the language is not stored`);
    // The scenes are in the dictionary (#76): the first scene in Japanese, and again in English after the switch.
    await ready(page, `${origin}/?lang=ja`);
    await page.locator('#welcome-start').click();
    check(
      (await page.locator('#story-title').textContent()) === '上の原っぱ、日の出前' &&
        (await page.locator('#story-options button').first().textContent()) === '次へ',
      `${name}: the first scene in Japanese`,
    );
    await page.locator('#lang').click();
    check(
      (await page.locator('#story-title').textContent()) === 'Upper Field, before sunrise' &&
        ((await snapshot(page)).sceneText ?? '').includes("They're not in the sale."),
      `${name}: the open scene follows the switch`,
    );
    out[name] = { start: ja.lang, switched: en.lang, untranslated: ja.untranslated };
    await ctx.close();
  }
  return out;
}
// The pitch laboratory (src/pitch_lab.c): real sliders and buttons, the C numbers on screen, readable on phones and PCs.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @param {(page: import('playwright').Page) => void} track
 */
async function pitchLabCheck(browser, origin, track) {
  /** @type {Record<string, object>} */
  const out = {};
  /** @param {import('playwright').Page} page */
  const lab = async (page) => {
    const view = await page.evaluate(() => window.pitchLab?.snapshot);
    if (!view) throw new Error('the page has no pitchLab yet');
    return view;
  };
  /** @type {[string, { width: number, height: number }][]} */
  const labViews = [
    ['desktop', { width: 1440, height: 1000 }],
    ['laptop', { width: 1024, height: 768 }],
    ['portrait', { width: 390, height: 844 }],
    ['landscape', { width: 844, height: 390 }],
  ];
  for (const [name, viewport] of labViews) {
    const phone = name === 'portrait' || name === 'landscape';
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: phone,
      hasTouch: phone,
    });
    const page = await ctx.newPage();
    track(page);
    await ready(page, `${origin}/`);
    await page.waitForFunction(() => window.pitchLab?.snapshot);
    if (!(await page.locator('#welcome').isHidden()))
      await page.getByRole('button', { name: 'Open the flight laboratory instead' }).click();
    await page.locator('#pitch-lab').scrollIntoViewIfNeeded();
    const sizes = await page.evaluate(() => {
      const root = document.getElementById('pitch-lab');
      if (!root) throw new Error('missing #pitch-lab');
      const texts = [...root.querySelectorAll('*')].filter(
        (el) =>
          [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()) &&
          el.getClientRects().length,
      );
      const targets = [...root.querySelectorAll('button,input')]
        .map((el) => el.getBoundingClientRect())
        .map((r) => Math.min(r.width, r.height));
      const canvases = [...root.querySelectorAll('canvas')]
        .map((c) => c.getBoundingClientRect())
        .map((r) => ({ w: r.width, h: r.height }));
      return {
        font: Math.min(...texts.map((el) => parseFloat(getComputedStyle(el).fontSize))),
        target: Math.min(...targets),
        overflow: document.documentElement.scrollWidth > innerWidth,
        canvas: Math.min(...canvases.map((c) => c.w)),
      };
    });
    check(
      sizes.font >= 14 && sizes.target >= 44 && !sizes.overflow && sizes.canvas >= 200,
      `${name}: pitch lab text ${sizes.font}px, targets ${sizes.target}px, overflow ${sizes.overflow}, canvas ${sizes.canvas}px`,
    );
    let snap = await lab(page);
    // The reading guide (#72): nothing ticked yet, the centre of gravity outlined first.
    check(
      snap.coach === 0 &&
        (await page.locator('#pl-margin').evaluate((el) => el.classList.contains('pl-next'))),
      `${name}: the reading guide starts at the centre of gravity`,
    );
    check(
      snap.oscillatory === 1 && Math.abs(snap.spWn - 4.19408) < 1e-4 && !snap.unstable,
      `${name}: default margin shows two oscillations (${snap.spWn})`,
    );
    check(
      (await page.locator('#pl-sp').textContent())?.startsWith(snap.spWn.toFixed(3)),
      `${name}: short-period readout is the C value`,
    );
    /** @param {string} id */
    const press = (id) => (phone ? page.locator(id).tap() : page.locator(id).click());
    await press('#pl-step');
    await page.clock.runFor(12600);
    snap = await lab(page);
    check(
      !snap.running &&
        Math.abs(snap.time - 12) < 1e-6 &&
        Math.abs(snap.alpha - snap.trimAlpha) < 0.3 &&
        snap.samples > 500,
      `${name}: elevator step settles near the moment balance (${snap.alpha} vs ${snap.trimAlpha})`,
    );
    if (name === 'desktop' || name === 'portrait')
      await page
        .locator('#pitch-lab')
        .screenshot({ path: `docs/images/pitch-lab-${name}.jpg`, type: 'jpeg', quality: 88 });
    await page.locator('#pl-margin').fill('-0.05');
    snap = await lab(page);
    check(
      snap.unstable && snap.lambda > 0.3 && /Diverges/.test(snap.verdict ?? ''),
      `${name}: behind the neutral point the verdict is divergence (${snap.lambda})`,
    );
    await press('#pl-kick');
    await page.clock.runFor(12600);
    snap = await lab(page);
    check(
      snap.departed === 1 && !snap.running,
      `${name}: the unstable glider departs (${snap.status})`,
    );
    check(
      snap.coach === 4 && (await page.locator('.pl-next').count()) === 0,
      `${name}: every item of the reading guide ticked (${snap.coach})`,
    );
    if (name === 'desktop')
      await page
        .locator('#pitch-lab')
        .screenshot({ path: 'docs/images/pitch-lab-diverge.jpg', type: 'jpeg', quality: 88 });
    await press('#pl-reset');
    out[name] = { ...sizes, departAt: +snap.time.toFixed(2) };
    await ctx.close();
  }
  return out;
}
