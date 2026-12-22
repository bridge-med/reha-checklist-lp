import { useEffect, useRef, useState } from 'react';
import {
  ALL_ITEMS, ANSWERS, ANSWER_LABEL, AREAS, EASE_LABEL, IMPACT_LABEL, answeredCount, candidates, emptyState,
  parseState, previous, startNextRound, toCSV, toText, today, top3, type Answer, type Level, type Plan,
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
  const { state, broken, saveError, update, replace } = useCheckup();
  const [step, setStep] = useState(0);
  const [areaIndex, setAreaIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const file = useRef<HTMLInputElement>(null);

  const r = state.current;
  const area = AREAS[areaIndex];
  const done = answeredCount(r);
  const cands = candidates(r);
  const prev = previous(state);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    top.current?.scrollIntoView();
    top.current?.focus({ preventScroll: true });
  }, [step, areaIndex]);

  const go = (s: number, a = areaIndex) => {
    moved.current = true;
    setStep(s);
    setAreaIndex(a);
    setMessage('');
    setFallbackText('');
  };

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
    const text = toText(state);
    try {
      await navigator.clipboard.writeText(text);
      setFallbackText('');
      setMessage('コピーしました');
    } catch {
      setFallbackText(text);
      setMessage('コピーできませんでした。下の文章を選んでコピーしてください');
    }
  };

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const next = parseState(await f.text());
      if ((done || state.history.length || broken !== null) && !window.confirm('いまの内容を、読み込むファイルの内容に置き換えます。よろしいですか')) return;
      replace(next);
      setMessage('読み込みました');
    } catch (e) {
      setMessage(`読み込めませんでした。${e instanceof Error ? e.message : ''}。いまの内容は変えていません`);
    }
  };

  return (
    <section id="check" aria-labelledby="check-h" className="wrap scroll-mt-4 pb-16">
      <div className="print-only">
        {done > 0 || state.history.length > 0 ? <Report state={state} /> : <p>点検の回答は、まだありません。</p>}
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
            <button type="button" className="btn" onClick={() => { if (window.confirm('元のデータを消して、最初から始めます。よろしいですか')) replace(emptyState()); }}>消して始める</button>
          </div>
        </div>
      )}
      {saveError && <p className="alert no-print" role="alert">このブラウザに保存できません。閉じると入力が消えるので、ファイルに書き出してください。</p>}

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
          <h3 className="h3">{area.name}</h3>
          {area.items.map((i) => (
            <fieldset key={i.id} className="q">
              <legend>{i.q}</legend>
              <p className="meta">見る資料・数字:{i.look}</p>
              {prev?.answers[i.id] && <p className="meta">前回の回答:{ANSWER_LABEL[prev.answers[i.id]]}</p>}
              <Choice name={i.id} className="five" value={r.answers[i.id]} options={ANSWERS.map((a) => [a, ANSWER_LABEL[a]])} onChange={(v) => setAnswer(i.id, v)} />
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
            「できていない」「一部」「わからない」の項目が並びます。気になる項目だけ、困りごとの大きさ(大きい3・中くらい2・小さい1)と着手のしやすさ(すぐできる3・少し準備2・時間がかかる1)を選んでください。
            掛け算の大きい順に、上位3つを出します。同じなら困りごとの大きい方、次に「できていない」を先にします。順番を並べるための目安で、点数そのものに意味はありません。
          </p>
          <p className="now" role="status">
            {top3(r).length ? <>いまの上位:{top3(r).map((i, n) => <span key={i.id}>{n + 1}. {i.q}</span>)}</> : 'まだ選んでいません'}
          </p>
          {!cands.length && <p className="note">対象の項目はありません。先に点検に答えてください。</p>}
          {cands.map((i) => (
            <div key={i.id} className="q">
              <p className="meta">{i.area}・{ANSWER_LABEL[r.answers[i.id]]}</p>
              <p className="font-bold">{i.q}</p>
              <fieldset>
                <legend className="meta">困りごとの大きさ<span className="sr-only">({i.q})</span></legend>
                <Choice name={`impact-${i.id}`} className="three" value={r.ratings[i.id]?.impact} options={([3, 2, 1] as const).map((v) => [v, IMPACT_LABEL[v]])} onChange={(v) => setRating(i.id, 'impact', v)} />
              </fieldset>
              <fieldset>
                <legend className="meta">着手のしやすさ<span className="sr-only">({i.q})</span></legend>
                <Choice name={`ease-${i.id}`} className="three" value={r.ratings[i.id]?.ease} options={([3, 2, 1] as const).map((v) => [v, EASE_LABEL[v]])} onChange={(v) => setRating(i.id, 'ease', v)} />
              </fieldset>
            </div>
          ))}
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
            <label className="meta date">点検日<input type="date" className="field" value={r.date} onChange={(e) => update((s) => ({ ...s, current: { ...s.current, date: e.target.value } }))} /></label>
            <div className="actions">
              <button type="button" className="btn btn-main" disabled={!done} onClick={() => window.print()}>印刷する</button>
              <button type="button" className="btn" disabled={!done} onClick={copy}>文章をコピー</button>
              <button type="button" className="btn" disabled={!done} onClick={() => download(`reha-checklist-${r.date || today()}.csv`, toCSV(state), 'text/csv')}>CSV を保存</button>
            </div>
          </div>
          <div className="sheet no-print"><Report state={state} onPlan={setPlan} /></div>
          <div className="next no-print">
            <h3 className="h3">次の点検</h3>
            <p className="note">1〜3か月後に答え直すと、前回と並べて変わった項目が分かります。始めると今回の回答は前回として残り、大きさ・しやすさと担当・期限は引き継ぎます。</p>
            <button type="button" className="btn" disabled={!done} onClick={() => {
              if (!window.confirm('今回の回答を前回として残し、次の点検を始めます。よろしいですか')) return;
              update((s) => startNextRound(s));
              go(0, 0);
            }}>今回を記録して、次の点検を始める</button>
          </div>
        </>
      )}

      <div className="data no-print">
        <p className="note">回答はこのブラウザの中にだけ保存し、送信しません。患者さんの氏名などの個人情報は書かないでください。端末を変えるときやブラウザのデータを消す前は、ファイルに書き出してください。</p>
        <div className="actions">
          <button type="button" className="btn" disabled={!done && !state.history.length} onClick={() => download(`reha-checklist-${today()}.json`, JSON.stringify(state, null, 2), 'application/json')}>ファイルに書き出す</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>ファイルから読み込む</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn" disabled={!done && !state.history.length} onClick={() => {
            if (!window.confirm('これまでの点検をすべて消します。元に戻せません。よろしいですか')) return;
            replace(emptyState());
            go(0, 0);
          }}>すべて消す</button>
        </div>
        <p className="status" role="status">{message}</p>
        {fallbackText && <textarea className="field h-48 w-full" readOnly value={fallbackText} aria-label="コピーする文章" onFocus={(e) => e.target.select()} />}
      </div>
    </section>
  );
}
