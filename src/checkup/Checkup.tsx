import { useEffect, useRef, useState } from 'react';
import {
  ALL_ITEMS, ANSWERS, ANSWER_LABEL, AREAS, EASE_LABEL, IMPACT_LABEL, RANK_RULE, answeredCount, canUndoNextRound, candidates,
  isManual, parseState, previous, safetyFirst, startNextRound, tiedOut, toCSV, toText, today, togglePick, top3, undoNextRound,
  type Answer, type Level, type Plan, type State,
} from './logic';
import { useCheckup } from './useCheckup';
import Report from './Report';

const STEPS = ['1 現状の点検', '2 直す順', '3 まとめ'];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Choice<T extends string | number>({ name, value, options, onChange, className }: {
  name: string; value: T | undefined; options: [T, string][]; onChange: (v: T) => void; className: string;
}) {
  return (
    <div className={`choice ${className}`}>
      {options.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

export default function Checkup() {
  const { state, broken, saveError, conflict, update, retry, replace, erase } = useCheckup();
  const [step, setStep] = useState(0);
  const [areaIndex, setAreaIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [retried, setRetried] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const [copied, setCopied] = useState('');
  const [viewing, setViewing] = useState<number | null>(null);
  const target = useRef('');
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const file = useRef<HTMLInputElement>(null);

  const r = state.current;
  const area = AREAS[areaIndex];
  const done = answeredCount(r);
  const cands = candidates(r);
  const prev = previous(state);
  const shown: State = viewing !== null && state.history[viewing]
    ? { version: 1, current: state.history[viewing], history: state.history.slice(0, viewing) }
    : state;
  const past = shown !== state;
  const shownDone = answeredCount(shown.current);
  const firstOpen = ALL_ITEMS.find((i) => !r.answers[i.id]);

  // 保存できていない入力があるまま閉じると消えるので、確認を出す
  const unsaved = (saveError || conflict === true || broken !== null) && done > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // 領域の移動は見出しへ(小さい画面でも問いが見える)。手順の移動は先頭へ
    const el = (target.current && document.getElementById(target.current)) || top.current;
    el?.scrollIntoView();
    el?.focus({ preventScroll: true });
  }, [step, areaIndex]);

  const go = (s: number, a = areaIndex, id = s === 0 && step === 0 ? 'area-h' : '') => {
    moved.current = true;
    target.current = id;
    setStep(s);
    setAreaIndex(a);
    setMessage('');
    setRetried('');
    setCopied('');
    setFallbackText('');
    setViewing(null);
    // 同じ領域の中の移動は描き直しが起きないので、ここで移る
    if (s === step && a === areaIndex && id) {
      moved.current = false;
      const el = document.getElementById(id);
      el?.scrollIntoView();
      el?.focus({ preventScroll: true });
    }
  };
  const clearAnswer = (id: string) =>
    update((s) => {
      const answers = { ...s.current.answers };
      delete answers[id];
      return { ...s, current: { ...s.current, answers } };
    });
  const clearRating = (id: string) =>
    update((s) => {
      const ratings = { ...s.current.ratings };
      delete ratings[id];
      return { ...s, current: { ...s.current, ratings } };
    });

  const setAnswer = (id: string, v: Answer) =>
    update((s) => ({ ...s, current: { ...s.current, date: s.current.date || today(), answers: { ...s.current.answers, [id]: v } } }));
  const setRating = (id: string, key: 'impact' | 'ease', v: Level) =>
    update((s) => ({ ...s, current: { ...s.current, ratings: { ...s.current.ratings, [id]: { ...s.current.ratings[id], [key]: v } } } }));
  const setPlan = (id: string, patch: Partial<Plan>) =>
    update((s) => {
      const p = s.current.plans[id] ?? { owner: '', due: '', value: '', memo: '' };
      return { ...s, current: { ...s.current, plans: { ...s.current.plans, [id]: { ...p, ...patch } } } };
    });

  const copy = async () => {
    const text = toText(shown);
    try {
      await navigator.clipboard.writeText(text);
      setFallbackText('');
      setCopied('コピーしました');
    } catch {
      setFallbackText(text);
      setCopied('コピーできませんでした。下の文章を選んでコピーしてください');
    }
  };

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const next = parseState(await f.text());
      const lost = broken !== null ? '読めなかった元のデータは消えます。残すときは、先に「元のデータを保存する」を押してください。' : '';
      if ((done || state.history.length || broken !== null) && !window.confirm(`${lost}いまの内容を、読み込むファイルの内容に置き換えます。よろしいですか`)) return;
      setMessage({
        saved: '読み込みました',
        memory: '画面に読み込みました。このブラウザには保存できていません',
        failed: '保存できなかったので、読み込んでいません。いまの内容と保存されている内容は変えていません',
      }[replace(next)]);
    } catch (e) {
      setMessage(`読み込めませんでした。${e instanceof Error ? e.message : ''}。いまの内容は変えていません`);
    }
  };

  const card = (i: (typeof ALL_ITEMS)[number]) => {
    const x = r.ratings[i.id] ?? {};
    const chosen = top3(r).some((t) => t.id === i.id);
    return (
      <div key={i.id} className="q">
        <p className="meta">{i.area}・{ANSWER_LABEL[r.answers[i.id]]}{prev?.ratings[i.id]?.impact && prev.ratings[i.id].ease ? `・前回:大きさ ${IMPACT_LABEL[prev.ratings[i.id].impact!]} × ${EASE_LABEL[prev.ratings[i.id].ease!]}` : ''}</p>
        <p className="font-bold">{i.q}</p>
        <fieldset>
          <legend className="meta">困りごとの大きさ<span className="sr-only">({i.q})</span></legend>
          <Choice name={`impact-${i.id}`} className="three" value={x.impact} options={([3, 2, 1] as const).map((v) => [v, IMPACT_LABEL[v]])} onChange={(v) => setRating(i.id, 'impact', v)} />
        </fieldset>
        <fieldset>
          <legend className="meta">着手のしやすさ<span className="sr-only">({i.q})</span></legend>
          <Choice name={`ease-${i.id}`} className="three" value={x.ease} options={([3, 2, 1] as const).map((v) => [v, EASE_LABEL[v]])} onChange={(v) => setRating(i.id, 'ease', v)} />
        </fieldset>
        {!x.impact !== !x.ease && <p className="half">あと「{x.impact ? '着手のしやすさ' : '困りごとの大きさ'}」を選ぶと順位に入ります</p>}
        <div className="flex flex-wrap items-center gap-x-4">
          <label className="tap cursor-pointer gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-accent" checked={chosen} disabled={!chosen && top3(r).length >= 3}
              onChange={() => update((s) => ({ ...s, current: togglePick(s.current, i.id) }))} />
            上位に入れる<span className="sr-only">({i.q})</span>
          </label>
          {(x.impact || x.ease) && <button type="button" className="undo" onClick={() => clearRating(i.id)}>評価を取り消す<span className="sr-only">({i.q})</span></button>}
        </div>
      </div>
    );
  };

  return (
    <section id="check" aria-labelledby="check-h" className="wrap scroll-mt-4 pb-16">
      <div className="print-only">
        {shownDone > 0 || shown.history.length > 0 ? <Report state={shown} /> : <p>点検の回答は、まだありません。</p>}
      </div>

      <div className="no-print" ref={top} tabIndex={-1}>
        <h2 id="check-h" className="h2">点検する</h2>
        <nav aria-label="点検の手順" className="steps">
          {STEPS.map((s, i) => (
            <button key={s} type="button" aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}>{s}</button>
          ))}
        </nav>
      </div>

      {broken !== null && (
        <div className="alert no-print" role="alert">
          <p>このブラウザに保存されている点検のデータを読めませんでした。元のデータは残しています。いまの入力は保存されません。</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => download('reha-checklist-元データ.txt', broken, 'text/plain')}>元のデータを保存する</button>
            <button type="button" className="btn" onClick={() => { if (window.confirm('元のデータを消して、最初から始めます。よろしいですか') && erase() === 'failed') setMessage('元のデータを消せませんでした'); }}>消して始める</button>
          </div>
        </div>
      )}
      {step === 0 && (
        <div className="no-print">
          <p className="note">{ALL_ITEMS.length}項目のうち {done} 項目に回答しました。分からないものは「わからない」で進めます。{prev && ` 前回は ${prev.date} です。`}</p>
          <nav aria-label="領域" className="areas">
            {AREAS.map((a, i) => (
              <button key={a.id} type="button" aria-current={i === areaIndex ? 'true' : undefined} onClick={() => go(0, i)}>
                {a.name}<span>{a.items.filter((x) => r.answers[x.id]).length}/{a.items.length}</span>
              </button>
            ))}
          </nav>
          {firstOpen && done > 0 && (
            <button type="button" className="btn mt-3" onClick={() => go(0, AREAS.findIndex((x) => x.id === firstOpen.areaId), `q-${firstOpen.id}`)}>最初の未回答へ</button>
          )}
          <h3 className="h3" id="area-h" tabIndex={-1}>{area.name}</h3>
          {area.items.map((i) => (
            <fieldset key={i.id} id={`q-${i.id}`} tabIndex={-1} className="q">
              <legend>{i.q}</legend>
              <p className="meta">見る資料・数字:{i.look}</p>
              {prev?.answers[i.id] && <p className="meta">前回の回答:{ANSWER_LABEL[prev.answers[i.id]]}</p>}
              <Choice name={i.id} className="five" value={r.answers[i.id]} options={ANSWERS.map((a) => [a, ANSWER_LABEL[a]])} onChange={(v) => setAnswer(i.id, v)} />
              {r.answers[i.id] && <button type="button" className="undo" onClick={() => clearAnswer(i.id)}>回答を取り消す<span className="sr-only">({i.q})</span></button>}
            </fieldset>
          ))}
          <div className="actions">
            {areaIndex > 0 && <button type="button" className="btn" onClick={() => go(0, areaIndex - 1)}>前の領域</button>}
            {areaIndex < AREAS.length - 1
              ? <button type="button" className="btn btn-main" onClick={() => go(0, areaIndex + 1)}>次の領域 {AREAS[areaIndex + 1].name}</button>
              : <button type="button" className="btn btn-main" onClick={() => go(1)}>直す順を決める</button>}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="no-print">
          <p className="note">
            「できていない」「わからない」の中から、気になるものを3つほど選んで、困りごとの大きさと着手のしやすさを付けてください。全部に付けなくても上位が出ます。
          </p>
          <p className="note">順の決め方:{RANK_RULE}。点数は順番を並べるための目安です。「上位に入れる」で手で選び直せます。</p>
          {safetyFirst(r).length > 0 && (
            <div className="alert">
              <p className="font-bold">先に確かめる(安全)</p>
              <ul>{safetyFirst(r).map((i) => <li key={i.id}>{i.q}</li>)}</ul>
            </div>
          )}
          <div className="now" role="status">
            {top3(r).length ? <>{isManual(r) ? 'いまの上位(手で選択):' : 'いまの上位:'}{top3(r).map((i, n) => <span key={i.id}>{n + 1}. {i.q}</span>)}</> : 'まだ選んでいません'}
            {tiedOut(r) > 0 && <span>3位と同じ点がほかに {tiedOut(r)} 件</span>}
          </div>
          {isManual(r) && <button type="button" className="btn mt-3" onClick={() => update((s) => ({ ...s, current: { ...s.current, picks: undefined } }))}>自動の順に戻す</button>}
          {!cands.length && (
            <p className="note">
              {!done ? '先に点検に答えてください。' : firstOpen ? `回答した項目に課題はありません。未回答が ${ALL_ITEMS.length - done} 項目あります。` : '「一部」「できていない」「わからない」の項目はありません。'}
            </p>
          )}
          {cands.filter((i) => r.answers[i.id] !== 'part').map(card)}
          {cands.some((i) => r.answers[i.id] === 'part') && (
            <details className="mt-3" open={cands.every((i) => r.answers[i.id] === 'part') || undefined}>
              <summary className="tap cursor-pointer font-bold underline underline-offset-4">「一部」の項目も見る({cands.filter((i) => r.answers[i.id] === 'part').length}件)</summary>
              {cands.filter((i) => r.answers[i.id] === 'part').map(card)}
            </details>
          )}
          <div className="actions">
            <button type="button" className="btn" onClick={() => go(0)}>点検に戻る</button>
            <button type="button" className="btn btn-main" onClick={() => go(2)}>まとめを見る</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <>
          <div className="no-print">
            <p className="note">院長・事務長へ渡せる形です。担当と期限を入れて、印刷かコピーをしてください。印刷の画面で「PDF に保存」も選べます。</p>
            {state.history.length > 0 && (
              <label className="meta date">表示する回
                <select className="field" value={past ? viewing! : ''} onChange={(e) => { setViewing(e.target.value === '' ? null : Number(e.target.value)); setCopied(''); setFallbackText(''); }}>
                  <option value="">今回</option>
                  {state.history.map((h, i) => <option key={i} value={i}>{h.date || '日付なし'}の点検</option>).reverse()}
                </select>
              </label>
            )}
            {!past && (
              <div className="heading">
                <label className="meta date">点検日<input type="date" className="field" value={r.date} onChange={(e) => update((s) => ({ ...s, current: { ...s.current, date: e.target.value } }))} /></label>
                <label className="meta date">施設・部門(任意)<input className="field" maxLength={60} value={state.org ?? ''} onChange={(e) => update((s) => ({ ...s, org: e.target.value || undefined }))} /></label>
                <label className="meta date">点検した人(任意)<input className="field" maxLength={40} value={state.by ?? ''} onChange={(e) => update((s) => ({ ...s, by: e.target.value || undefined }))} /></label>
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn btn-main" disabled={!shownDone} onClick={() => window.print()}>印刷する</button>
              <button type="button" className="btn" disabled={!shownDone} onClick={copy}>文章をコピー</button>
              <button type="button" className="btn" disabled={!shownDone} onClick={() => download(`reha-checklist-${shown.current.date || today()}.csv`, toCSV(shown), 'text/csv')}>CSV を保存</button>
            </div>
            <p className="status" role="status">{copied}</p>
            {fallbackText && <textarea className="field h-48 w-full" readOnly value={fallbackText} aria-label="コピーする文章" onFocus={(e) => e.target.select()} />}
          </div>
          <div className="sheet no-print"><Report state={shown} onPlan={past ? undefined : setPlan} /></div>
          {!past && (
            <div className="next no-print">
              <h3 className="h3">次の点検</h3>
              <p className="note">1〜3か月後に答え直すと、前回と並べて変わった項目が分かります。始めると今回の内容は前回として残り、引き継ぐのは担当だけです。前回のいまの値・期限・メモは「前回」として表示します。</p>
              <div className="actions">
                <button type="button" className="btn" disabled={!done} onClick={() => {
                  if (!window.confirm('今回の回答を前回として残し、次の点検を始めます。よろしいですか')) return;
                  update((s) => startNextRound(s));
                  go(0, 0);
                }}>今回を記録して、次の点検を始める</button>
                {canUndoNextRound(state) && <button type="button" className="btn" onClick={() => update(undoNextRound)}>次の点検を始めたのを取り消す</button>}
              </div>
            </div>
          )}
        </>
      )}

      {(saveError || conflict) && (
        <div className="savebar no-print" role="alert">
          <p className="font-bold">{conflict ? '保存できていない入力があり、別のタブでも内容が変わりました' : 'このブラウザに保存できていません'}</p>
          <p>閉じると入力が消えます。空き容量を確かめて保存し直すか、書き出してください。</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => {
              if (conflict && !window.confirm('別のタブで保存した内容を、この画面の内容で置き換えます。よろしいですか')) return;
              setRetried(retry() ? '保存しました' : '保存できませんでした');
            }}>保存し直す</button>
            <button type="button" className="btn" onClick={() => download(`reha-checklist-${today()}.json`, JSON.stringify(state, null, 2), 'application/json')}>書き出す</button>
          </div>
          {retried === '保存できませんでした' && <p>{retried}</p>}
        </div>
      )}
      {retried === '保存しました' && !saveError && !conflict && <p className="status no-print" role="status">{retried}</p>}

      <div className="data no-print">
        <p className="note">回答はこのブラウザの中にだけ保存し、送信しません。患者さんの氏名などの個人情報は書かないでください。iPhone・iPad・Mac の Safari では、7日ほど開かないと、記録が自動で消えることがあります。間が空くとき、端末を変えるとき、ブラウザのデータを消す前は、ファイルに書き出しておいてください。</p>
        <div className="actions">
          <button type="button" className="btn" disabled={!done && !state.history.length} onClick={() => download(`reha-checklist-${today()}.json`, JSON.stringify(state, null, 2), 'application/json')}>ファイルに書き出す</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>ファイルから読み込む</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn" disabled={!done && !state.history.length} onClick={() => {
            if (!window.confirm('これまでの点検をすべて消します。元に戻せません。よろしいですか')) return;
            const outcome = erase();
            if (outcome !== 'failed') go(0, 0);
            setMessage({ saved: 'すべて消しました', memory: '画面から消しました。このブラウザの保存は使えていません', failed: '消せませんでした。内容は残っています' }[outcome]);
          }}>すべて消す</button>
        </div>
        <p className="status" role="status">{message}</p>
      </div>
    </section>
  );
}
