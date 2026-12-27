// Compares the numbers and button names on the how-to-play page (web/help_text.mjs) with the game's sources.
// Run: node scripts/help-check.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
/** @param {string} file */
const read = (file) => readFileSync(join(root, file), 'utf8');
/** @param {string} name */
const constant = (name) => {
  const found = read('src/ferry.c').match(new RegExp(`#define ${name}[\\s\\\\]+([0-9.]+)`));
  assert(found, `src/ferry.c has no ${name}`);
  return String(Number(found[1]));
};

(async () => {
  const { text, icons } = await import('../web/help_text.mjs');
  const words = read('web/i18n.mjs');
  const tries = constant('TRAILER_AFTER');
  assert(
    text.ja.lose.some((line) => line.includes(`${tries} 回`)),
    `ja: ${tries} misses`,
  );
  assert(
    text.en.lose.some((line) => line.includes(`${tries} misses`)),
    `en: ${tries} misses`,
  );
  const sink = read('src/flight.c').match(/sink < ([0-9.]+)/);
  assert(sink, 'src/flight.c has no landing limit');
  for (const lang of /** @type {const} */ (['ja', 'en'])) {
    assert(
      JSON.stringify(text[lang].unique).includes(`${Number(sink[1])} m/s`),
      `${lang}: a landing sinks less than ${sink[1]} m/s`,
    );
    assert.equal(text[lang].loop.length, icons.length, `${lang}: one picture per step`);
  }
  assert.match(read('src/ferry.h'), /F_HOPS = 5/, 'the page says five hops');
  // Every button and label the page names must exist under that name in the dictionary.
  for (const name of [
    '最後のフェリーを飛ぶ',
    '次',
    '+ 機首',
    '− 機首',
    'モーター 100%',
    'モーター 0%',
    '電池',
    'Fly the last ferry',
    'NEXT',
    '+ Nose',
    '− Nose',
    'Motor 100%',
    'Motor 0%',
    'BATTERY',
  ])
    assert(words.includes(`'${name}'`), `no button or label is called ${name}`);
  console.log('PASS help page matches the game');
})();
