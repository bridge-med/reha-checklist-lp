import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEY, emptyState, parseState, type State } from './logic';

interface Store {
  state: State;
  /** 読めない保存データがあるときは、その中身。上書きしない */
  broken: string | null;
  saveError: boolean;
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

  // 別のタブで変えた内容を取り込む(古い内容で上書きしない)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) setStore(load());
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
      return st.broken !== null ? { ...st, state: next } : write(next);
    });
  }, []);

  /** 読み込みと消去。読めない保存データがあっても置き換える(画面で確認してから呼ぶ) */
  const replace = useCallback((s: State) => setStore(write(s)), []);

  return { ...store, update, replace };
}
