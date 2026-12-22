import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEY, answeredCount, emptyState, parseState, type State } from './logic';

interface Store {
  state: State;
  /** 読めない保存データがあるときは、その中身。上書きしない */
  broken: string | null;
  saveError: boolean;
  /** 保存できていない入力があるときに、別のタブで保存内容が変わった */
  conflict?: boolean;
}

/** saved=保存した / memory=保存が使えないので画面だけ / failed=何も変えていない */
export type Outcome = 'saved' | 'memory' | 'failed';

/** 保存を置き換えられなかったとき、守るべき中身が保存側に残っているか */
function hasStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function load(): Store {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return { state: raw ? parseState(raw) : emptyState(), broken: null, saveError: false };
  } catch {
    return { state: emptyState(), broken: raw, saveError: raw === null };
  }
}

export function useCheckup() {
  const [store, setStore] = useState(load);

  // 別のタブで変えた内容を取り込む。保存できていない入力があるときは、画面を置き換えない
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) setStore((st) => (st.saveError && answeredCount(st.state.current) > 0 ? { ...st, conflict: true } : load()));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const write = (state: State): Store => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { state, broken: null, saveError: false };
    } catch {
      return { state, broken: null, saveError: true };
    }
  };

  const update = useCallback((fn: (s: State) => State) => {
    setStore((st) => {
      const next = fn(st.state);
      // 別のタブの内容がある間は、自動では上書きしない
      if (st.broken !== null || st.conflict) return { ...st, state: next };
      return write(next);
    });
  }, []);

  /** いまの画面の内容を保存し直す */
  const retry = useCallback((): boolean => {
    const next = write(store.state);
    setStore(next.saveError ? { ...next, conflict: store.conflict } : next);
    return !next.saveError;
  }, [store.state, store.conflict]);

  /** 読み込み。読めない保存データがあっても置き換える(画面で確認してから呼ぶ) */
  const replace = useCallback((s: State): Outcome => {
    const next = write(s);
    if (next.saveError && hasStored()) return 'failed';
    setStore(next);
    return next.saveError ? 'memory' : 'saved';
  }, []);

  /** 消去。容量が足りなくても消せるように、書き込まずに削除する */
  const erase = useCallback((): Outcome => {
    let outcome: Outcome = 'saved';
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      if (hasStored()) return 'failed';
      outcome = 'memory';
    }
    setStore({ state: emptyState(), broken: null, saveError: outcome === 'memory' });
    return outcome;
  }, []);

  return { ...store, update, retry, replace, erase };
}
