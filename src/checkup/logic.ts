import { ALL_ITEMS, AREAS } from './items.ts';

export const STORAGE_KEY = 'reha-checklist:v1';
export const VERSION = 1;

export const ANSWERS = ['yes', 'part', 'no', 'na', 'unknown'] as const;
export type Answer = (typeof ANSWERS)[number];
export const ANSWER_LABEL: Record<Answer, string> = { yes: 'できている', part: '一部', no: 'できていない', na: '対象外', unknown: 'わからない' };
export const IMPACT_LABEL = { 3: '大きい', 2: '中くらい', 1: '小さい' } as const;
export const EASE_LABEL = { 3: 'すぐできる', 2: '少し準備', 1: '時間がかかる' } as const;
export type Level = 1 | 2 | 3;

export interface Rating { impact?: Level; ease?: Level }
export interface Plan { owner: string; due: string; value: string; memo: string }
export interface Round {
  date: string;
  answers: Record<string, Answer>;
  ratings: Record<string, Rating>;
  plans: Record<string, Plan>;
}
export interface State { version: 1; current: Round; history: Round[] }

export const emptyRound = (): Round => ({ date: '', answers: {}, ratings: {}, plans: {} });
export const emptyState = (): State => ({ version: VERSION, current: emptyRound(), history: [] });
export const emptyPlan = (): Plan => ({ owner: '', due: '', value: '', memo: '' });

export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export const isCandidate = (a: Answer | undefined) => a === 'no' || a === 'part' || a === 'unknown';
export const candidates = (r: Round) => ALL_ITEMS.filter((i) => isCandidate(r.answers[i.id]));
export const answeredCount = (r: Round) => ALL_ITEMS.filter((i) => r.answers[i.id]).length;

export function counts(r: Round): Record<Answer | 'none', number> {
  const c = { yes: 0, part: 0, no: 0, na: 0, unknown: 0, none: 0 };
  for (const i of ALL_ITEMS) c[r.answers[i.id] ?? 'none'] += 1;
  return c;
}

const ANSWER_WEIGHT: Record<string, number> = { no: 3, unknown: 2, part: 1 };

/** 直す順。大きさ×しやすさ。同じなら大きさ、次に回答(できていない→わからない→一部)、次に項目の順 */
export function ranked(r: Round) {
  return candidates(r)
    .flatMap((i, order) => {
      const { impact, ease } = r.ratings[i.id] ?? {};
      return impact && ease ? [{ ...i, order, impact, ease, score: impact * ease }] : [];
    })
    .sort((a, b) => b.score - a.score || b.impact - a.impact || ANSWER_WEIGHT[r.answers[b.id]] - ANSWER_WEIGHT[r.answers[a.id]] || a.order - b.order);
}
export const top3 = (r: Round) => ranked(r).slice(0, 3);

export interface Change { id: string; area: string; q: string; from?: Answer; to?: Answer; kind: 'better' | 'worse' | 'other' }
const LADDER: Partial<Record<Answer, number>> = { no: 0, part: 1, yes: 2 };

/** 前回と今回の両方で答えた項目のうち、答えが変わったもの */
export function compare(prev: Round, cur: Round): Change[] {
  return ALL_ITEMS.flatMap((i) => {
    const from = prev.answers[i.id];
    const to = cur.answers[i.id];
    if (!from || !to || from === to) return [];
    const a = LADDER[from];
    const b = LADDER[to];
    const kind = a === undefined || b === undefined ? 'other' : b > a ? 'better' : 'worse';
    return [{ id: i.id, area: i.area, q: i.q, from, to, kind } as Change];
  });
}
export const previous = (s: State): Round | undefined => s.history[s.history.length - 1];

/** 今回を履歴に移して次の点検を始める。回答は空にし、大きさ・しやすさと担当などは引き継ぐ */
export function startNextRound(s: State, now = today()): State {
  if (answeredCount(s.current) === 0) return s;
  const done = { ...s.current, date: s.current.date || now };
  return {
    ...s,
    history: [...s.history, done],
    current: { date: '', answers: {}, ratings: structuredClone(done.ratings), plans: structuredClone(done.plans) },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 500) : '');
const level = (v: unknown): Level | undefined => (v === 1 || v === 2 || v === 3 ? v : undefined);
const dateStr = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

function readRound(v: unknown): Round {
  if (!isObj(v) || !isObj(v.answers)) throw new Error('回答の形が違います');
  const round = emptyRound();
  round.date = dateStr(v.date);
  // 知らない id も残す(項目を入れ替えた版で読んでも回答を消さない)
  for (const [id, a] of Object.entries(v.answers)) if (ANSWERS.includes(a as Answer)) round.answers[id] = a as Answer;
  for (const [id, x] of Object.entries(isObj(v.ratings) ? v.ratings : {})) {
    if (isObj(x)) round.ratings[id] = { impact: level(x.impact), ease: level(x.ease) };
  }
  for (const [id, x] of Object.entries(isObj(v.plans) ? v.plans : {})) {
    if (isObj(x)) round.plans[id] = { owner: str(x.owner), due: dateStr(x.due), value: str(x.value), memo: str(x.memo) };
  }
  return round;
}

/** 保存データと書き出したファイルの読み込み。読めなければ例外(呼び出し側は元のデータを消さない) */
export function parseState(text: string): State {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw new Error('JSON として読めません');
  }
  if (!isObj(v) || typeof v.version !== 'number') throw new Error('この点検のデータではありません');
  if (v.version !== VERSION) throw new Error('新しい版で保存されたデータです');
  if (!Array.isArray(v.history)) throw new Error('この点検のデータではありません');
  return { version: VERSION, current: readRound(v.current), history: v.history.map(readRound) };
}

const planOf = (r: Round, id: string) => r.plans[id] ?? emptyPlan();

/** 表計算ソフトで式として実行されないように、先頭が = + - @ の値には ' を付ける */
function cell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCSV(s: State): string {
  const prev = previous(s);
  const r = s.current;
  const rank = new Map(ranked(r).map((i, n) => [i.id, n + 1]));
  const head = ['点検日', '領域', '確かめる問い', '回答', '前回の回答', '困りごとの大きさ', '着手のしやすさ', '直す順', '担当', '期限', 'いまの値', 'メモ'];
  const rows = ALL_ITEMS.map((i) => {
    const a = r.answers[i.id];
    const p = planOf(r, i.id);
    const x = r.ratings[i.id] ?? {};
    const c = isCandidate(a);
    const b = prev?.answers[i.id];
    return [r.date, i.area, i.q, a ? ANSWER_LABEL[a] : '未回答', b ? ANSWER_LABEL[b] : '',
      c && x.impact ? IMPACT_LABEL[x.impact] : '', c && x.ease ? EASE_LABEL[x.ease] : '', rank.get(i.id) ?? '',
      p.owner, p.due, p.value, p.memo];
  });
  return '﻿' + [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export const countLine = (r: Round) => {
  const c = counts(r);
  return `できている ${c.yes} / 一部 ${c.part} / できていない ${c.no} / わからない ${c.unknown} / 対象外 ${c.na} / 未回答 ${c.none}`;
};

export function toText(s: State): string {
  const r = s.current;
  const prev = previous(s);
  const out = [`リハ部門の点検(点検日 ${r.date || '未入力'})`, countLine(r), '', '■ 直す順の上位'];
  const top = top3(r);
  if (!top.length) out.push('まだ決めていません');
  top.forEach((i, n) => {
    const p = planOf(r, i.id);
    out.push(`${n + 1}. ${i.area}:${i.q}(${ANSWER_LABEL[r.answers[i.id]]})`,
      `   次の一歩:${i.next}`, `   確かめる数字:${i.measure}${p.value ? `(いまの値 ${p.value})` : ''}`,
      `   相談先:${i.who}`, `   担当:${p.owner || '未定'} / 期限:${p.due || '未定'}`);
    if (p.memo) out.push(`   メモ:${p.memo}`);
  });
  for (const a of ['no', 'unknown', 'part'] as const) {
    const list = ALL_ITEMS.filter((i) => r.answers[i.id] === a && !top.some((t) => t.id === i.id));
    if (list.length) out.push('', `■ そのほかの「${ANSWER_LABEL[a]}」`, ...list.map((i) => `・${i.area}:${i.q}`));
  }
  if (prev) {
    const ch = compare(prev, r);
    out.push('', `■ 前回(${prev.date})から変わった項目`);
    if (!ch.length) out.push('両方で答えた項目に、変化はありません');
    out.push(...ch.map((c) => `・${c.area}:${c.q} ${ANSWER_LABEL[c.from!]} → ${ANSWER_LABEL[c.to!]}`));
  }
  out.push('', '自己点検の控えです。施設基準の適合や算定の可否を判定するものではありません。');
  return out.join('\n');
}

export { ALL_ITEMS, AREAS };
