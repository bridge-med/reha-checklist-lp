import {
  ANSWER_LABEL, EASE_LABEL, IMPACT_LABEL, compare, countLine, counts, emptyPlan, previous, ranked, top3, ALL_ITEMS, AREAS,
  type Plan, type Round, type State,
} from './logic';

type OnPlan = (id: string, patch: Partial<Plan>) => void;

export function TopList({ round, onPlan }: { round: Round; onPlan?: OnPlan }) {
  const top = top3(round);
  if (!top.length) {
    return <p className="note">「直す順」で大きさとしやすさを選ぶと、ここに上位3つが出ます。</p>;
  }
  return (
    <ol className="top-list">
      {top.map((i, n) => {
        const p = round.plans[i.id] ?? emptyPlan();
        return (
          <li key={i.id}>
            <span className="rank" aria-hidden="true">{n + 1}</span>
            <div className="min-w-0">
              <p className="meta">{i.area}・{ANSWER_LABEL[round.answers[i.id]]}・大きさ {IMPACT_LABEL[i.impact]} × {EASE_LABEL[i.ease]}</p>
              <p className="font-bold">{i.q}</p>
              <dl className="facts">
                <dt>次の一歩</dt><dd>{i.next}</dd>
                <dt>確かめる数字</dt><dd>{i.measure}</dd>
                <dt>相談先</dt><dd>{i.who}</dd>
              </dl>
              {onPlan ? (
                <div className="plan no-print">
                  <label>担当<input className="field" value={p.owner} onChange={(e) => onPlan(i.id, { owner: e.target.value })} /></label>
                  <label>期限<input className="field" type="date" value={p.due} onChange={(e) => onPlan(i.id, { due: e.target.value })} /></label>
                  <label>いまの値<input className="field" value={p.value} onChange={(e) => onPlan(i.id, { value: e.target.value })} /></label>
                  <label>メモ<input className="field" value={p.memo} onChange={(e) => onPlan(i.id, { memo: e.target.value })} /></label>
                </div>
              ) : null}
              <p className={`plan-text ${onPlan ? 'print-only' : ''}`}>
                担当:{p.owner || '未定'}／期限:{p.due || '未定'}
                {p.value ? `／いまの値 ${p.value}` : ''}{p.memo ? `／メモ ${p.memo}` : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function Report({ state, onPlan }: { state: State; onPlan?: OnPlan }) {
  const r = state.current;
  const prev = previous(state);
  const changes = prev ? compare(prev, r) : [];
  const topIds = new Set(top3(r).map((i) => i.id));
  const order = new Map(ranked(r).map((i, n) => [i.id, n]));
  const rest = ALL_ITEMS.filter((i) => ['no', 'part', 'unknown'].includes(r.answers[i.id]) && !topIds.has(i.id))
    .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  return (
    <div className="report">
      <h3 className="report-title">リハ部門の点検<span>点検日 {r.date || '未入力'}</span></h3>
      <p className="meta">{countLine(r)}</p>

      <h4>直す順の上位</h4>
      <TopList round={r} onPlan={onPlan} />

      {prev && (
        <>
          <h4>前回({prev.date})との比較</h4>
          {counts(r).none > 0 && <p className="note">今回はまだ {counts(r).none} 項目が未回答です。</p>}
          {top3(prev).length > 0 && (
            <>
              <p className="meta">前回の上位3つは、いま</p>
              <ul className="rows">
                {top3(prev).map((i) => (
                  <li key={i.id}>
                    <span className="tag">{r.answers[i.id] ? ANSWER_LABEL[r.answers[i.id]] : '未回答'}</span>
                    <span className="min-w-0">{i.q}<span className="meta area">前回は{ANSWER_LABEL[prev.answers[i.id]]}</span></span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="scroll-x">
            <table>
              <thead>
                <tr><th scope="col" rowSpan={2}>領域</th><th scope="colgroup" colSpan={2}>できている</th><th scope="colgroup" colSpan={2}>できていない</th></tr>
                <tr><th scope="col">前回</th><th scope="col">今回</th><th scope="col">前回</th><th scope="col">今回</th></tr>
              </thead>
              <tbody>
                {AREAS.map((a) => {
                  const n = (x: Round, v: string) => a.items.filter((i) => x.answers[i.id] === v).length;
                  return <tr key={a.id}><th scope="row">{a.name}</th><td>{n(prev, 'yes')}</td><td>{n(r, 'yes')}</td><td>{n(prev, 'no')}</td><td>{n(r, 'no')}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
          {changes.length ? (
            <ul className="rows">
              {changes.map((c) => (
                <li key={c.id}>
                  <span className={`tag tag-${c.kind}`}>{c.kind === 'better' ? '進んだ' : c.kind === 'worse' ? '戻った' : '変化'}</span>
                  <span>{c.q}<span className="meta area">{ANSWER_LABEL[c.from!]} → {ANSWER_LABEL[c.to!]}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="note">前回と今回の両方で答えた項目に、変化はありません。</p>}
        </>
      )}

      {rest.length > 0 && (
        <>
          <h4>そのほかの課題</h4>
          <ul className="rows">
            {rest.map((i) => (
              <li key={i.id}><span className="tag">{ANSWER_LABEL[r.answers[i.id]]}</span><span>{i.q}<span className="meta area">{i.area}</span></span></li>
            ))}
          </ul>
        </>
      )}
      <p className="meta mt-4">自己点検の控えです。施設基準の適合や算定の可否を判定するものではありません。</p>
    </div>
  );
}
