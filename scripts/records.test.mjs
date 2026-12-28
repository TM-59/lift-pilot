// The records rules (web/records.mjs): percent, clues, storage and the title stage, without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DICT, missing } from '../web/i18n.mjs';
import * as R from '../web/records.mjs';

const full = () =>
  R.parse(JSON.stringify({ v: 1, open: R.ITEMS.map((i) => i.id), shown: [], far: 5 }));
/** @param {string} kind @param {number} [outs] */
const flown = (kind, outs = 0) => ({ kind, outs });

test('a new record is 0%, everything is 100%, any one left out is below 100%', () => {
  assert.equal(R.tally(R.parse(null)).percent, 0);
  assert.equal(R.tally(full()).percent, 100);
  for (const { id } of R.ITEMS) {
    const s = full();
    s.open.delete(id);
    assert.ok(R.tally(s).percent < 100, id);
  }
  const parts = R.SHELVES.map((shelf) => R.tally(full(), shelf).all);
  assert.equal(
    parts.reduce((a, b) => a + b, 0),
    R.ITEMS.length,
  );
});

test('hops open the strips; the trailer moves the title on but opens no strip', () => {
  const s = R.parse(null);
  const log = [flown('trailer', 3)];
  R.hop(s, log);
  assert.equal(R.stage(s), 1);
  assert.equal(R.tally(s).open, 0);
  for (const kind of ['made', 'landed', 'made', 'made']) {
    log.push(flown(kind));
    R.hop(s, log);
  }
  assert.equal(R.stage(s), 5);
  assert.deepEqual([...s.open].sort(), ['feat.clean', 'strip.2', 'strip.3', 'strip.4', 'strip.5']);
  // Flying it again from the start never takes the title back.
  R.hop(s, [flown('made', 1)]);
  assert.equal(R.stage(s), 5);
  assert.ok(s.open.has('strip.1'));
});

test('the whole ferry: her own wings with outlandings, and without one', () => {
  const s = R.parse(null);
  R.hop(
    s,
    [1, 0, 0, 2, 0].map((outs) => flown('made', outs)),
  );
  assert.ok(s.open.has('feat.wings') && !s.open.has('feat.whole'));
  R.hop(
    s,
    [0, 0, 0, 0, 0].map((outs) => flown('made', outs)),
  );
  assert.ok(s.open.has('feat.whole'));
});

test('a closed card carries a clue only, and every word is in both languages', () => {
  assert.deepEqual(missing('ja'), []);
  for (const shelf of R.SHELVES) {
    for (const c of R.cards(R.parse(null), shelf))
      assert.deepEqual(Object.keys(c).sort(), ['clue', 'open', 'shelf']);
    for (const language of /** @type {const} */ (['en', 'ja'])) {
      for (const c of R.cards(R.parse(null), shelf))
        if (!c.open) assert.ok(DICT[language][c.clue], c.clue);
      for (const c of R.cards(full(), shelf))
        if (c.open)
          for (const part of ['name', 'note'])
            assert.ok(DICT[language][`rec.${c.id}.${part}`], c.id);
    }
  }
});

test('broken values and unknown names are dropped; writing and reading keeps the rest', () => {
  assert.equal(R.parse('{').open.size, 0);
  const s = R.parse('{"v":1,"open":["x",3,"strip.1"],"far":99}');
  assert.equal(s.open.size, 1);
  assert.equal(s.far, 5);
  assert.equal(R.add(s, 'nothing'), false);
  assert.equal(R.text(R.parse(R.text(s))), R.text(s));
});
