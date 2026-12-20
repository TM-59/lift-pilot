/* The on-screen words of the browser version in English and Japanese (#65).
 * Only words live here: numbers, units and every flight value are still formatted from the C state.
 * The language is chosen from ?lang=, then the browser language, and is never stored. */

/** @typedef {'en' | 'ja'} Lang */
/** @type {readonly Lang[]} */
export const LANGS = ['en', 'ja'];

/**
 * English is the source text and the fallback: a key the Japanese table lacks shows its English.
 * Keys are grouped by the child Issue of #33 that moves that screen's words (docs/i18n.md).
 * @type {Record<Lang, Record<string, string>>}
 */
export const DICT = {
  en: {
    'lang.switch': '日本語',
    'lang.switchLabel': 'Show the page in Japanese',
    'cheer.made': 'STRIP MADE',
    'cheer.madeSub': 'Hop {hop} / 5 down · on the strip',
    'cheer.out': 'OUTLANDED',
    'cheer.outSub': 'Field landing {n} of 3 this hop · back to the start of the hop',
    'cheer.trailer': 'ON BY TRAILER',
    'cheer.trailerSub': 'Three outlandings on hop {hop} · the road takes her on',
    'cheer.landed': 'Down',
    'cheer.landedSub': 'Hop {hop} / 5 · on the ground',
    'gauge.low': 'LOW',
    'gauge.noMotor': 'no motor',
    'result.hop': 'Hop {hop} / 5',
    'result.made': 'on the strip',
    'result.trailer': 'by trailer',
    'result.landed': 'landed',
    'result.outs': '{n} outlandings',
    'result.charge': '{s} s of motor left',
    'result.noMotor': 'no motor',
    'result.total': 'The ferry, hop by hop',
    'result.sum': '{time} flying · {outs} outlandings · {trailer} by trailer',
    'result.withMotor': 'She arrives with her motor.',
    'result.withoutMotor': 'She arrives without her motor.',
    'coach.goal': 'Try each control once ({n}/4)',
    'coach.up': 'Raise the nose: tap + (or W). α follows the command: α {alpha}° → {cmd}°.',
    'coach.down': 'Lower the nose: tap − (or S). α {alpha}° → {cmd}°.',
    'coach.motor': 'Motor 100% (or R): the motor pulls you up.',
    'coach.glide': 'Motor 0% (or F): back to a glide.',
    'coach.doneGoal': 'All four controls used once.',
    'coach.done': 'Now land gently on the runway: sink under 2 m/s.',
    'demo.lock': 'LOCKED · demonstration',
    'demo.flying': 'The demonstration flies itself: 4° and motor off. Your controls are locked.',
    'demo.landed':
      'That was the demonstration, not your landing. Tap “Fly again” to fly it yourself.',
    'demo.status': 'Demonstration landed · on runway',
    'first.title': 'NEW ON THIS HOP',
    'first.ok': 'Got it',
    'first.approach':
      'Glide needed / made: the glide you need to reach the strip against the glide you are making. LOW when needed is steeper.',
    'first.battery':
      'Battery {s} s of motor: Motor 100% climbs until it runs out. A relaunch does not recharge it.',
    'first.wind': 'Headwind {w} m/s: the air carries you back, so the glide needed gets steeper.',
    'first.sink':
      'Sinking air {a} m/s: the whole air mass goes down and takes your height with it.',
    'first.nomotor': 'No motor from here on: nothing to climb with. Height first, then the strip.',
    'first.strip': 'Strip {len} m long (the first was 600 m): less room to stop on.',
    'first.choice':
      'A choice: it changes the hops ahead. Nothing is picked for you — read, then choose.',
    'plab.title': 'HOW TO READ THIS LABORATORY',
    'plab.model':
      'A second model: a rigid body with a pitch attitude and a pitch rate. The flight above is a point mass; the two are never combined.',
    'plab.margin': 'Move the centre of gravity (static margin).',
    'plab.step': 'Step the elevator.',
    'plab.read':
      'Read the middle chart to the end: α in ° and pitch rate q in °/s against time t in s.',
    'plab.kick': 'Kick the nose and compare the eigenvalues on the right.',
    'coach.skip': 'Skip the practice',
    'howto.open': 'How to play',
    'howto.title': 'How to play',
    'howto.nose':
      'Nose: + / W raises it, − / S lowers it. It sets the angle of attack α, and α follows over about a second.',
    'howto.motor':
      'Motor: Motor 100% / R climbs while the battery lasts, Motor 0% / F glides. P pauses, M mutes the music.',
    'howto.land': 'Landing: touch down on the ochre strip with a sink under 2 m/s.',
    'howto.ferry':
      'The last ferry: five hops. The gauge in the corner shows the strip, the battery and LOW (the glide needed is steeper than the glide made).',
    'howto.demo':
      'Experiments fly themselves with the controls locked; they are not your landings.',
    'howto.pitch':
      'Pitch laboratory: a separate rigid-body model. Move the centre of gravity, step the elevator, read α and q against time.',
    'howto.note': 'Nothing here is saved: a new page starts the practice again.',
    'howto.practice': 'Practise the controls again',
    'howto.close': 'Close',
  },
  ja: {
    'lang.switch': 'English',
    'lang.switchLabel': '英語で表示する',
    'cheer.made': '着陸成功',
    'cheer.madeSub': '区間 {hop} / 5 クリア · 滑走路の上',
    'cheer.out': '場外着陸',
    'cheer.outSub': 'この区間で {n} / 3 回目 · 区間の始めからやり直し',
    'cheer.trailer': 'トレーラーで先へ',
    'cheer.trailerSub': '区間 {hop} で場外 3 回 · 道で次の滑走路へ',
    'cheer.landed': '着地',
    'cheer.landedSub': '区間 {hop} / 5 · 地上',
    'gauge.low': '低い',
    'gauge.noMotor': 'モーターなし',
    'result.hop': '区間 {hop} / 5',
    'result.made': '滑走路に着陸',
    'result.trailer': 'トレーラー',
    'result.landed': '着地',
    'result.outs': '場外 {n} 回',
    'result.charge': 'モーター残り {s} 秒',
    'result.noMotor': 'モーターなし',
    'result.total': '区間ごとの記録',
    'result.sum': '飛行 {time} · 場外 {outs} 回 · トレーラー {trailer} 回',
    'result.withMotor': 'モーターを積んだまま着いた。',
    'result.withoutMotor': 'モーターなしで着いた。',
    'coach.goal': '操作を 1 つずつ試す({n}/4)',
    'coach.up': '機首を上げる: + (か W)。迎角 α は指令を追う: α {alpha}° → {cmd}°。',
    'coach.down': '機首を下げる: − (か S)。α {alpha}° → {cmd}°。',
    'coach.motor': 'モーター 100% (か R): モーターで上る。',
    'coach.glide': 'モーター 0% (か F): 滑空に戻る。',
    'coach.doneGoal': '4 つの操作を 1 回ずつ使った。',
    'coach.done': 'あとは滑走路へ静かに着陸: 沈下 2 m/s 未満。',
    'demo.lock': '操作ロック · 実演中',
    'demo.flying': '実演は自動で飛ぶ: 迎角 4°・モーター停止。操作はロックされている。',
    'demo.landed': '今のは実演で、あなたの着陸ではない。「Fly again」で自分で飛ぶ。',
    'demo.status': '実演の着陸 · 滑走路の上',
    'first.title': 'この区間で初めて',
    'first.ok': 'わかった',
    'first.approach':
      '必要な滑空比 / 今の滑空比: 滑走路に届くのに要る滑空と、今している滑空の比べ。要る方が急なら LOW。',
    'first.battery':
      '電池 {s} 秒ぶんのモーター: モーター 100% で上る。尽きたら終わり、やり直しでも充電されない。',
    'first.wind': '向かい風 {w} m/s: 空気ごと後ろへ流され、要る滑空が急になる。',
    'first.sink': '下降気流 {a} m/s: 空気ごと沈み、高度が早く減る。',
    'first.nomotor': 'ここからモーターなし: 上る手段は無い。まず高度、それから滑走路。',
    'first.strip': '滑走路 {len} m(最初は 600 m): 止まる余裕が少ない。',
    'first.choice': '選択: この先の区間が変わる。勝手には決めない — 読んでから選ぶ。',
    'plab.title': 'この実験室の読み方',
    'plab.model':
      '2 つ目のモデル: 姿勢角とピッチ角速度を持つ剛体。上の飛行は質点のモデルで、2 つは混ぜない。',
    'plab.margin': '重心の位置(静安定余裕)を動かす。',
    'plab.step': '昇降舵をステップで切る。',
    'plab.read': '真ん中の図を最後まで読む: 時間 t [s] に対する迎角 α [°] とピッチ角速度 q [°/s]。',
    'plab.kick': '機首を蹴り、右の図の固有値と比べる。',
    'coach.skip': '練習を飛ばす',
    'howto.open': '遊び方',
    'howto.title': '遊び方',
    'howto.nose':
      '機首: + / W で上げ、− / S で下げる。決めるのは迎角 α で、α は 1 秒ほどかけて追う。',
    'howto.motor':
      'モーター: モーター 100% / R で電池のある間上る。モーター 0% / F で滑空。P で一時停止、M で音楽を消す。',
    'howto.land': '着陸: 黄土色の滑走路に、沈下 2 m/s 未満で接地する。',
    'howto.ferry':
      '最後のフェリー: 5 区間。隅の計器が滑走路・電池・LOW(要る滑空が今の滑空より急)を示す。',
    'howto.demo': '実験は操作をロックして自動で飛ぶ。あなたの着陸ではない。',
    'howto.pitch':
      'pitch laboratory: 別の剛体のモデル。重心を動かし、昇降舵を切り、時間に対する α と q を読む。',
    'howto.note': 'ここでは何も保存しない。新しいページでは練習がまた始まる。',
    'howto.practice': '操作の練習をもう一度',
    'howto.close': '閉じる',
  },
};

/** @param {string | null | undefined} value */
export const asLang = (value) => (value === 'ja' || value === 'en' ? value : null);

/**
 * The first language: ?lang=ja|en wins, otherwise the browser's first language.
 * @param {string} search location.search
 * @param {readonly string[]} languages navigator.languages
 * @returns {Lang}
 */
export function firstLang(search, languages) {
  const asked = asLang(new URLSearchParams(search).get('lang'));
  if (asked) return asked;
  return String(languages[0] ?? 'en')
    .toLowerCase()
    .startsWith('ja')
    ? 'ja'
    : 'en';
}

/** @type {Lang} */
let current = 'en';
/** @type {Set<(lang: Lang) => void>} */
const listeners = new Set();

export const lang = () => current;

/**
 * The text for a key in the current language, then English, then the key itself (so a missing
 * key is visible instead of blank). {name} is replaced from vars.
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 */
export function t(key, vars = {}) {
  const text = DICT[current][key] ?? DICT.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/**
 * Keys that the English table has and the given language lacks: the untranslated text.
 * @param {Lang} target
 */
export const missing = (target) => Object.keys(DICT.en).filter((key) => !(key in DICT[target]));

/**
 * Writes every [data-i18n] text and [data-i18n-label] aria-label under root.
 * @param {ParentNode} root
 */
export function applyStatic(root) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  }
  for (const el of root.querySelectorAll('[data-i18n-label]')) {
    const key = el.getAttribute('data-i18n-label');
    if (key) el.setAttribute('aria-label', t(key));
  }
}

/** @param {(lang: Lang) => void} listener called after every switch */
export const onLang = (listener) => listeners.add(listener);

/**
 * Switches the page language: html lang, the static words, then the listeners redraw their own.
 * @param {Lang} next
 */
export function setLang(next) {
  current = next;
  document.documentElement.lang = next;
  applyStatic(document);
  for (const listener of listeners) listener(next);
}
