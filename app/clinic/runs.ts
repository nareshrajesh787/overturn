import type { Run } from '../../src/core/types.ts';
import { pickRun } from './view.ts';

/** Only the published default is bundled. The other strategies and trials belong to the evaluation, not to this screen. */
const files = import.meta.glob<unknown>('../../runs/*__haiku__1.json', { eager: true, import: 'default' });

const isRun = (value: unknown): value is Run =>
  typeof value === 'object' && value !== null && 'caseId' in value && 'steps' in value && 'strategy' in value;

const RUNS: Run[] = Object.values(files).flat().filter(isRun);

export const runFor = (caseId: string): Run | null => pickRun(RUNS, caseId);
