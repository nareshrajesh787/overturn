/** Runs strategies over the synthetic cases and scores them. The only agent code, with verify, that may see the payer. */
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { checkDecision, money } from '../core/index.ts';
import type { CaseFile, CheckResult, Decision, PayerDecision, Run } from '../core/types.ts';
import { getCase } from '../data/index.ts';
import { adjudicate, answerFor } from '../payer/index.ts';
import { baselineDecision } from './baseline.ts';
import { DriverError, type ModelDriver } from './drivers/driver.ts';
import { runAgent } from './run.ts';
import { CaseSession } from './tools.ts';

export interface EvaluateOptions {
  strategies: string[];
  cases: CaseFile[];
  trials: number;
  concurrency: number;
  maxRunUsd: number;
  maxCostUsd: number;
  timeoutMs: number;
  outDir: string;
  /** Keep runs that are already recorded instead of repeating them. */
  resume: boolean;
  driverFor: (model: string) => ModelDriver;
  log: (line: string) => void;
  signal?: AbortSignal;
}

const fileName = (run: Pick<Run, 'caseId' | 'strategy' | 'trial'>) => `${run.caseId}__${run.strategy}__${run.trial}.json`;

/** Money counts only when the fact check passed: a draft that failed can never be approved, so it is never sent. */
function score(file: CaseFile, decision: Decision | null, check: CheckResult | null): { payer: PayerDecision; correctPath: boolean } {
  let payer = adjudicate(file, decision);
  if (!check?.ok && payer.recovered > 0) payer = { result: 'not_submitted', recovered: 0, explanation: 'This draft failed the fact check, so it could not be approved or sent.' };
  return { payer, correctPath: decision?.path === answerFor(file.id).path };
}

async function runOne(file: CaseFile, strategy: string, trial: number, driver: ModelDriver | null, options: EvaluateOptions): Promise<Run> {
  const head = { schema: 1 as const, caseId: file.id, strategy, trial, recordedAt: new Date().toISOString() };
  if (!driver) {
    const decision = baselineDecision(file);
    const usage = { model: 'none', costUsd: 0, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, wallMs: 0 };
    const check = checkDecision(file, decision);
    return { ...head, steps: [], decision, check, ...score(file, decision, check), usage };
  }
  const { steps, decision, check, usage, failure } = await runAgent(file, {
    driver, model: strategy, budgetUsd: options.maxRunUsd, timeoutMs: options.timeoutMs, ...(options.signal ? { signal: options.signal } : {}),
  });
  return { ...head, steps, decision, check, ...score(file, decision, check), usage, ...(failure ? { failure } : {}) };
}

/** Returns the recorded runs and whether everything asked for was run. */
export async function evaluate(options: EvaluateOptions): Promise<{ runs: Run[]; complete: boolean }> {
  const { log } = options;
  const drivers = new Map(options.strategies.map((s) => [s, s === 'baseline' ? null : options.driverFor(s)]));
  await mkdir(options.outDir, { recursive: true });
  const recorded = new Set(options.resume ? await readdir(options.outDir) : []);
  const jobs: { file: CaseFile; strategy: string; trial: number }[] = [];
  for (let trial = 1; trial <= options.trials; trial++) for (const strategy of options.strategies) for (const file of options.cases) jobs.push({ file, strategy, trial });

  const runs: Run[] = [];
  let spent = 0;
  let reserved = 0;
  let notRun = 0;

  async function worker(): Promise<void> {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { file, strategy, trial } = job;
      const name = fileName({ caseId: file.id, strategy, trial });
      if (recorded.has(name)) {
        runs.push(JSON.parse(await readFile(join(options.outDir, name), 'utf8')) as Run);
        continue;
      }
      const driver = drivers.get(strategy) ?? null;
      const reserve = driver ? options.maxRunUsd : 0;
      // Other runs usually cost less than they reserve, so wait for them before giving up.
      while (reserve && reserved > 0 && spent + reserved + reserve > options.maxCostUsd && !options.signal?.aborted) await new Promise((r) => setTimeout(r, 200));
      if (options.signal?.aborted || (reserve && spent + reserved + reserve > options.maxCostUsd)) {
        notRun++;
        continue;
      }
      reserved += reserve;
      try {
        const run = await runOne(file, strategy, trial, driver, options);
        spent += run.usage.costUsd;
        const path = join(options.outDir, name);
        await writeFile(`${path}.tmp`, `${JSON.stringify(run, null, 1)}\n`);
        await rename(`${path}.tmp`, path);
        runs.push(run);
        log(`${name}: ${run.failure ?? `${run.decision?.path}, ${run.correctPath ? 'right path' : 'WRONG path'}, ${run.payer.result}`} (${run.usage.costUsd.toFixed(3)} USD, ${Math.round(run.usage.wallMs / 1000)}s)`);
      } catch (error) {
        if (error instanceof DriverError) spent += error.costUsd;
        notRun++;
        log(`${name}: NOT RECORDED, infrastructure error: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        reserved -= reserve;
      }
    }
  }
  await Promise.all(Array.from({ length: options.concurrency }, worker));
  if (notRun) log(`${notRun} run(s) were not recorded (cost limit, interruption or infrastructure error). Repeat with --resume to fill them in.`);
  return { runs, complete: notRun === 0 };
}

export function resultsTable(runs: Run[]): string {
  const strategies = [...new Set(runs.map((r) => r.strategy))];
  const rows = [['case', 'strategy', 'trial', 'path chosen', 'right path', 'checker', 'recovered', 'of', 'cost']];
  for (const r of runs.toSorted((a, b) => strategies.indexOf(a.strategy) - strategies.indexOf(b.strategy) || a.caseId.localeCompare(b.caseId) || a.trial - b.trial)) {
    rows.push([r.caseId, r.strategy, String(r.trial), r.decision?.path ?? 'none', r.correctPath ? 'yes' : 'NO', r.check ? (r.check.ok ? 'pass' : 'FAIL') : '-',
      money(r.payer.recovered), money(answerFor(r.caseId).recoverable), `$${r.usage.costUsd.toFixed(3)}`]);
  }
  for (const s of strategies) {
    const mine = runs.filter((r) => r.strategy === s);
    const sum = (f: (r: Run) => number) => mine.reduce((n, r) => n + f(r), 0);
    rows.push(['TOTAL', s, '', '', `${mine.filter((r) => r.correctPath).length}/${mine.length}`, `${mine.filter((r) => r.check?.ok).length}/${mine.length}`,
      money(sum((r) => r.payer.recovered)), money(sum((r) => answerFor(r.caseId).recoverable)), `$${sum((r) => r.usage.costUsd).toFixed(3)}`]);
  }
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((row) => row[i]!.length)));
  return rows.map((row) => row.map((cell, i) => cell.padEnd(widths[i]!)).join('  ').trimEnd()).join('\n');
}

const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

/** Every way in which a recorded run differs from what the code produces today. Uses no model. */
export function verifyRun(name: string, run: Run): string[] {
  const problems: string[] = [];
  const same = (what: string, recorded: unknown, now: unknown) => {
    if (!isDeepStrictEqual(recorded, plain(now))) problems.push(`${what} does not match`);
  };
  if (run.schema !== 1) return ['unknown schema'];
  if (name !== fileName(run)) problems.push('file name does not match the run inside');
  const file = getCase(run.caseId);
  if (!file) return [`no case "${run.caseId}"`];

  if (run.strategy === 'baseline') {
    same('steps', run.steps, []);
    same('decision', run.decision, baselineDecision(file));
  } else {
    const session = new CaseSession(file);
    run.steps.forEach((step, i) => {
      const now = session.call(step.tool, step.args);
      if (now.ok !== step.ok || now.output !== step.output) problems.push(`step ${i + 1} (${step.tool}) does not match`);
    });
    same('decision', run.decision, session.decision);
  }
  const check = run.decision && checkDecision(file, run.decision);
  same('fact check', run.check, check);
  const { payer, correctPath } = score(file, run.decision, check);
  same('payer decision', run.payer, payer);
  same('right-path mark', run.correctPath, correctPath);
  if ((run.decision === null) !== (typeof run.failure === 'string')) problems.push('a run without a decision must say why, and only such a run');
  return problems;
}

export async function verify(dir: string, log: (line: string) => void): Promise<boolean> {
  const names = (await readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith('.json')).sort();
  if (!names.length) {
    log(`No recorded runs in ${dir}.`);
    return false;
  }
  let bad = 0;
  for (const name of names) {
    let problems: string[];
    try {
      problems = verifyRun(name, JSON.parse(await readFile(join(dir, name), 'utf8')) as Run);
    } catch (error) {
      problems = [`cannot be read as a run: ${error instanceof Error ? error.message : String(error)}`];
    }
    if (problems.length) bad++;
    for (const problem of problems) log(`${name}: ${problem}`);
  }
  log(bad ? `${bad} of ${names.length} runs do NOT match.` : `All ${names.length} runs match: tool steps, fact check and payer decision.`);
  return bad === 0;
}
