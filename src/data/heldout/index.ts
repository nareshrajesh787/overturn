import type { CaseFile } from '../../core/types.ts';
import { h1 } from './h1.ts';
import { h2 } from './h2.ts';
import { h3 } from './h3.ts';
import { h4 } from './h4.ts';
import { h5 } from './h5.ts';
import { h6 } from './h6.ts';

/** Cases the agent was never tuned on. Kept out of CASES, the app and the sample remittance. */
export const HELD_OUT: CaseFile[] = [h1, h2, h3, h4, h5, h6];
