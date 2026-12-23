import { useSyncExternalStore } from 'react';
import type { Decision, PayerDecision } from '../../src/core/types.ts';

/** What this browser remembers about one case. Imported files are never written here. */
export interface Saved {
  draft?: Decision;
  signedBy?: string;
  payer?: PayerDecision;
}

const KEY = 'overturn-clinic-v1';
type State = Record<string, Saved>;

function load(): State {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as State) : {};
  } catch {
    return {};
  }
}

let state = load();
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing or a full disk: the demo still works, it just forgets on reload.
  }
  listeners.forEach((tell) => tell());
}

export const save = (caseId: string, change: Partial<Saved>) => set({ ...state, [caseId]: { ...state[caseId], ...change } });
export const reopen = (caseId: string) => {
  const { payer: _payer, signedBy: _signedBy, ...rest } = state[caseId] ?? {};
  set({ ...state, [caseId]: rest });
};
export const resetAll = () => set({});

export const useSaved = (): State =>
  useSyncExternalStore((tell) => (listeners.add(tell), () => void listeners.delete(tell)), () => state);

const onHash = (tell: () => void) => {
  addEventListener('hashchange', tell);
  return () => removeEventListener('hashchange', tell);
};
/** The open case, from the address: #/case/<id>. */
export const useCaseId = (): string | null =>
  useSyncExternalStore(onHash, () => /^#\/case\/([\w-]+)/.exec(location.hash)?.[1] ?? null);
