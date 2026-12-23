#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, type ParseArgsOptionsConfig } from 'node:util';
import { driverFor } from './run.ts';
import { UsageError, work } from './work.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const HELP = `Overturn works denied physical therapy claims. It drafts; a person at the clinic decides, signs and sends.

  node src/agent/cli.ts work <folder> [options]      work one real denial from a folder of documents
  node src/agent/cli.ts evaluate [options]           test models on the twelve synthetic cases
  node src/agent/cli.ts verify [--runs <folder>]     re-check every recorded run, without a model

BEFORE YOU START
  Install Node 22.18 or newer, then run "npm install" in this folder.
  Claude models (haiku, sonnet, opus) use the Claude Code program: install it and sign in by running "claude" once.
  Gemini models need GEMINI_API_KEY in a file named .env; copy .env.example.

WORK: ONE DENIAL
  1. Make a folder for the claim and put in it:
       remittance.835     the payer's electronic remittance, or claim.json (see below)
       the documents      denial letter, evaluation, plan of care, visit notes, authorization, the payer's policy...
                          as .txt, .md or .pdf (PDF needs the free program pdftotext, part of Poppler)
     Name documents by date and type, for example "2026-03-04 daily note.txt". The agent sees only what is in the folder.
  2. Run, for example:
       node src/agent/cli.ts work ~/denials/1042 --dispute-by 2026-07-01 --denied-on 2026-03-20 --confirm-no-patient-data
  3. Read <folder>/overturn/summary.txt first. Beside it: decision.json and, depending on the decision,
     letter.html (print it from a browser), corrected-claim.html or request.html.

  The documents are sent to the model provider. You must state one of:
    --confirm-no-patient-data   nothing in the folder can identify a patient
    --baa-in-place              a business associate agreement covers this model provider and this use
  Options:
    --dispute-by YYYY-MM-DD     last day to dispute. Required unless claim.json has it
    --denied-on YYYY-MM-DD      date of the denial. Required unless claim.json has it
    --submitted-on YYYY-MM-DD   date the claim was first sent
    --payer "Name"              if the remittance does not name the payer
    --claim ID                  which claim, if the remittance has several
    --today YYYY-MM-DD          pretend it is this date (default: today)
    --model NAME                haiku (default), sonnet, opus, or a gemini-... model
    --max-run-usd N             stop the model at this cost (default 1)
    --timeout-minutes N         stop after this long (default 10)
  claim.json: { "deniedOn": "2026-03-20", "disputeBy": "2026-07-01", "claim": { "id": "1042", "payer": "...", "provider": "...",
    "submittedOn": "2026-03-06", "patient": { "name": "...", "dob": "...", "memberId": "..." }, "lines": [ { "line": 1,
    "date": "2026-03-04", "cpt": "97110", "modifiers": ["GP"], "units": 2, "billed": 9000, "paid": 0,
    "adjustments": [ { "group": "CO", "carc": "50", "amount": 9000 } ], "remarks": [] } ] } }      (amounts in cents)
  Nothing is ever submitted to a payer or emailed. The letter is a draft until someone has checked it against the record.

EVALUATE
    --strategy LIST             comma-separated: baseline (a form letter, no model), haiku, opus, gemini-... (default baseline)
    --case LIST                 all (default) or comma-separated case ids
    --trials N                  runs per case and strategy (default 1)
    --concurrency N             runs at the same time (default 4)
    --max-run-usd N             cost limit for one run (default 1)
    --max-cost-usd N            cost limit for everything (default 10). No run starts that could go over it
    --timeout-minutes N         time limit for one run (default 10)
    --runs FOLDER               where to record (default runs/)
    --resume                    keep runs that are already recorded and do only the missing ones
  Ends with status 1 if some runs could not be recorded.

VERIFY
  Repeats every recorded tool call, the fact check and the payer's decision, and compares them exactly. Status 1 on any difference.
`;

function number(value: string | undefined, name: string, fallback: number, whole = false): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || (whole && !Number.isInteger(n))) throw new UsageError(`--${name} must be a ${whole ? 'whole ' : ''}number above 0, not "${value}".`);
  return n;
}

const S = { type: 'string' } as const;
const B = { type: 'boolean' } as const;
const COMMANDS = {
  work: {
    'confirm-no-patient-data': B, 'baa-in-place': B, 'dispute-by': S, 'denied-on': S, 'submitted-on': S, payer: S, claim: S, today: S,
    model: S, 'max-run-usd': S, 'timeout-minutes': S,
  },
  evaluate: { strategy: S, case: S, trials: S, concurrency: S, 'max-run-usd': S, 'max-cost-usd': S, 'timeout-minutes': S, runs: S, resume: B },
  verify: { runs: S },
} as const;

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === 'help' || argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  if (!Object.hasOwn(COMMANDS, command)) throw new UsageError(`Unknown command "${command}". Use work, evaluate or verify, or --help.`);
  let parsed: { values: Record<string, unknown>; positionals: string[] };
  try {
    parsed = parseArgs({ args: rest, options: COMMANDS[command as keyof typeof COMMANDS] as ParseArgsOptionsConfig, allowPositionals: command === 'work' });
  } catch (error) {
    throw new UsageError(`${error instanceof Error ? error.message : String(error)}\nRun with --help to see the options.`);
  }
  const text = (name: string) => parsed.values[name] as string | undefined;
  const log = (line: string) => console.log(line);
  const env = join(ROOT, '.env');
  if (existsSync(env)) process.loadEnvFile(env);
  const stop = new AbortController();
  process.once('SIGINT', () => stop.abort());

  const timeoutMs = number(text('timeout-minutes'), 'timeout-minutes', 10) * 60_000;
  const maxRunUsd = number(text('max-run-usd'), 'max-run-usd', 1);
  const runsDir = resolve(text('runs') ?? join(ROOT, 'runs'));

  if (command === 'work') {
    const [folder, ...extra] = parsed.positionals;
    if (!folder || extra.length) throw new UsageError('Give one folder: work <folder>. Put quotes around a path that has spaces.');
    const model = text('model') ?? 'haiku';
    const result = await work({
      folder: resolve(folder), confirmed: parsed.values['confirm-no-patient-data'] === true || parsed.values['baa-in-place'] === true,
      // Checked only once the operator has confirmed, so the refusal comes first.
      driver: { check: () => undefined, runRole: (request) => driverFor(model).runRole(request) },
      model, budgetUsd: maxRunUsd, timeoutMs, claimId: text('claim'), payer: text('payer'), deniedOn: text('denied-on'),
      submittedOn: text('submitted-on'), disputeBy: text('dispute-by'), today: text('today'), log, signal: stop.signal,
    });
    return result.check?.ok ? 0 : 1;
  }

  // Loaded only here, so that real work never touches the simulated payer.
  const { evaluate, resultsTable, verify } = await import('./evaluate.ts');
  if (command === 'verify') return (await verify(runsDir, log)) ? 0 : 1;

  const { CASES, getCase } = await import('../data/index.ts');
  const list = (name: string, fallback: string) => [...new Set((text(name) ?? fallback).split(',').map((s) => s.trim()).filter(Boolean))];
  const ids = list('case', 'all');
  const cases = ids.includes('all') ? CASES : ids.map((id) => {
    const file = CASES.some((c) => c.id === id) ? getCase(id) : undefined;
    if (!file) throw new UsageError(`No case "${id}". Cases: ${CASES.map((c) => c.id).join(', ')}.`);
    return file;
  });
  const { runs, complete } = await evaluate({
    strategies: list('strategy', 'baseline'), cases, trials: number(text('trials'), 'trials', 1, true), concurrency: number(text('concurrency'), 'concurrency', 4, true),
    maxRunUsd, maxCostUsd: number(text('max-cost-usd'), 'max-cost-usd', 10), timeoutMs, outDir: runsDir, resume: parsed.values.resume === true, driverFor, log, signal: stop.signal,
  });
  if (runs.length) console.log(`\n${resultsTable(runs)}`);
  return complete ? 0 : 1;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
