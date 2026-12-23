import type { CaseFile } from '../core/types.ts';
import { CASES } from './cases.ts';

export { CASES } from './cases.ts';
export { SAMPLE_835 } from './sample835.ts';

export function getCase(id: string): CaseFile | undefined {
  return CASES.find((c) => c.id === id);
}
