import type { CaseFile } from '../core/types.ts';
import { CASES } from './cases.ts';
import { HELD_OUT } from './heldout/index.ts';

export { CASES } from './cases.ts';
export { HELD_OUT } from './heldout/index.ts';
export { SAMPLE_835 } from './sample835.ts';

export function getCase(id: string): CaseFile | undefined {
  return CASES.find((c) => c.id === id) ?? HELD_OUT.find((c) => c.id === id);
}
