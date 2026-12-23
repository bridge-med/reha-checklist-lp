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
    answers: { 'slot-1': 'part', 'slot-2': 'no', 'unit-4': 'no', 'slot-4': 'unknown', 'unit-1': 'yes', 'unit-3': 'no' },
    ratings: {
      'slot-1': { impact: 3, ease: 2 }, 'slot-2': { impact: 2, ease: 3 }, 'unit-4': { impact: 3, ease: 3 },
      'slot-4': { impact: 3, ease: 2 }, 'unit-1': { impact: 3, ease: 3 }, 'unit-3': { impact: 3 },
    },
  });
  assert.deepEqual(L.ranked(current).map((i) => i.id), ['unit-4', 'slot-4', 'slot-1', 'slot-2']);
  assert.equal(L.top3(current).length, 3);
});

test('次の点検に引き継ぐのは担当だけ。取り消すと元に戻る', () => {
  const s = state({ date: '2026-10-01', answers: { 'slot-1': 'no' }, ratings: { 'slot-1': { impact: 3, ease: 3 } }, plans: { 'slot-1': { owner: 'A', due: '2026-11-01', value: '12', memo: 'm' } }, picks: ['slot-1'] });
  const n = L.startNextRound(s, '2026-12-22');
  assert.equal(n.history[0].date, '2026-10-01');
  assert.deepEqual(n.current, { date: '', answers: {}, ratings: {}, plans: { 'slot-1': { owner: 'A', due: '', value: '', memo: '' } } });
  assert.equal(L.previousNote(n.history[0], 'slot-1'), 'いまの値 12／期限 2026/11/1(日)／メモ m');
  assert.deepEqual(L.undoNextRound(n).current, s.current);
  n.current.answers['slot-1'] = 'yes';
  assert.equal(L.undoNextRound(n), n);
  assert.equal(L.startNextRound(L.emptyState()).history.length, 0);
});

test('同点の件数と、手で選んだ上位', () => {
  const ids = ['slot-1', 'slot-2', 'slot-4', 'unit-1', 'unit-3'];
  const s = state({ answers: Object.fromEntries(ids.map((i) => [i, 'no'])), ratings: Object.fromEntries(ids.map((i) => [i, { impact: 2, ease: 2 }])) });
  assert.equal(L.tiedOut(s.current), 2);
  let r = L.togglePick(s.current, 'unit-3');
  assert.deepEqual(L.top3(r).map((i) => i.id), ['slot-1', 'slot-2', 'slot-4'], '3件ある間は足せない');
  r = L.togglePick(L.togglePick(r, 'slot-1'), 'unit-3');
  assert.deepEqual(L.top3(r).map((i) => i.id), ['slot-2', 'slot-4', 'unit-3']);
  assert.equal(L.tiedOut(r), 0);
  s.current = r;
  assert.ok(L.toText(s).includes('手で選んだ'));
  assert.deepEqual(L.parseState(JSON.stringify(s)).current.picks, r.picks);
});

test('安全の「できていない」「わからない」は先に確かめる。途中の点検は冒頭に書く', () => {
  const s = state({ answers: { 'safety-1': 'no', 'safety-2': 'part', 'safety-3': 'unknown' } });
  assert.deepEqual(L.safetyFirst(s.current).map((i) => i.id), ['safety-1', 'safety-3']);
  assert.ok(L.toText(s).startsWith(`途中の点検(未回答 ${L.ALL_ITEMS.length - 3})`));
  assert.ok(L.toText(s).includes('先に確かめる'));
});

test('無くなった項目の回答を含む保存データも読める。長い文は切らない', () => {
  const s = L.parseState(JSON.stringify({ version: 1, history: [], current: { date: '2026-12-22', answers: { 'slot-3': 'no', 'unit-2': 'part', 'slot-1': 'yes' }, plans: { 'slot-1': { owner: 'x'.repeat(900) } } } }));
  assert.equal(s.current.answers['unit-2'], 'part');
  assert.equal(s.current.plans['slot-1'].owner.length, 900);
  assert.equal(L.answeredCount(s.current), 1);
});

test('比較は両方で答えて変わった項目だけ', () => {
  const prev = { ...L.emptyRound(), answers: { 'slot-1': 'no', 'slot-2': 'yes', 'slot-4': 'yes', 'unit-1': 'no', 'unit-4': 'unknown' } };
  const cur = { ...L.emptyRound(), answers: { 'slot-1': 'part', 'slot-2': 'no', 'slot-4': 'yes', 'unit-4': 'yes' } };
  assert.deepEqual(L.compare(prev, cur).map((c) => [c.id, c.kind]), [['slot-1', 'better'], ['slot-2', 'worse'], ['unit-4', 'other']]);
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
  assert.ok(csv.includes('"次の一歩","確かめる数字"'));
  assert.ok(csv.includes(`"'=1+1"`) && csv.includes(`"'-3"`) && csv.includes('"a""b,c"'));
});

test('文章は上位の次の一歩と前回からの変化を含む', () => {
  const s = state({ date: '2026-12-22', answers: { 'slot-1': 'yes', 'slot-4': 'no' }, ratings: { 'slot-4': { impact: 3, ease: 3 } } });
  s.history = [{ ...L.emptyRound(), date: '2026-10-01', answers: { 'slot-1': 'no' } }];
  const t = L.toText(s);
  assert.ok(t.includes('次の一歩') && t.includes('できていない → できている') && t.includes('判定するものではありません'));
});

test('施設・部門と点検した人は報告に載り、前の形のデータも読める。安全の項目にも担当と期限が付く', () => {
  const old = L.parseState(JSON.stringify({ version: 1, history: [], current: { date: '2026-12-22', answers: { 'safety-1': 'no', 'slot-1': 'yes' } } }));
  assert.equal('org' in old || 'by' in old, false);
  assert.doesNotMatch(L.toText(old), /施設・部門|点検した人/);
  const s = { ...old, org: '架空まち整形外科 リハ科', by: '架空 花子' };
  s.current.plans['safety-1'] = { owner: '看護師長', due: '2027-01-15', value: '', memo: '' };
  const text = L.toText(L.parseState(JSON.stringify(s)));
  assert.match(text, /リハ部門の点検\(点検日 2026\/12\/22\(火\)\)\n施設・部門:架空まち整形外科 リハ科\n点検した人:架空 花子/);
  assert.match(text, /■ 先に確かめる\(安全\)\n・急変.+担当:看護師長／期限:2027\/1\/15\(金\)/);
  const [head, first] = L.toCSV(s).replace('\ufeff', '').split('\r\n');
  assert.match(head, /"施設・部門","点検した人"$/);
  assert.match(first, /"架空まち整形外科 リハ科","架空 花子"$/);
  assert.equal(L.startNextRound(s, '2026-12-22').org, '架空まち整形外科 リハ科');
});
