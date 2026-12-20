import { BgmPlayer, cue } from './bgm.mjs';
import { firstLang, lang, missing, onLang, setLang, t } from './i18n.mjs';
import createFlight from './physics.mjs';

/* Only presentation and input live here. Every state value, integration step and story number is C. */
/** @param {string} id */
const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`missing #${id}`);
  return element;
};
/**
 * @template {HTMLElement} T
 * @param {string} id
 * @param {{ new (): T, name: string }} type
 * @returns {T}
 */
const $as = (id, type) => {
  const element = $(id);
  if (!(element instanceof type)) throw new Error(`#${id} is not a ${type.name}`);
  return element;
};
/** @param {string} selector the buttons that match it */
const buttonsOf = (selector) =>
  [...document.querySelectorAll(selector)].filter(
    (element) => element instanceof HTMLButtonElement,
  );
/** @param {HTMLCanvasElement} canvas */
const context2d = (canvas) => {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2D canvas context');
  return context;
};
const names = [
  'x',
  'h',
  'v',
  'gamma',
  'alpha',
  'time',
  'command',
  'throttle',
  'lift',
  'drag',
  'ld',
  'sink',
  'energy',
  'status',
  'runway',
  'onRunway',
  'mode',
  'stall',
];
// The last ferry (src/ferry.c): same order as enum FerryValue.
const ferryNames = [
  'x',
  'h',
  'v',
  'gamma',
  'alpha',
  'time',
  'command',
  'throttle',
  'lift',
  'drag',
  'ld',
  'sink',
  'stall',
  'hop',
  'scene',
  'banner',
  'strip',
  'length',
  'startH',
  'airLift',
  'wind',
  'charge',
  'motor',
  'low',
  'lowOn',
  'need',
  'outlandings',
  'route',
  'pulled',
  'ending',
  'loud',
  'heavy',
  'groundSpeed',
  'making',
  'hopTime',
  'trailered',
  'outHop',
];
const sceneBox = $('scene').parentElement ?? document.body;
const scene = $as('scene', HTMLCanvasElement),
  plot = $as('plot', HTMLCanvasElement);
const sky = new Image(),
  glider = new Image();
sky.src = 'art/airfield.jpg';
glider.src = 'art/glider-sprite.png';
/** @type {import('./physics.mjs').FlightModule | null} */
let engine = null;
/** @type {Record<string, number> | null} */
let state = null;
let paused = true,
  last = 0,
  accumulator = 0,
  /** @type {Record<string, number>[]} */
  samples = [],
  sampleTime = -1;
let ferry = false,
  shownScene = -2,
  command = 4,
  throttle = 0;
/** @type {HeavyEntry[]} */
const heavyLog = [];
const radToDeg = 180 / Math.PI;
const modeNames = ['MANUAL APPROACH', 'TRIMMED LANDING', 'SPEED ↔ HEIGHT'];
const notes = [
  'An unpowered approach from 100 m. Land with sink below 2 m/s and a shallow path angle.',
  'Fixed 4° angle of attack, throttle off. The runway is placed from a dry run of the same model. Controls are locked during the demonstration.',
  'A trimmed glide at 3,000 m with 10% extra airspeed. Watch a 120 s phugoid experiment. Controls are locked; there is no autopilot in manual flight.',
];

// ------------------------------------------------------------------ the last ferry: words
// Scenes open where the C ferry says (src/ferry.c); the words live here. Index = FS_* in src/ferry.h.
const SCENES = [
  {
    id: 'hangar',
    title: 'Upper Field, before sunrise',
    lines: [
      ['Joost', "Battery's full. My own cells are in behind the seat. They're not in the sale."],
      ['Joost', "Height first. The motor is for after you've made the mistake."],
      [
        'Joost',
        "Weir, Orchard, Mill, Ferry Point, then the coast. Their man says she'll be teaching circuits by Friday.",
      ],
      ['', 'He goes back into the hangar before the wheels leave the grass.'],
    ],
    note: 'Pitch (W/S or − +) sets the angle of attack; the motor (R/F) climbs while the battery lasts. Land on the strip, gently. If the glide you need gets steeper than the glide you are making, you are low.',
    options: ['Take off'],
  },
  {
    id: 'weir',
    title: 'Weir Strip',
    lines: [
      [
        'Ros',
        "Weir's behind you? Good. It's Ros, at the orchard. Joost's sister. He'll have told you I talk.",
      ],
      [
        'Ros',
        "The quarry's blasting today. The air over the pit goes down like a bucket in a well, but it's the short way, you'd be here for lunch.",
      ],
      [
        'Ros',
        'Or round Hob Ridge. Long and dull, and you climb out along the slope. Joost would say the ridge. Joost says the ridge about everything.',
      ],
    ],
    options: [
      'Cut across the quarry (the short way, sinking air)',
      'Go round Hob Ridge (the long way, a higher climb-out)',
    ],
  },
  {
    id: 'orchard',
    title: 'Orchard Strip',
    lines: [
      [
        'Ros',
        "Sit. Eat. The panels have been on your battery since you rolled to a stop, so you're not leaving hungry and you're not leaving flat.",
      ],
      [
        'Ros',
        "And listen to this, it came this morning. 'The Kestrel will join our training line. Students will begin circuits on Friday.'",
      ],
      ['Ros', 'Circuits, Joost! Children going round and round in her!'],
      ['Joost', '…Circuits.'],
      ['Joost', 'Tell them the left brake grabs.'],
    ],
    note: "Ros's solar panels have topped up the battery.",
    options: ['Stay the night'],
  },
  {
    id: 'buyer',
    title: 'A second letter',
    heavy: true,
    lines: [
      ['', "It comes to Joost after dark. Ros reads it to you over the phone because he won't."],
      [
        'Ros',
        "'…the engine and instruments will be removed for resale. The airframe will be disposed of.'",
      ],
      ['Ros', 'Disposed of. Like a fridge.'],
      ['Joost', 'He sat in her. He sat in her and asked me about the trim.'],
      ['Joost', "The club's debts come out of that money. It's signed. Fly her on."],
    ],
    note: 'From Mill Strip on, the valley wind will be on the nose all the way down.',
    options: ['Fly on to Mill Strip'],
  },
  {
    id: 'mill',
    title: 'Mill Strip',
    heavy: true,
    lines: [
      [
        '',
        "Joost's van is on the grass when you land. His toolbox is open before you've unstrapped.",
      ],
      ['Joost', "The contract says one motor glider. It doesn't say what's in her."],
      [
        'Joost',
        "Forty minutes and she goes to him as a glider. The motor stays here, with me. The miller's winch will get you up.",
      ],
      ['Ros', 'Joost. What are you going to put it in?'],
      ['Joost', 'Something.'],
    ],
    options: [
      "Let Joost take the motor out (the mill's winch, then no motor)",
      'Fly her on as she was sold (the motor stays in)',
    ],
  },
  {
    id: 'doors',
    title: 'Ferry Point',
    heavy: true,
    lines: [
      ['Ros', 'They took the hangar doors off this morning. For the scrap.'],
      [
        'Ros',
        "He's sitting on the floor in there, where she used to stand. He asked me to tell you something.",
      ],
      [
        'Ros',
        "'The yard is short and the sea breeze is on the nose. Height first.' That's all. That's all he said.",
      ],
    ],
    note: "The last hop: the sea breeze against you, and the breaker's yard is a short strip of cinders.",
    options: ['Fly the last hop'],
  },
  {
    id: 'coast',
    title: "The breaker's yard",
    endings: [
      [
        'The breaker walks round her twice and asks where the engine is. You hand him the papers. One motor glider.',
        'He pays half and takes the wings anyway.',
        'On the train home Ros sends a photo: Joost at the mill bench with the motor clamped in front of him and his reading glasses on. No caption.',
      ],
      [
        "The breaker walks round her twice and has the cowling off before you've unstrapped.",
        "The club's debts are paid to the last cent.",
        "You walk to the station with her logbook under your arm. Nobody asked for it. Joost doesn't answer his phone that night, or the next.",
      ],
    ],
    options: ['Start again'],
  },
];
const HOPS = [
  'Upper Field to Weir Strip',
  'Weir Strip to Orchard Strip',
  'Orchard Strip to Mill Strip',
  'Mill Strip to Ferry Point',
  "Ferry Point to the breaker's yard",
];

// ------------------------------------------------------------------ state and modes
/** The loaded C engine; the controls stay disabled until it is. */
function core() {
  if (!engine) throw new Error('the C engine is not loaded');
  return engine;
}
const read = () => {
  const engine = core();
  return ferry
    ? Object.fromEntries(ferryNames.map((name, i) => [name, engine._fw_value(i)]))
    : Object.fromEntries(names.map((name, i) => [name, engine._lp_value(i)]));
};
const done = () =>
  ferry
    ? state && state.hop >= 5
    : state && (state.status !== 0 || (state.mode === 2 && state.time >= 120));
const inScene = () => ferry && state && state.scene >= 0;
/** @param {boolean} isFerry */
function setMode(isFerry) {
  ferry = isFerry;
  document.body.dataset.mode = ferry ? 'ferry' : 'lab';
}
function syncControls() {
  if (!state) return;
  const cmd = ferry ? command : state.command,
    thr = ferry ? throttle : state.throttle;
  $as('pitch', HTMLInputElement).value = String(cmd);
  $as('throttle', HTMLInputElement).value = String(thr * 100);
  $('pitch-value').textContent = `${cmd.toFixed(1)}°`;
  const noMotor = ferry && (!state.motor || state.charge <= 0);
  $('throttle-value').textContent =
    ferry && !state.motor ? 'no motor' : `${Math.round(thr * 100)}%`;
  const locked = ferry ? inScene() || done() : state.mode !== 0 || done();
  $as('pitch', HTMLInputElement).disabled = Boolean(locked);
  $as('throttle', HTMLInputElement).disabled = locked || noMotor;
  for (const button of buttonsOf('[data-adjust]')) button.disabled = Boolean(locked);
  for (const button of buttonsOf('[data-motor]')) button.disabled = locked || noMotor;
}
function reset(mode = 0, run = false) {
  setMode(false);
  hideCheer();
  core()._lp_reset(mode);
  state = read();
  paused = !run;
  accumulator = 0;
  samples = [{ ...state }];
  sampleTime = 0;
  $('story').hidden = true;
  shownScene = -2;
  if (run) $('welcome').hidden = true;
  syncControls();
  render();
}
function startFerry() {
  setMode(true);
  core()._fw_reset();
  cheerLog.length = 0;
  $('first').hidden = true;
  hopLog.length = 0;
  hopStart = 0;
  hideCheer();
  command = 4;
  throttle = 0;
  heavyLog.length = 0;
  shownScene = -2;
  state = read();
  paused = true;
  accumulator = 0;
  samples = [{ ...state }];
  sampleTime = 0;
  $('welcome').hidden = true;
  showScene();
  syncControls();
  render();
}
/**
 * @param {number} nextCommand
 * @param {number} nextThrottle
 */
function controls(nextCommand, nextThrottle) {
  if (!engine || !state) return;
  if (ferry) {
    command = Math.max(-10, Math.min(20, nextCommand));
    throttle = state.motor ? Math.max(0, Math.min(1, nextThrottle)) : 0;
    syncControls();
    render();
    return;
  }
  engine._lp_controls(nextCommand, nextThrottle);
  state = read();
  syncControls();
  render();
}
function toggle() {
  if (!engine) return;
  $('welcome').hidden = true;
  if (ferry) {
    if (done()) {
      startFerry();
      return;
    }
    if (inScene()) return;
    paused = !paused;
    accumulator = 0;
    render();
    return;
  }
  if (done()) {
    reset(0, true);
    return;
  }
  paused = !paused;
  accumulator = 0;
  if (!paused && state && state.mode === 0 && practice.step < 0) {
    practice.step = 0;
    practice.base = state.command;
    // The coach lives in the guide above the view: bring it on screen (phones start from the controls below).
    const top = $('guide').getBoundingClientRect().top;
    if (top < 0 || top > innerHeight / 2)
      $('guide').parentElement?.scrollIntoView({ block: 'start' });
  }
  render();
}

// ------------------------------------------------------------------ scenes
function showScene() {
  if (!state) return;
  const box = $('story');
  const index = inScene() ? state.scene : -1;
  if (index === shownScene) return;
  shownScene = index;
  if (index < 0) {
    box.hidden = true;
    return;
  }
  const s = SCENES[index];
  box.hidden = false;
  box.className = s.heavy ? 'heavy' : s.endings ? 'ending' : '';
  box.dataset.scene = s.id;
  // The C ferry clears its banner when a heavy scene opens; a scene on screen always hides the banner here.
  if (s.heavy)
    heavyLog.push({
      id: s.id,
      banner: state.banner,
      loud: state.loud,
      bannerShown: !$('banner').hidden,
    });
  $('banner').hidden = true;
  $('story-title').textContent = s.title;
  const text = $('story-text');
  text.replaceChildren();
  const lines = s.endings
    ? s.endings[state.ending === 0 ? 0 : 1].map((line) => ['', line])
    : s.lines;
  for (const [who, words] of lines) {
    const p = document.createElement('p');
    if (who) {
      const b = document.createElement('b');
      b.textContent = who;
      p.append(b, ' ');
    } else p.className = 'narration';
    p.append(words);
    text.append(p);
  }
  showResult(s);
  if (s.note) {
    const p = document.createElement('p');
    p.className = 'note';
    p.textContent = s.note;
    text.append(p);
  }
  const options = $('story-options');
  options.replaceChildren();
  // The first scene with a real choice says what a choice is (#71), once per page.
  if (s.options.length > 1 && !firstSeen.has('choice')) {
    firstSeen.add('choice');
    firstLog.push('choice');
    const hint = document.createElement('p');
    hint.className = 'choice-hint';
    hint.textContent = t('first.choice');
    text.append(hint);
  }
  s.options.forEach((label, option) => {
    const button = document.createElement('button');
    button.textContent = label;
    if (!option) button.className = 'first';
    button.addEventListener('click', () => answer(option));
    options.append(button);
  });
  box.scrollTop = 0;
}
/** @param {number} option */
function answer(option) {
  if (!state || !inScene()) return;
  if (SCENES[state.scene].id === 'coast') {
    startFerry();
    return;
  }
  core()._fw_answer(option);
  state = read();
  if (!state.motor) throttle = 0;
  if (state.scene < 0) {
    samples = [{ ...state }];
    sampleTime = state.time;
    paused = false;
    accumulator = 0;
    showFirst();
  }
  showScene();
  syncControls();
  render();
}

// ------------------------------------------------------------------ input
$('toggle').addEventListener('click', toggle);
$('reset').addEventListener('click', () => (ferry ? startFerry() : reset()));
$('glide').addEventListener('click', () => reset(1, true));
$('phugoid').addEventListener('click', () => reset(2, true));
$('ferry').addEventListener('click', startFerry);
$('welcome-start').addEventListener('click', startFerry);
$('welcome-lab').addEventListener('click', () => {
  $('welcome').hidden = true;
  render();
});
/** The command and throttle now: the ferry keeps its own, the laboratory reads them from C. */
const held = () => ({
  command: ferry || !state ? command : state.command,
  throttle: ferry || !state ? throttle : state.throttle,
});
$('pitch').addEventListener('input', () =>
  controls(Number($as('pitch', HTMLInputElement).value), held().throttle),
);
$('throttle').addEventListener('input', () =>
  controls(held().command, Number($as('throttle', HTMLInputElement).value) / 100),
);
for (const button of buttonsOf('[data-adjust]')) {
  button.addEventListener('click', () =>
    controls(held().command + Number(button.dataset.adjust), held().throttle),
  );
}
for (const button of buttonsOf('[data-motor]')) {
  button.addEventListener('click', () => controls(held().command, Number(button.dataset.motor)));
}
document.addEventListener('keydown', (event) => {
  if (
    !engine ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    (event.target instanceof Element && event.target.matches('input,textarea,select'))
  )
    return;
  const key = event.key.toLowerCase();
  if (!['w', 's', 'r', 'f', 'p'].includes(key)) return;
  event.preventDefault();
  if (key === 'p') {
    if (!event.repeat) toggle();
    return;
  }
  if (paused || done() || inScene() || (!ferry && state?.mode)) return;
  const cmd = held().command,
    thr = held().throttle;
  controls(
    cmd + (key === 'w' ? 1 : key === 's' ? -1 : 0),
    thr + (key === 'r' ? 0.05 : key === 'f' ? -0.05 : 0),
  );
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    paused = true;
    accumulator = 0;
    if (engine) render();
  }
});
window.addEventListener('blur', () => {
  paused = true;
  accumulator = 0;
  if (engine) render();
});

// ------------------------------------------------------------------ drawing
/** @param {HTMLCanvasElement} canvas */
function canvasSize(canvas) {
  const bounds = canvas.getBoundingClientRect(),
    dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(bounds.width * dpr),
    h = Math.round(bounds.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = context2d(canvas);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: bounds.width, h: bounds.height };
}
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {number} w
 * @param {number} h
 */
function cover(ctx, img, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  ctx.drawImage(
    img,
    (w - img.naturalWidth * scale) / 2,
    (h - img.naturalHeight * scale) / 2,
    img.naturalWidth * scale,
    img.naturalHeight * scale,
  );
}
function drawScene() {
  if (!state) return;
  const { ctx, w, h } = canvasSize(scene);
  ctx.clearRect(0, 0, w, h);
  if (sky.complete && sky.naturalWidth) cover(ctx, sky, w, h);
  else {
    ctx.fillStyle = '#c9dde0';
    ctx.fillRect(0, 0, w, h);
  }
  // Heavy scenes get a still, darkened view.
  if (inScene() && SCENES[state.scene].heavy) {
    ctx.fillStyle = '#0e1416cc';
    ctx.fillRect(0, 0, w, h);
  }
  const ground = h * 0.85;
  // Illustration is intentionally separated from the quantitative chart below.
  ctx.strokeStyle = '#3b5f51b0';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(w, ground);
  ctx.stroke();
  ctx.setLineDash([]);
  const px = w * 0.38,
    maxH = ferry ? 200 : state.mode === 2 ? 3400 : 180;
  const py = ground - Math.min(state.h / maxH, 1) * h * 0.56;
  const scale = w / 1500;
  const runway = ferry ? state.strip : state.runway,
    length = ferry ? state.length : 300;
  const runwayX = px + (runway - state.x) * scale;
  ctx.font = '15px system-ui';
  if ((ferry || state.mode !== 2) && runwayX < w && runwayX + length * scale > 0) {
    ctx.strokeStyle = '#8a591d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(runwayX, ground);
    ctx.lineTo(runwayX + length * scale, ground);
    ctx.stroke();
    ctx.fillStyle = '#203b3b';
    ctx.fillText(
      ferry ? `STRIP · ${length.toFixed(0)} m` : 'RUNWAY · 300 m',
      Math.max(8, Math.min(w - 130, runwayX)),
      ground + 20,
    );
  } else if (ferry && runwayX >= w) {
    ctx.fillStyle = '#203b3b';
    ctx.fillText(`STRIP ${((runway - state.x) / 1000).toFixed(1)} km →`, w - 140, ground + 20);
  }
  const spriteW = Math.min(w * 0.38, 310),
    spriteH = (spriteW * glider.naturalHeight) / glider.naturalWidth;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-(state.gamma + state.alpha));
  if (glider.complete && glider.naturalWidth)
    ctx.drawImage(glider, -spriteW / 2, -spriteH * 0.52, spriteW, spriteH);
  else {
    ctx.fillStyle = '#244c48';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillText('Aircraft · art unavailable', 10, 0);
  }
  ctx.restore();
  // Flight-path direction differs from the airframe attitude; label the distinction.
  const len = 52,
    vx = Math.cos(state.gamma) * len,
    vy = -Math.sin(state.gamma) * len;
  ctx.strokeStyle = '#254b48';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + spriteW * 0.38, py + 15);
  ctx.lineTo(px + spriteW * 0.38 + vx, py + 15 + vy);
  ctx.stroke();
  ctx.fillStyle = '#244b48';
  ctx.fillText('V', px + spriteW * 0.38 + vx + 5, py + 19 + vy);
}
function drawPlot() {
  if (!state) return;
  const { ctx, w, h } = canvasSize(plot),
    left = 52,
    right = 14,
    top = 26,
    bottom = 38;
  const phugoid = !ferry && state.mode === 2;
  const minY = phugoid ? Math.floor(Math.min(...samples.map((s) => s.v)) - 1) : 0;
  const maxY = phugoid
    ? Math.ceil(Math.max(...samples.map((s) => s.v)) + 1)
    : Math.max(ferry ? 150 : 120, Math.ceil(Math.max(...samples.map((s) => s.h)) / 50) * 50);
  const runway = ferry ? state.strip : state.runway,
    length = ferry ? state.length : 300;
  const maxX = phugoid ? 120 : Math.max(runway + length + 100, state.x + 200);
  /** @param {number} value */
  const x = (value) => left + (value / maxX) * (w - left - right);
  /** @param {number} value */
  const y = (value) => top + ((maxY - value) / (maxY - minY)) * (h - top - bottom);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '15px system-ui';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
    const value = minY + ((maxY - minY) * i) / 3,
      yy = y(value);
    ctx.strokeStyle = '#dfe5dd';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(w - right, yy);
    ctx.stroke();
    ctx.fillStyle = '#4f6560';
    ctx.fillText(value.toFixed(phugoid ? 1 : 0), left - 6, yy + 4);
  }
  ctx.textAlign = 'center';
  const ticks = w < 500 ? 2 : 4;
  for (let i = 0; i <= ticks; i++) {
    const value = (maxX * i) / ticks,
      xx = x(value);
    ctx.fillStyle = '#4f6560';
    ctx.fillText(value.toFixed(0), Math.max(left, Math.min(w - 30, xx)), h - bottom + 17);
  }
  if (!phugoid) {
    ctx.fillStyle = '#b8863b88';
    ctx.fillRect(x(runway), h - bottom - 4, (length / maxX) * (w - left - right), 4);
  }
  if (ferry && state.scene < 0 && state.hop < 5 && state.x < state.strip && state.making > 1) {
    // The glide being made, drawn back from the aim point: below the dashed line the strip is out of reach.
    const aim = state.strip + 80,
      back = Math.max(0, aim - (maxY - minY) * state.making);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = state.lowOn ? '#8a4b12' : '#8aa29c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x(aim), y(0));
    ctx.lineTo(x(back), y((aim - back) / state.making));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3c5a53';
  ctx.fillText(phugoid ? 'V [m/s]' : 'h [m]', 5, top - 10);
  ctx.textAlign = 'right';
  ctx.fillText(phugoid ? 'Time t [s]' : 'Distance x [m]', w - right, h - 4);
  ctx.strokeStyle = '#336960';
  ctx.lineWidth = 2;
  ctx.beginPath();
  samples.forEach((s, i) => {
    const xx = x(phugoid ? s.time : s.x),
      yy = y(phugoid ? s.v : s.h);
    i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
  });
  ctx.stroke();
  ctx.fillStyle = '#336960';
  ctx.beginPath();
  ctx.arc(x(phugoid ? state.time : state.x), y(phugoid ? state.v : state.h), 3, 0, 2 * Math.PI);
  ctx.fill();
  $('chart-title').textContent = ferry
    ? 'This hop, measured'
    : phugoid
      ? 'Speed becomes height'
      : 'The path you fly';
  const legend = $('chart-legend').lastChild;
  if (legend) legend.textContent = phugoid ? ' Airspeed V [m/s]' : ' Altitude h [m]';
  plot.setAttribute(
    'aria-label',
    phugoid
      ? 'Measured airspeed in metres per second versus time in seconds'
      : 'Measured altitude in metres versus distance in metres',
  );
  $('plot-note').textContent = phugoid
    ? '120 s observation · +10% initial speed · solid line = measured airspeed'
    : ferry
      ? 'Ground distance in this hop · strip = ochre band · dashed = the glide you are making, back from the aim point'
      : 'Independent axis scales · runway = ochre band · past flight = solid line';
}

// ------------------------------------------------------------------ readouts
function renderFerry() {
  if (!state) return;
  const hop = Math.min(state.hop, 4),
    arrived = state.hop >= 5;
  $('mode-name').textContent = 'THE LAST FERRY';
  $('controls-eyebrow').textContent = 'THE LAST FERRY';
  $('controls-title').innerHTML = 'Five hops.<br>Height first.';
  $('hop-name').textContent = arrived ? 'ARRIVED' : `HOP ${hop + 1} / 5 · ${HOPS[hop]}`;
  const air = [];
  if (state.wind < 0) air.push(`wind ${(-state.wind).toFixed(0)} m/s on the nose`);
  if (state.airLift < 0) air.push(`air sinking ${(-state.airLift).toFixed(2)} m/s`);
  $('hop-air').textContent = arrived
    ? ''
    : `Strip ${state.length.toFixed(0)} m long · ${air.length ? air.join(' · ') : 'still air'}` +
      (state.motor ? '' : ' · no motor');
  $('hop-tally').textContent =
    `Outlandings ${state.outlandings}` +
    (state.outHop ? ` (this hop ${state.outHop} of 3; the third goes by trailer)` : '');
  const toStrip = Math.max(0, state.strip - state.x);
  $('f-strip').textContent = (toStrip / 1000).toFixed(2);
  const over = state.x >= state.strip;
  $('f-glide').textContent = over
    ? 'over the strip'
    : `1:${state.need.toFixed(0)} / 1:${Math.min(state.making, 60).toFixed(0)}`;
  $('glide-cell').dataset.low = String(Boolean(state.lowOn));
  $('f-charge').textContent = state.motor ? state.charge.toFixed(0) : '—';
  $('f-charge-unit').textContent = state.motor ? 's of motor' : 'no motor';
  $('f-height').textContent = state.h.toFixed(0);
  $('f-speed').textContent = `m · ${state.v.toFixed(1)} m/s`;
  renderGauge(toStrip);
  let label = paused
    ? inScene()
      ? 'On the ground'
      : 'Paused'
    : state.throttle > 0
      ? 'Motor running'
      : 'Gliding';
  if (arrived) label = "The breaker's yard";
  $('status').textContent = label;
  $('scene-caption').textContent = arrived ? 'The ferry is over' : `${HOPS[hop]}`;
  $('view-corner').textContent =
    state.wind < 0 ? `HEADWIND ${(-state.wind).toFixed(0)} m/s` : 'NO WIND';
  $('low').hidden = Boolean(!state.lowOn || inScene() || done());
  const banner = $('banner');
  banner.hidden = Boolean(!state.banner || inScene());
  banner.textContent =
    state.banner === 1
      ? 'STRIP MADE'
      : state.trailered && state.outHop === 0
        ? 'OUTLANDED THREE TIMES · ON BY TRAILER'
        : 'OUTLANDED · BACK TO THE START OF THE HOP';
  banner.dataset.kind = state.banner === 1 ? 'clear' : 'out';
  $('toggle').innerHTML = arrived
    ? 'Fly it again <span aria-hidden="true">↗</span>'
    : paused
      ? 'Resume flight <span aria-hidden="true">↗</span>'
      : 'Pause flight Ⅱ';
  $('control-note').textContent = state.motor
    ? 'The motor climbs at the best-glide angle while the battery lasts. Height first: it is easier to lose than to find.'
    : 'No motor now. A cleaner wing, and nothing to fix a mistake with.';
  $('experiment-note').textContent =
    'The flight laboratory and its experiments are still here; choosing one leaves the ferry.';
}
// ------------------------------------------------------------------ the moment of landing (#66 A1, docs/celebration.md)
// Read from the C ferry after a tick; nothing here changes a flight value. A strip made with the C "strip made"
// banner fills the view; a landing into a heavy scene or the ending is only marked quietly (the C ferry raises no
// banner there, src/ferry.c clear_hop). Outlandings and the trailer are big but not festive.
/** @type {Record<CheerKind, number>} how long each moment holds the view, in ms */
const CHEER_MS = { made: 1800, out: 1400, trailer: 1600, landed: 1200 };
/** @type {CheerEntry[]} */
const cheerLog = [];
let cheerTimer = 0;
// Paper bits for a strip made: fixed positions from the index (the page has no random numbers).
$('cheer')
  .querySelector('.cheer-bits')
  ?.append(
    ...Array.from({ length: 36 }, (_, i) => {
      const bit = document.createElement('i');
      bit.style.setProperty('--x', `${(i * 37) % 100}%`);
      bit.style.setProperty('--d', `${(i % 6) * 0.06}s`);
      bit.style.setProperty('--r', `${(i * 47) % 360}deg`);
      bit.style.setProperty('--h', ['#e9b949', '#336960', '#f6f5ee', '#c9643b'][i % 4]);
      return bit;
    }),
  );
/**
 * What the tick that changed the hop or the outlandings was, from the values before it.
 * @param {number} hop
 * @param {number} outs
 * @param {number} trailered
 * @returns {CheerKind}
 */
function landingKind(hop, outs, trailered) {
  if (!state) return 'landed';
  if (state.trailered !== trailered) return 'trailer';
  if (state.hop !== hop) return state.banner === 1 ? 'made' : 'landed';
  return state.outlandings !== outs ? 'out' : 'landed';
}
/** @param {CheerKind} kind */
function cheer(kind) {
  if (!state) return;
  if (kind !== 'out') {
    $('first').hidden = true;
    markFirst([]);
  }
  const box = $('cheer'),
    hop = kind === 'out' ? state.hop + 1 : state.hop;
  box.dataset.kind = kind;
  box.querySelector('.cheer-word')?.replaceChildren(t(`cheer.${kind}`));
  box.querySelector('.cheer-sub')?.replaceChildren(t(`cheer.${kind}Sub`, { hop, n: state.outHop }));
  box.classList.remove('play');
  box.hidden = false;
  void box.offsetWidth;
  box.classList.add('play');
  clearTimeout(cheerTimer);
  cheerTimer = window.setTimeout(hideCheer, CHEER_MS[kind]);
  cheerLog.push({ kind, hop, scene: inScene() ? SCENES[state.scene].id : null });
}
function hideCheer() {
  clearTimeout(cheerTimer);
  $('cheer').hidden = true;
  $('cheer').classList.remove('play');
}

// ------------------------------------------------------------------ first manual flight: try each control (#69 B1)
// On the first manual approach of this page (kept in memory only, never stored), the next step asks for each
// control once, in order, and moves on when the C state shows it was used: nose up, nose down, motor full,
// motor off. The flight keeps running so the angle of attack can be seen following the command (first-order lag
// in src/flight.c); a stall, a landing or a pause still take over the guide.
const PRACTICE = /** @type {const} */ (['up', 'down', 'motor-full', 'motor-off']);
const practice = { step: -1, base: 0, doneAt: 0 };
function advancePractice() {
  if (!state || ferry || state.mode !== 0 || practice.step < 0 || practice.step >= 4) return;
  const used = [
    state.command > practice.base + 1e-9,
    state.command < practice.base - 1e-9,
    state.throttle > 0,
    state.throttle === 0,
  ][practice.step];
  if (!used) return;
  practice.step++;
  practice.base = state.command;
  if (practice.step === 4) practice.doneAt = state.time;
}
/** @returns {{ goal: string, next: string, tone: string, target: string | null } | null} */
function practiceStep() {
  if (!state || state.stall || practice.step < 0 || practice.step > 4) return null;
  const deg = (/** @type {number} */ r) => (r * radToDeg).toFixed(1);
  if (practice.step < 4)
    return {
      goal: t('coach.goal', { n: practice.step + 1 }),
      next: t(['coach.up', 'coach.down', 'coach.motor', 'coach.glide'][practice.step], {
        alpha: deg(state.alpha),
        cmd: state.command.toFixed(1),
      }),
      tone: 'coach',
      target: PRACTICE[practice.step],
    };
  return state.time - practice.doneAt < 4
    ? { goal: t('coach.doneGoal'), next: t('coach.done'), tone: 'coach', target: null }
    : null;
}

// ------------------------------------------------------------------ what is new on this hop (#71 B3)
// When a hop begins, each condition that appears for the first time on this page (the approach gauge, the battery,
// a headwind, sinking air, no motor, a strip of another length) gets one line, with its C value, in a card over the
// corner of the view, and the instrument it is about is outlined. The flight is not held (one tap still takes off);
// the card stays until "Got it" or the end of the hop. Seen conditions live in memory only.
/** @type {Set<string>} */
const firstSeen = new Set();
/** @type {string[]} */
const firstLog = [];
/** @type {Record<string, string>} the instrument each line is about */
const FIRST_MARK = {
  approach: '#glide-cell',
  battery: '#f-charge',
  wind: '#view-corner',
  sink: '#hop-air',
  nomotor: '#f-charge',
  strip: '#hop-air',
};
function showFirst() {
  if (!state || !ferry) return;
  /** @type {[string, boolean, Record<string, string | number>][]} */
  const conditions = [
    ['approach', true, {}],
    ['battery', Boolean(state.motor && state.charge > 0), { s: state.charge.toFixed(0) }],
    ['wind', state.wind < 0, { w: (-state.wind).toFixed(0) }],
    ['sink', state.airLift < 0, { a: (-state.airLift).toFixed(2) }],
    ['nomotor', !state.motor, {}],
    ['strip', Math.abs(state.length - 600) > 0.5, { len: state.length.toFixed(0) }],
  ];
  const fresh = conditions.filter(([key, on]) => on && !firstSeen.has(key));
  const list = $('first-list');
  list.replaceChildren(
    ...fresh.map(([key, , vars]) => {
      firstSeen.add(key);
      firstLog.push(key);
      const li = document.createElement('li');
      li.dataset.key = key;
      li.textContent = t(`first.${key}`, vars);
      return li;
    }),
  );
  $('first').hidden = !fresh.length;
  markFirst(fresh.map(([key]) => key));
}
/** @param {string[]} keys */
function markFirst(keys) {
  document.querySelectorAll('.first-mark').forEach((el) => {
    el.classList.remove('first-mark');
  });
  for (const key of keys) document.querySelector(FIRST_MARK[key])?.classList.add('first-mark');
}
$('first-ok').addEventListener('click', () => {
  $('first').hidden = true;
  markFirst([]);
  render();
});

// ------------------------------------------------------------------ how to play, skip and practise again (#73 B5)
// The practice can be skipped from the guide; the how-to-play dialog can be opened at any time and starts the
// practice again (on the next manual start, or now if a manual approach is flying). Step 5 = skipped. Memory only.
$('coach-skip').addEventListener('click', () => {
  practice.step = 5;
  render();
});
const howto = $as('howto', HTMLDialogElement);
$('howto-open').addEventListener('click', () => howto.showModal());
$('howto-close').addEventListener('click', () => howto.close());
$('howto-practice').addEventListener('click', () => {
  practice.step = state && !ferry && state.mode === 0 && !paused && !done() ? 0 : -1;
  if (state) practice.base = state.command;
  howto.close();
  render();
});

// ------------------------------------------------------------------ the end of a hop and of the ferry (#68 A3)
// Each finished hop is written down from the C values at the landing (time since the hop began, outlandings in
// it, the battery and the motor after it). The scene that opens with the hop shows that hop's line; the breaker's
// yard shows every hop and the totals. Heavy scenes and the yard show it plainly: a record, not a prize.
/** @type {HopResult[]} */
const hopLog = [];
let hopStart = 0;
/**
 * @param {CheerKind} kind
 * @param {number} outs outlandings in the hop that ended
 */
function logHop(kind, outs) {
  if (!state) return;
  hopLog.push({
    hop: state.hop,
    kind,
    time: state.time - hopStart,
    outs,
    charge: state.charge,
    motor: Boolean(state.motor),
    scene: inScene() ? SCENES[state.scene].id : null,
  });
  hopStart = state.time;
}
/** @param {number} seconds */
const clockOf = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** @param {HopResult} r */
function hopLine(r) {
  const li = document.createElement('li');
  li.dataset.kind = r.kind;
  const mark = document.createElement('i');
  mark.className = 'r-mark';
  mark.textContent = r.kind === 'made' ? '✓' : r.kind === 'trailer' ? '⇢' : '·';
  mark.setAttribute('aria-hidden', 'true');
  li.append(
    mark,
    `${t('result.hop', { hop: r.hop })} · ${t(`result.${r.kind}`)} · ${clockOf(r.time)} · ${t('result.outs', { n: r.outs })} · ${r.motor ? t('result.charge', { s: r.charge.toFixed(0) }) : t('result.noMotor')}`,
  );
  return li;
}
/** @param {{ id: string, heavy?: boolean, endings?: string[][] }} s the scene on screen */
function showResult(s) {
  const box = $('story-result');
  box.replaceChildren();
  const rows = s.endings ? hopLog : hopLog.filter((r) => r.scene === s.id);
  box.hidden = !rows.length;
  if (!rows.length || !state) return;
  box.className = s.heavy || s.endings ? 'quiet' : '';
  if (s.endings) {
    const head = document.createElement('p');
    head.className = 'result-head';
    head.textContent = t('result.total');
    box.append(head);
  }
  const list = document.createElement('ul');
  list.append(...rows.map(hopLine));
  box.append(list);
  if (s.endings) {
    const sum = document.createElement('p');
    sum.textContent = `${t('result.sum', {
      time: clockOf(hopLog.reduce((a, r) => a + r.time, 0)),
      outs: state.outlandings,
      trailer: state.trailered,
    })} · ${t(state.motor ? 'result.withMotor' : 'result.withoutMotor')}`;
    box.append(sum);
  }
}

// ------------------------------------------------------------------ the approach gauge (#67 A2)
// One corner of the view: how far along this attempt is to the strip, the battery and LOW, from the C values.
// The start of the attempt is the first sample (samples restart on every launch); the battery bar is relative to
// the most charge seen since then (the battery is not recharged on a relaunch, the orchard adds to it).
/** @param {number} toStrip metres from the glider to the near end of the strip */
function renderGauge(toStrip) {
  if (!state) return;
  const gauge = $('gauge'),
    start = samples[0] ?? state,
    span = Math.max(1, state.strip + state.length - start.x),
    pct = (/** @type {number} */ metres) => `${Math.max(0, Math.min(100, (metres / span) * 100))}%`;
  gauge.dataset.scene = String(Boolean(inScene() || done()));
  gauge.dataset.low = String(Boolean(state.lowOn));
  gauge.dataset.motor = String(Boolean(state.motor));
  gauge.style.setProperty('--strip', pct(state.strip - start.x));
  gauge.style.setProperty('--len', pct(state.length));
  gauge.style.setProperty('--at', pct(state.x - start.x));
  $('g-dist').textContent = (toStrip / 1000).toFixed(2);
  $('g-low').hidden = !state.lowOn;
  const full = Math.max(start.charge, state.charge, 1);
  $('g-batt-fill').style.setProperty(
    '--fill',
    `${state.motor ? Math.round((state.charge / full) * 100) : 0}%`,
  );
  $('g-charge').textContent = state.motor ? state.charge.toFixed(0) : '—';
  $('g-charge-unit').textContent = state.motor ? 's' : t('gauge.noMotor');
}

// ------------------------------------------------------------------ the goal and the next step (bug #10)
// Words only, from the C state already read. The same strings fill #goal-line / #next-step and are returned by
// __tmGate.objective() / hint(). `target` names the control the next step asks for; it is outlined on screen.
const STALL_DEG = 14.9;
/** @param {number} metres */
const km = (metres) => `${(Math.max(0, metres) / 1000).toFixed(1)} km`;
/**
 * @param {{ x: number, h: number, sink: number, stall: number, cmd: number, thr: number, strip: number, length: number, motorLeft: boolean, low: boolean }} now
 */
function flightStep({ x, h, sink, stall, cmd, thr, strip, length, motorLeft, low }) {
  const over = x >= strip,
    past = x > strip + length,
    near = over || (strip - x < 400 && h < 30);
  if (stall)
    return {
      next: `Stalling: nose down (− / S) until below ${STALL_DEG}°.`,
      tone: 'warn',
      target: 'down',
    };
  if (past)
    return {
      next: "Past the strip end: she'll land long. Hold 4° and touch down gently.",
      tone: 'warn',
      target: null,
    };
  if (near && h < 12 && sink > 1.8)
    return {
      next: `Sinking ${sink.toFixed(1)} m/s near the ground: nose up once (+ / W) to flare.`,
      tone: 'warn',
      target: 'up',
    };
  if (near && thr > 0)
    return {
      next: 'On final: motor off (Motor 0% / F), glide onto the strip.',
      tone: 'ok',
      target: 'motor-off',
    };
  if (near)
    return {
      next: 'On final: hold 4–6° and let her settle, sinking under 2 m/s.',
      tone: 'ok',
      target: null,
    };
  if (low && motorLeft && thr < 1)
    return {
      next: "LOW: you can't glide to the strip. Motor 100% (R) to climb.",
      tone: 'warn',
      target: 'motor-full',
    };
  if (low && motorLeft)
    return {
      next: 'Climbing on the motor: hold about 6° until LOW clears.',
      tone: 'ok',
      target: null,
    };
  if (low)
    return {
      next: 'LOW, no motor left: hold 4° (best glide), aim for the near end.',
      tone: 'warn',
      target: null,
    };
  if (thr > 0)
    return {
      next: 'Height in hand: motor off (Motor 0% / F) to save battery.',
      tone: 'ok',
      target: 'motor-off',
    };
  if (cmd > 9)
    return { next: 'Nose high and slow: ease down toward 4° (− / S).', tone: 'ok', target: 'down' };
  if (cmd < 1)
    return { next: 'Nose low and fast: bring it up toward 4° (+ / W).', tone: 'ok', target: 'up' };
  return { next: 'Gliding well: hold about 4° and watch for LOW.', tone: 'ok', target: null };
}
function guide() {
  if (!state)
    return { goal: 'Loading the flight model…', next: 'Wait a moment.', tone: 'ok', target: null };
  if (!$('welcome').hidden)
    return {
      goal: 'Pick a flight: the story or the flight laboratory.',
      next: 'Tap “Fly the last ferry” to begin.',
      tone: 'ok',
      target: 'welcome',
    };
  if (ferry) {
    const hop = Math.min(state.hop, 4),
      dest = HOPS[hop].split(' to ')[1];
    if (inScene()) {
      const s = SCENES[state.scene];
      const goal = s.endings ? 'The ferry is over.' : `Hop ${hop + 1}/5 · ${HOPS[hop]}.`;
      const next =
        s.options.length > 1
          ? 'Read on, then pick one of the answers below.'
          : `Read on, then tap “${s.options[0]}”.`;
      return { goal, next, tone: 'ok', target: 'answer' };
    }
    if (done())
      return {
        goal: 'The ferry is over.',
        next: 'Tap “Fly it again” to start from Upper Field.',
        tone: 'ok',
        target: 'toggle',
      };
    const over = state.x >= state.strip;
    const goal = over
      ? `Hop ${hop + 1}/5 · land on ${dest}: over it, ${Math.max(0, state.strip + state.length - state.x).toFixed(0)} m of strip left.`
      : `Hop ${hop + 1}/5 · land on ${dest}, ${km(state.strip - state.x)} ahead (${state.length.toFixed(0)} m strip).`;
    if (paused)
      return {
        goal,
        next: 'Paused. Tap “Resume flight” (or P) to fly on.',
        tone: 'ok',
        target: 'toggle',
      };
    return {
      goal,
      ...flightStep({
        x: state.x,
        h: state.h,
        sink: state.sink,
        stall: state.stall,
        cmd: command,
        thr: throttle,
        strip: state.strip,
        length: state.length,
        motorLeft: Boolean(state.motor && state.charge > 0),
        low: Boolean(state.lowOn),
      }),
    };
  }
  if (state.mode === 1 || state.mode === 2) {
    const goal =
      state.mode === 1
        ? 'Watch a trimmed landing: a fixed 4° nose, no motor.'
        : 'Watch 10% extra speed trade with height for 120 s.';
    if (done())
      return {
        goal,
        next:
          state.mode === 1
            ? t('demo.landed')
            : 'Done. Tap “Fly again” to fly the approach yourself.',
        tone: 'ok',
        target: 'toggle',
      };
    if (paused)
      return {
        goal,
        next: 'Paused. Tap “Resume flight” (or P) to watch on.',
        tone: 'ok',
        target: 'toggle',
      };
    return {
      goal,
      next:
        state.mode === 1
          ? t('demo.flying')
          : 'Controls are locked; watch the chart below the view.',
      tone: 'ok',
      target: null,
    };
  }
  if (state.status) {
    if (state.status === 2)
      return {
        goal: 'Land gently on the runway.',
        next: 'Hard landing (sink 2 m/s or more). Tap “Fly again”; flare (+) low down.',
        tone: 'warn',
        target: 'toggle',
      };
    if (!state.onRunway)
      return {
        goal: 'Land gently on the runway.',
        next: 'Gentle, but off the runway. Tap “Fly again”; aim for the ochre band.',
        tone: 'ok',
        target: 'toggle',
      };
    return {
      goal: 'Landed gently on the runway.',
      next: 'Done. Tap “Fly again”, or try the last ferry.',
      tone: 'ok',
      target: 'toggle',
    };
  }
  const runwayGoal =
    state.x >= state.runway
      ? 'Land on the runway: you are over it.'
      : `Land on the runway, ${(state.runway - state.x).toFixed(0)} m ahead, sink under 2 m/s.`;
  if (paused && !state.time)
    return {
      goal: 'Land gently on the runway: sink under 2 m/s.',
      next: 'Tap “Start flying”, then set the nose with − / +; 4° glides best.',
      tone: 'ok',
      target: 'toggle',
    };
  if (paused)
    return {
      goal: runwayGoal,
      next: 'Paused. Tap “Resume flight” (or P) to fly on.',
      tone: 'ok',
      target: 'toggle',
    };
  const coach = practiceStep();
  if (coach) return coach;
  return {
    goal: runwayGoal,
    ...flightStep({
      x: state.x,
      h: state.h,
      sink: state.sink,
      stall: state.stall,
      cmd: state.command,
      thr: state.throttle,
      strip: state.runway,
      length: 300,
      motorLeft: false,
      low: false,
    }),
  };
}
// The element a target names: the phone's quick row when it is on screen, else the control panel.
/** @param {Element | null | undefined} el */
const visible = (el) =>
  el instanceof Element && !('disabled' in el && el.disabled) && el.getClientRects().length > 0;
/** @param {string | null} target */
function targetElement(target) {
  /** @param {(Element | null)[]} els */
  const pick = (...els) => els.find(visible) || null;
  switch (target) {
    case 'welcome':
      return pick($('welcome-start'));
    case 'answer':
      return pick($('story-options').firstElementChild);
    case 'toggle':
      return pick($('toggle'));
    case 'down':
      return pick(
        ...document.querySelectorAll('.quick [data-adjust="-1"], .adjust [data-adjust="-1"]'),
      );
    case 'up':
      return pick(
        ...document.querySelectorAll('.quick [data-adjust="1"], .adjust [data-adjust="1"]'),
      );
    case 'motor-off':
      return pick(document.querySelector('.quick [data-motor="0"]'), $('throttle'));
    case 'motor-full':
      return pick(document.querySelector('.quick [data-motor="1"]'), $('throttle'));
    default:
      return null;
  }
}
/** @type {{ goal: string, next: string, tone: string, target: string | null }} */
let guideNow = { goal: '', next: '', tone: '', target: null };
function renderGuide() {
  const g = guide();
  if (g.goal !== guideNow.goal) $('goal-line').textContent = g.goal;
  if (g.next !== guideNow.next) $('next-step').textContent = g.next;
  $('guide').dataset.tone = g.tone;
  $('coach-skip').hidden = !(g.tone === 'coach' && practice.step < 4);
  const el = targetElement(g.target);
  document.querySelectorAll('.next-target').forEach((old) => {
    if (old !== el) old.classList.remove('next-target');
  });
  if (el) el.classList.add('next-target');
  guideNow = g;
}
function render() {
  if (!state) return;
  if (ferry) renderFerry();
  else {
    $('mode-name').textContent = modeNames[state.mode];
    $('controls-eyebrow').textContent = 'YOUR CONTROLS';
    $('controls-title').innerHTML = 'Small inputs.<br>Watch what follows.';
    $('scene-caption').textContent = 'Illustrated landscape · schematic ground line';
    $('view-corner').textContent = 'STILL AIR · LONGITUDINAL FLIGHT';
    $('low').hidden = true;
    $('banner').hidden = true;
    let label = paused
      ? state.time
        ? 'Flight paused'
        : 'Ready for approach'
      : state.throttle > 0
        ? 'Powered flight'
        : 'Gliding';
    if (state.status)
      label =
        state.status === 2
          ? 'Hard landing — reset to try again'
          : state.onRunway
            ? state.mode === 1
              ? t('demo.status')
              : 'Gentle landing · on runway'
            : 'Gentle touchdown · off runway';
    else if (done()) label = 'Observation complete · 120 s';
    $('status').textContent = label;
    $('toggle').innerHTML = done()
      ? 'Fly again <span aria-hidden="true">↗</span>'
      : paused
        ? `${state.time ? 'Resume flight' : 'Start flying'} <span aria-hidden="true">↗</span>`
        : 'Pause flight Ⅱ';
    $('experiment-note').textContent = notes[state.mode];
    $('control-note').textContent =
      'Pitch commands the angle of attack, not the flight path. Give the aircraft time to respond.';
  }
  $('clock').textContent =
    `${String(Math.floor(state.time / 60)).padStart(2, '0')}:${(state.time % 60).toFixed(1).padStart(4, '0')}`;
  $('airspeed').textContent = state.v.toFixed(1);
  $('altitude').textContent = state.h.toFixed(1);
  $('sink').textContent = state.sink.toFixed(2);
  $('ld').textContent = state.ld.toFixed(1);
  $('lift').textContent = `${state.lift.toFixed(0)} N`;
  $('drag').textContent = `${state.drag.toFixed(0)} N`;
  $('alpha').textContent = `${(state.alpha * radToDeg).toFixed(1)}°`;
  $('gamma').textContent = `${(state.gamma * radToDeg).toFixed(1)}°`;
  $('stall').hidden = Boolean(!state.stall || inScene());
  // A stall in the ferry holds the edge of the view (red band) for as long as it lasts.
  sceneBox.dataset.stall = String(Boolean(ferry && state.stall && !inScene() && !done()));
  $('toggle').setAttribute('aria-pressed', String(!paused));
  $as('toggle', HTMLButtonElement).disabled = Boolean(inScene());
  syncControls();
  advancePractice();
  document.body.dataset.demo = String(Boolean(!ferry && state.mode !== 0 && !done()));
  renderGuide();
  drawScene();
  drawPlot();
  // Read-only observation; tests advance the real UI clock and exercise the C exports.
  Object.defineProperty(window, 'liftView', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: {
      snapshot: {
        ...state,
        paused,
        ferry,
        artReady: Boolean(sky.naturalWidth && glider.naturalWidth),
        samples: samples.length,
        sceneId: inScene() ? SCENES[state.scene].id : null,
        sceneText: $('story').hidden ? '' : $('story-text').textContent,
        bannerShown: !$('banner').hidden,
        bannerText: $('banner').textContent,
        heavyLog: heavyLog.map((h) => ({ ...h })),
        cheerLog: cheerLog.map((c) => ({ ...c })),
        hopLog: hopLog.map((r) => ({ ...r })),
        practice: practice.step,
        firstLog: [...firstLog],
        firstShown: !$('first').hidden,
        cheerShown: !$('cheer').hidden,
        welcome: !$('welcome').hidden,
        lang: lang(),
        untranslated: missing('ja').length,
        inputCommand: command,
        inputThrottle: throttle,
        guide: {
          goal: guideNow.goal,
          next: guideNow.next,
          tone: guideNow.tone,
          target: guideNow.target,
        },
      },
      engine,
    },
  });
}
/** @param {number} timestamp */
function frame(timestamp) {
  if (!last) last = timestamp;
  const dt = Math.min((timestamp - last) / 1000, 0.25);
  last = timestamp;
  if (engine && state && !paused && !done() && !inScene()) {
    accumulator += dt;
    while (accumulator >= 0.02 && !done() && !inScene()) {
      if (ferry) {
        const outs = state.outlandings,
          hop = state.hop,
          trailered = state.trailered,
          outHop = state.outHop;
        engine._fw_tick(1, command, throttle);
        state = read();
        if (state.outlandings !== outs || state.hop !== hop) {
          samples = [{ ...state }];
          sampleTime = state.time;
          const kind = landingKind(hop, outs, trailered);
          cheer(kind);
          if (state.hop !== hop) logHop(kind, kind === 'trailer' ? outHop + 1 : outHop);
        }
      } else {
        engine._lp_step(1);
        state = read();
      }
      accumulator -= 0.02;
      if (state.time - sampleTime >= 0.2 || done()) {
        samples.push({ ...state });
        sampleTime = state.time;
        if (samples.length > 3000) samples.splice(0, 1);
      }
    }
    if (inScene()) {
      paused = true;
      showScene();
      if (!state.motor) throttle = 0;
    }
    if (done()) paused = true;
    render();
  }
  musicFrame();
  requestAnimationFrame(frame);
}
for (const img of [sky, glider])
  img.onload = () => {
    if (engine) render();
  };
new ResizeObserver(() => {
  if (engine) render();
}).observe(scene);
new ResizeObserver(() => {
  if (engine) drawPlot();
}).observe(plot);
// Sideways phones: the view takes the screen height less the goal lines above it.
new ResizeObserver(() =>
  document.documentElement.style.setProperty('--guide-h', `${$('guide').offsetHeight}px`),
).observe($('guide'));
$as('pitch', HTMLInputElement).disabled = $as('throttle', HTMLInputElement).disabled = true;
for (const button of buttonsOf('[data-adjust],[data-motor]')) button.disabled = true;

// ------------------------------------------------------------------ music (docs/bgm.md)
// Ballad on the welcome, the laboratory, the experiments and the pitch laboratory, a pulse track
// while flying a hop of The Last Ferry, quiet music under a scene and its own track at the
// breaker's yard. Nothing loads before the first press. M or the ♪ button toggles the music.
const music = new BgmPlayer();
const muteButton = $as('mute', HTMLButtonElement);
let muted = false;
/** @param {boolean} value */
function setMuted(value) {
  muted = value;
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Play music' : 'Mute music');
  muteButton.title = muted ? 'Music off · M plays' : 'Music on · M mutes';
}
muteButton.onclick = () => setMuted(!muted);
window.addEventListener('pointerdown', () => music.unlock(), true);
window.addEventListener(
  'keydown',
  (event) => {
    music.unlock();
    if (
      event.key.toLowerCase() === 'm' &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !(event.target instanceof Element && event.target.matches('input,textarea,select'))
    )
      setMuted(!muted);
  },
  true,
);
const musicCue = () => {
  const s = inScene() && state ? SCENES[state.scene] : null;
  return cue({
    ferry,
    scene: s ? s.id : null,
    heavy: Boolean(s?.heavy),
    ending: Boolean(s?.endings),
    paused,
    over: Boolean(ferry && done()),
  });
};
function musicFrame() {
  music.set(musicCue(), muted);
}
Object.defineProperty(window, 'musicView', {
  get: () => ({ cue: musicCue(), ...music.state() }),
});

// Common test hook of the playability gate (touch-only phone checks). Read-only.
// Logical units are the scene canvas's CSS pixels. DOM words and buttons are measured by the gate directly.
/** @param {Element | null} el */
function fromCanvas(el) {
  if (!el || (el instanceof HTMLElement && el.hidden) || !el.getClientRects().length) return null;
  const c = scene.getBoundingClientRect(),
    r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
}
// Language (#65): chosen from ?lang= or the browser, switched by the header button, never stored.
const langButton = $as('lang', HTMLButtonElement);
onLang((now) => {
  langButton.lang = now === 'ja' ? 'en' : 'ja';
  langButton.setAttribute('aria-pressed', String(now === 'ja'));
  render();
});
langButton.addEventListener('click', () => setLang(lang() === 'ja' ? 'en' : 'ja'));
setLang(firstLang(location.search, navigator.languages));
window.__tmGate = {
  version: 1,
  get logical() {
    const r = scene.getBoundingClientRect();
    return { w: r.width || 1, h: r.height || 1 };
  },
  scene: () =>
    !state
      ? 'loading'
      : !$('welcome').hidden
        ? 'title'
        : inScene()
          ? `scene:${SCENES[state.scene].id}`
          : done()
            ? 'done'
            : paused
              ? 'paused'
              : 'play',
  // The first goal: the ferry's first scene answered (Joost's hangar closed, the Kestrel airborne on the first hop).
  goal: () => Boolean(ferry && state && (state.hop > 0 || (state.scene < 0 && state.charge > 5))),
  // The goal and the next step, as shown above the flight view (#goal-line / #next-step).
  objective: () => $('goal-line').textContent,
  hint: () => $('next-step').textContent,
  texts: () => [],
  targets: () => [],
  // A longitudinal flight: there is no screen direction to steer.
  player: () => null,
  // Where a player who reads the screen would tap next: the control the next step names (outlined on screen).
  nextTarget: () => fromCanvas(document.querySelector('.next-target')),
};
try {
  engine = await createFlight();
  for (const id of ['toggle', 'reset', 'glide', 'phugoid', 'ferry', 'welcome-start', 'welcome-lab'])
    $as(id, HTMLButtonElement).disabled = false;
  $('welcome').hidden = false;
  reset();
  requestAnimationFrame(frame);
} catch {
  $('status').textContent = 'Flight model unavailable — reload to retry';
  $('goal-line').textContent = 'The flight model could not load.';
  $('next-step').textContent = 'Reload the page to try again.';
  $('experiment-note').textContent =
    'The flight model could not load. Serve the built files over HTTP with WebAssembly enabled.';
}
