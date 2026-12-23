import type { CaseFile } from '../core/types.ts';
import { authExpired } from './cases/auth-expired.ts';
import { authOnFile } from './cases/auth-on-file.ts';
import { filedOnTime } from './cases/filed-on-time.ts';
import { maintenance } from './cases/maintenance.ts';
import { missingMinutes } from './cases/missing-minutes.ts';
import { overThreshold } from './cases/over-threshold.ts';
import { sameRegion } from './cases/same-region.ts';
import { skilledNeed } from './cases/skilled-need.ts';
import { tooManyUnits } from './cases/too-many-units.ts';
import { trueDuplicate } from './cases/true-duplicate.ts';
import { twoRegions } from './cases/two-regions.ts';
import { unsignedPlan } from './cases/unsigned-plan.ts';

/** Twelve synthetic denied claims. No answers in here: they live in src/payer, which the agent cannot reach. */
export const CASES: CaseFile[] = [
  skilledNeed, overThreshold, twoRegions, sameRegion, authOnFile, authExpired,
  filedOnTime, unsignedPlan, tooManyUnits, trueDuplicate, maintenance, missingMinutes,
];
