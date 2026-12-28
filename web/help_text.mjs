// Words and pictures of the how-to-play page. The numbers come from src/ferry.c and src/flight.c (scripts/help-check.cjs compares them).
const PLANE = '#f4ead2';
const STRIP = '#d79a45';
const WORDS = '#e8f1ee';
const AIR = '#8fd0dc';
const ground = `<path d="M4 35h56" stroke="${WORDS}" stroke-width="1.5"/>`;
const strip = `<rect x="40" y="33" width="20" height="4" fill="${STRIP}"/>`;
/** @param {number} x @param {number} y @param {number} turn */
const plane = (x, y, turn) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M10 0L-9-3-13-8h-3l2 9 23 2z" fill="${PLANE}"/><path d="M-3 0h9" stroke="${STRIP}" stroke-width="2.5"/></g>`;

export const icons = [
  `<rect x="8" y="7" width="48" height="17" rx="4" fill="none" stroke="${WORDS}" stroke-width="2"/><path d="M14 13h36M14 18h24" stroke="${WORDS}" stroke-width="2"/><rect x="14" y="28" width="36" height="8" rx="3" fill="${STRIP}"/>`,
  `${ground}${strip}${plane(20, 14, 8)}<path d="M28 18l18 12" stroke="${AIR}" stroke-width="2" stroke-dasharray="4 3"/>`,
  `${ground}${plane(22, 22, -18)}<path d="M36 26V8M31 13l5-5 5 5" fill="none" stroke="${AIR}" stroke-width="2.5"/><rect x="48" y="10" width="9" height="16" rx="2" fill="none" stroke="${WORDS}" stroke-width="2"/><rect x="50" y="16" width="5" height="8" fill="${STRIP}"/>`,
  `${ground}${strip}${plane(30, 22, -4)}<path d="M40 25l8 6" stroke="${AIR}" stroke-width="2"/>`,
  `${ground}${strip}${plane(50, 28, 0)}<path d="M12 18l6 7 12-14" fill="none" stroke="${AIR}" stroke-width="3"/>`,
];

export const text = {
  ja: {
    goal: [
      '小さな飛行機を滑空させ、黄土色の滑走路へそっと降ろす。',
      '物語「最後のフェリー」では、谷の 5 つの区間を飛ぶ。機体を海辺の買い手へ届ける。',
    ],
    first: [
      '「最後のフェリーを飛ぶ」を押し、話を読んで答えを押す。',
      '画面の上の「次」に、今やる事が出る。まずはその通りに操作する。',
      '「LOW」と出たら「モーター 100%」で上る。消えたら「モーター 0%」に戻す。',
    ],
    loop: [
      '話を読み、答えを押す',
      '機首を 4° ほどに保って滑空する',
      '高さが足りなければ、モーターで上る',
      '滑走路が近づいたら、モーターを止める',
      'ゆっくり降りて接地し、次の区間へ',
    ],
    controls: [
      ['機首を上げる・下げる', 'W・S', '「+ 機首」「− 機首」'],
      ['モーターを強く・弱く', 'R・F', '「モーター 100%」「モーター 0%」'],
      ['一時停止・再開', 'P', '操作の欄の大きなボタン'],
      ['音楽を消す・流す', 'M', '右上の「♪」(横向きでは出ない)'],
    ],
    lose: [
      'ゲームオーバーは無い。滑走路の外に降りるか、速く落ちすぎると、同じ区間をもう一度飛ぶ。',
      'やり直しても、使った電池は戻らない。',
      '同じ区間で 3 回失敗すると、車が次の滑走路まで運んでくれる。',
      '飛行は保存しない。頁を閉じると最初からになる。残るのは記録だけ。',
    ],
    unique: [
      ['滑空', 'モーターを使わずに、少しずつ下りながら進む事。'],
      ['LOW', '今の高さでは滑走路に届かない、という知らせ。'],
      ['沈下', '1 秒に何 m 下りているか。2 m/s より小さければ、着陸できる。'],
      ['失速', '機首を上げすぎて、翼が機体を支えられなくなる事。機首を下げると直る。'],
      ['電池', 'モーターを回せる残りの秒数。'],
    ],
  },
  en: {
    goal: [
      'Glide a small plane down and set it gently on the ochre strip.',
      'The story, The Last Ferry, has five hops down the valley. Hand the plane to its buyer on the coast.',
    ],
    first: [
      'Press Fly the last ferry, read the talk and press an answer.',
      'NEXT at the top of the view tells you what to do now. Start by following it.',
      'When LOW appears, press Motor 100% to climb. When it clears, go back to Motor 0%.',
    ],
    loop: [
      'Read the talk and press an answer',
      'Hold the nose near 4° and glide',
      'Too low? Climb on the motor',
      'Near the strip, stop the motor',
      'Touch down slowly and the next hop begins',
    ],
    controls: [
      ['Nose up or down', 'W or S', '+ Nose or − Nose'],
      ['More or less motor', 'R or F', 'Motor 100% or Motor 0%'],
      ['Pause or resume', 'P', 'The large button under the controls'],
      ['Music on or off', 'M', '♪ at the top right (not shown sideways)'],
    ],
    lose: [
      'There is no game over. Land off the strip or come down too fast, and you fly the same hop again.',
      'Trying again does not refill the battery.',
      'After 3 misses on one hop, a trailer takes the plane on to the strip.',
      'The flight is not saved: closing the page starts over. Only your Records stay.',
    ],
    unique: [
      ['Glide', 'Moving forward without the motor, losing a little height all the way.'],
      ['LOW', 'You will not reach the strip from this height.'],
      ['Sink', 'How many metres you come down each second. Under 2 m/s is a landing.'],
      [
        'Stall',
        'The nose is too high and the wing stops holding you up. Lower the nose to recover.',
      ],
      ['Battery', 'How many seconds of motor are left.'],
    ],
  },
};
