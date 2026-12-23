import { claimTotals, daysLeft } from '../../src/core/index.ts';
import type { CaseFile, Decision } from '../../src/core/types.ts';
import { CASES } from '../../src/data/index.ts';
import { runFor } from './runs.ts';
import type { Saved } from './store.ts';
import { type Row, sortRows, statusOf } from './view.ts';

export interface CaseRow extends Row { file: CaseFile; decision: Decision | null; hasRun: boolean }

/** The biller's queue, in working order. */
export function caseRows(saved: Record<string, Saved>): CaseRow[] {
  return sortRows(CASES.map((file) => {
    const mine = saved[file.id];
    const run = runFor(file.id);
    const decision = mine?.draft ?? run?.decision ?? null;
    const payer = mine?.payer ?? null;
    return {
      id: file.id,
      file,
      decision,
      hasRun: run !== null,
      denied: claimTotals(file.claim).denied,
      days: daysLeft(file),
      status: statusOf(decision?.path ?? null, payer),
      recovered: payer?.recovered ?? 0,
    };
  }));
}
