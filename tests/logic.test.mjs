import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const out = await build({ entryPoints: [new URL('../src/checkup/logic.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false });
const L = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
const state = (current) => ({ ...L.emptyState(), current: { ...L.emptyRound(), ...current } });

test('項目は25〜35、id は重複せず、各欄がある', () => {
  assert.ok(L.ALL_ITEMS.length >= 25 && L.ALL_ITEMS.length <= 35);
  assert.equal(new Set(L.ALL_ITEMS.map((i) => i.id)).size, L.ALL_ITEMS.length);
  for (const i of L.ALL_ITEMS) for (const k of ['q', 'look', 'next', 'measure', 'who']) assert.ok(i[k], `${i.id} ${k}`);
});

test('直す順は大きさ×しやすさ。同点は大きさ、次に回答', () => {
  const { current } = state({
    answers: { 'slot-1': 'part', 'slot-2': 'no', 'slot-3': 'no', 'slot-4': 'unknown', 'unit-1': 'yes', 'unit-2': 'no' },
    ratings: {
      'slot-1': { impact: 3, ease: 2 }, 'slot-2': { impact: 2, ease: 3 }, 'slot-3': { impact: 3, ease: 3 },
      'slot-4': { impact: 3, ease: 2 }, 'unit-1': { impact: 3, ease: 3 }, 'unit-2': { impact: 3 },
    },
  });
  assert.deepEqual(L.ranked(current).map((i) => i.id), ['slot-3', 'slot-4', 'slot-1', 'slot-2']);
  assert.equal(L.top3(current).length, 3);
});

test('次の点検は回答を空にし、前回を残し、担当を引き継ぐ', () => {
  const s = state({ date: '2026-10-01', answers: { 'slot-1': 'no' }, plans: { 'slot-1': { owner: 'A', due: '', value: '', memo: '' } } });
  const n = L.startNextRound(s, '2026-12-22');
  assert.equal(n.history[0].date, '2026-10-01');
  assert.deepEqual(n.current.answers, {});
  assert.equal(n.current.plans['slot-1'].owner, 'A');
  assert.equal(L.startNextRound(L.emptyState()).history.length, 0);
});

test('比較は両方で答えて変わった項目だけ', () => {
  const prev = { ...L.emptyRound(), answers: { 'slot-1': 'no', 'slot-2': 'yes', 'slot-3': 'unknown', 'slot-4': 'yes', 'unit-1': 'no' } };
  const cur = { ...L.emptyRound(), answers: { 'slot-1': 'part', 'slot-2': 'no', 'slot-3': 'yes', 'slot-4': 'yes' } };
  assert.deepEqual(L.compare(prev, cur).map((c) => [c.id, c.kind]), [['slot-1', 'better'], ['slot-2', 'worse'], ['slot-3', 'other']]);
});

test('書き出した内容を読み戻せる。知らない id も残す', () => {
  const s = state({ date: '2026-12-22', answers: { 'slot-1': 'no', 'future-1': 'yes' }, ratings: { 'slot-1': { impact: 3, ease: 1 } }, plans: { 'slot-1': { owner: 'A', due: '2027-01-31', value: '12', memo: 'm' } } });
  s.history = [s.current];
  assert.deepEqual(L.parseState(JSON.stringify(s)), s);
});

test('読めないデータは例外。不正な値は取り込まない', () => {
  for (const t of ['', '{', '[]', '{"version":2,"current":{"answers":{}},"history":[]}', '{"version":1,"history":[]}', '{"version":1,"current":{"answers":{}}}']) {
    assert.throws(() => L.parseState(t), undefined, t);
  }
  const s = L.parseState('{"version":1,"history":[],"current":{"date":"x","answers":{"slot-1":"maybe"},"ratings":{"slot-1":{"impact":9}}}}');
  assert.deepEqual(s.current.answers, {});
  assert.equal(s.current.date, '');
  assert.equal(s.current.ratings['slot-1'].impact, undefined);
});

test('CSV は全項目を出し、式になる値を無害化し、引用符を重ねる', () => {
  const s = state({ answers: { 'slot-1': 'no' }, plans: { 'slot-1': { owner: '=1+1', due: '', value: '-3', memo: 'a"b,c' } } });
  const csv = L.toCSV(s);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.trim().split('\r\n').length, L.ALL_ITEMS.length + 1);
  assert.ok(csv.includes(`"'=1+1"`) && csv.includes(`"'-3"`) && csv.includes('"a""b,c"'));
});

test('文章は上位の次の一歩と前回からの変化を含む', () => {
  const s = state({ date: '2026-12-22', answers: { 'slot-1': 'yes', 'slot-4': 'no' }, ratings: { 'slot-4': { impact: 3, ease: 3 } } });
  s.history = [{ ...L.emptyRound(), date: '2026-10-01', answers: { 'slot-1': 'no' } }];
  const t = L.toText(s);
  assert.ok(t.includes('次の一歩') && t.includes('できていない → できている') && t.includes('判定するものではありません'));
});
