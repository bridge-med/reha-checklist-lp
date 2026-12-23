import {
  ANSWER_LABEL, EASE_LABEL, IMPACT_LABEL, ALL_ITEMS, AREAS, answeredCount, candidates, compare, countLine, counts, emptyPlan,
  isManual, jpDate, planLine, previous, previousNote, ranked, safetyFirst, tiedOut, top3, type Plan, type Round, type State,
} from './logic';

type OnPlan = (id: string, patch: Partial<Plan>) => void;

function Empty({ round }: { round: Round }) {
  if (!answeredCount(round)) return <p className="note">まだ回答がありません。「現状の点検」で答えてください。</p>;
  if (!candidates(round).length) {
    const none = counts(round).none;
    return <p className="note">{none ? `回答した項目に課題はありません。未回答が ${none} 項目あります。` : '「一部」「できていない」「わからない」の項目はありません。'}</p>;
  }
  return (
    <>
      <p className="note no-print">「直す順」で、気になる項目の大きさと着手のしやすさを選ぶと、ここに上位3つが出ます。</p>
      <p className="note print-only">直す順の上位は、まだ決めていません。</p>
    </>
  );
}

export function TopList({ round, prev, onPlan }: { round: Round; prev?: Round; onPlan?: OnPlan }) {
  const top = top3(round);
  if (!top.length) return <Empty round={round} />;
  return (
    <ol className="top-list">
      {top.map((i, n) => {
        const p = round.plans[i.id] ?? emptyPlan();
        const { impact, ease } = round.ratings[i.id] ?? {};
        const before = previousNote(prev, i.id);
        return (
          <li key={i.id}>
            <span className="rank" aria-hidden="true">{n + 1}</span>
            <div className="min-w-0">
              <p className="meta">{i.area}・{ANSWER_LABEL[round.answers[i.id]]}{impact && ease ? `・大きさ ${IMPACT_LABEL[impact]} × ${EASE_LABEL[ease]}` : ''}</p>
              <p className="font-bold">{i.q}</p>
              <dl className="facts">
                <dt>次の一歩</dt><dd>{i.next}</dd>
                <dt>確かめる数字</dt><dd>{i.measure}</dd>
                <dt>相談先</dt><dd>{i.who}</dd>
              </dl>
              {before && <p className="meta">前回:{before}</p>}
              {onPlan ? (
                <div className="plan no-print">
                  <label>担当<input className="field" maxLength={500} value={p.owner} onChange={(e) => onPlan(i.id, { owner: e.target.value })} /></label>
                  <label>期限<input className="field" type="date" value={p.due} onChange={(e) => onPlan(i.id, { due: e.target.value })} /></label>
                  <label>いまの値<input className="field" maxLength={500} value={p.value} onChange={(e) => onPlan(i.id, { value: e.target.value })} /></label>
                  <label>メモ<input className="field" maxLength={500} value={p.memo} onChange={(e) => onPlan(i.id, { memo: e.target.value })} /></label>
                </div>
              ) : null}
              <p className={`plan-text ${onPlan ? 'print-only' : ''}`}>
                {planLine(p)}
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
  const none = counts(r).none;
  const safety = safetyFirst(r);
  const tied = tiedOut(r);
  // 戻った項目を先に、次に進んだ項目
  const kinds = ['worse', 'better', 'other'];
  const changes = prev ? compare(prev, r).sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind)) : [];
  const topIds = new Set(top3(r).map((i) => i.id));
  const order = new Map(ranked(r).map((i, n) => [i.id, n]));
  const rest = ALL_ITEMS.filter((i) => ['no', 'part', 'unknown'].includes(r.answers[i.id]) && !topIds.has(i.id) && !safety.some((s) => s.id === i.id))
    .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  return (
    <div className="report">
      {none > 0 && answeredCount(r) > 0 && <p className="partial">途中の点検(未回答 {none})</p>}
      <h3 className="report-title">リハ部門の点検<span>点検日 {jpDate(r.date) || '未入力'}</span></h3>
      {(state.org || state.by) && <p className="report-by">{state.org}{state.by && <span>点検した人 {state.by}</span>}</p>}
      <p className="meta">{countLine(r)}</p>

      {safety.length > 0 && (
        <>
          <h4>先に確かめる(安全)</h4>
          <ul className="rows">
            {safety.map((i) => {
              const p = r.plans[i.id] ?? emptyPlan();
              return (
                <li key={i.id}>
                  <span className="tag tag-worse">{ANSWER_LABEL[r.answers[i.id]]}</span>
                  <div className="min-w-0">
                    {i.q}<span className="meta area">次の一歩:{i.next}／相談先:{i.who}</span>
                    {!topIds.has(i.id) && onPlan && (
                      <div className="plan no-print">
                        <label>担当<input className="field" maxLength={500} value={p.owner} onChange={(e) => onPlan(i.id, { owner: e.target.value })} /></label>
                        <label>期限<input className="field" type="date" value={p.due} onChange={(e) => onPlan(i.id, { due: e.target.value })} /></label>
                      </div>
                    )}
                    {!topIds.has(i.id) && <span className={`plan-text ${onPlan ? 'print-only' : ''}`}>{planLine(p)}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <h4>直す順の上位{isManual(r) ? '(手で選択)' : ''}</h4>
      <TopList round={r} prev={prev} onPlan={onPlan} />
      {tied > 0 && <p className="meta no-print">3位と同じ点の項目が、ほかに {tied} 件あります。「直す順」で選び直せます。</p>}

      {prev && answeredCount(r) > 0 && (
        <>
          <h4>前回({jpDate(prev.date)})との比較</h4>
          <p className="meta">
            進んだ {changes.filter((c) => c.kind === 'better').length}／戻った {changes.filter((c) => c.kind === 'worse').length}／ほかの変化 {changes.filter((c) => c.kind === 'other').length}
            {none > 0 && `／今回はまだ ${none} 項目が未回答`}
          </p>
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
          {[prev, r].some((x) => counts(x).yes + counts(x).no > 0) && <div className="scroll-x">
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
          </div>}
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
          <ul className="rows rows-rest">
            {rest.map((i) => (
              <li key={i.id}><span className="tag">{ANSWER_LABEL[r.answers[i.id]]}</span><span>{i.q}<span className="meta area">{i.area}</span></span></li>
            ))}
          </ul>
        </>
      )}
      {prev && answeredCount(r) === 0 && <p className="note">今回はまだ回答がありません。前回のまとめは「表示する回」で見られます。</p>}
      <p className="meta mt-4">自己点検の控えです。施設基準の適合や算定の可否を判定するものではありません。</p>
    </div>
  );
}
