#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, type ParseArgsOptionsConfig } from 'node:util';
import type { CaseFile } from '../core/types.ts';
import { driverFor } from './run.ts';
import { printable } from './terminal.ts';
import { UsageError, work } from './work.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const HELP = `Overturn works denied physical therapy claims. It drafts; a person at the clinic decides, signs and sends.

  node src/agent/cli.ts work <folder> [options]      work one real denial from a folder of documents
  node src/agent/cli.ts evaluate [options]           test models on the twelve synthetic cases
  node src/agent/cli.ts verify                       re-check every recorded run, without a model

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
  3. Results go to a folder for that claim inside <folder>/overturn/; its full path is printed at the end.
     Read summary.txt first. Beside it: decision.json and, depending on the decision, letter.html (print it from
     a browser), corrected-claim.html or request.html. Working the same claim again replaces them.

  The documents are sent to the model provider. You must state one of:
    --confirm-no-patient-data   nothing in the folder can identify a patient
    --baa-in-place              a business associate agreement covers this model provider and this use
  Options:
    --dispute-by YYYY-MM-DD     last day to dispute. Required unless claim.json has it
    --denied-on YYYY-MM-DD      date of the denial. Required unless claim.json has it
    --submitted-on YYYY-MM-DD   date the claim was first sent
    --payer "Name"              if the remittance does not name the payer
    --claim ID                  which claim, if the remittance has several
    --service-date YYYY-MM-DD   which claim, if several have the same id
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
    --set NAME                  practice (default, twelve cases) or heldout (cases never used to improve the agent)
    --case LIST                 all (default) or comma-separated case ids
    --trials N                  runs per case and strategy (default 1)
    --concurrency N             runs at the same time (default 4)
    --max-run-usd N             cost limit for one run (default 1)
    --max-cost-usd N            cost limit for everything (default 10). No run starts that could go over it
    --timeout-minutes N         time limit for one run (default 10)
    --runs FOLDER               where to record (default runs/, or runs/heldout/ for the heldout set)
    --resume                    keep runs that are already recorded and do only the missing ones
  Ends with status 1 if some runs could not be recorded.

VERIFY
  Repeats every recorded tool call, the fact check and the payer's decision, and compares them exactly. Also fails
  if any case or trial is missing. Checks runs/ and, if it is there, runs/heldout/. Status 1 on any difference.
    --set NAME, --runs FOLDER   check only this set or folder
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
    'confirm-no-patient-data': B, 'baa-in-place': B, 'dispute-by': S, 'denied-on': S, 'submitted-on': S, payer: S, claim: S, 'service-date': S, today: S,
    model: S, 'max-run-usd': S, 'timeout-minutes': S,
  },
  evaluate: { strategy: S, case: S, trials: S, concurrency: S, 'max-run-usd': S, 'max-cost-usd': S, 'timeout-minutes': S, runs: S, resume: B, set: S },
  verify: { runs: S, set: S },
} as const;

let stopCode: number | undefined;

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
  const log = (line: string) => console.log(printable(line));
  const env = join(ROOT, '.env');
  if (existsSync(env)) process.loadEnvFile(env);
  const stop = new AbortController();
  // Stopping goes through the driver, which ends the model's processes and removes its temporary files.
  for (const [name, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]] as const) {
    process.on(name, () => {
      stopCode = code;
      stop.abort();
    });
  }

  const timeoutMs = number(text('timeout-minutes'), 'timeout-minutes', 10) * 60_000;
  const maxRunUsd = number(text('max-run-usd'), 'max-run-usd', 1);

  if (command === 'work') {
    const [folder, ...extra] = parsed.positionals;
    if (!folder || extra.length) throw new UsageError('Give one folder: work <folder>. Put quotes around a path that has spaces.');
    const model = text('model') ?? 'haiku';
    const result = await work({
      folder: resolve(folder), confirmed: parsed.values['confirm-no-patient-data'] === true || parsed.values['baa-in-place'] === true,
      // Checked only once the operator has confirmed, so the refusal comes first.
      driver: { check: () => undefined, runRole: (request) => driverFor(model).runRole(request) },
      model, budgetUsd: maxRunUsd, timeoutMs, claimId: text('claim'), serviceDate: text('service-date'), payer: text('payer'), deniedOn: text('denied-on'),
      submittedOn: text('submitted-on'), disputeBy: text('dispute-by'), today: text('today'), log, signal: stop.signal,
    });
    return result.check?.ok ? 0 : 1;
  }

  // Loaded only here, so that real work never touches the simulated payer.
  const { evaluate, resultsTable, verify } = await import('./evaluate.ts');
  const data = await import('../data/index.ts');
  const sets: Record<string, { cases: CaseFile[]; dir: string }> = {
    practice: { cases: data.CASES, dir: join(ROOT, 'runs') },
    heldout: { cases: (data as { HELD_OUT?: CaseFile[] }).HELD_OUT ?? [], dir: join(ROOT, 'runs', 'heldout') },
  };
  const setName = text('set') ?? 'practice';
  const set = Object.hasOwn(sets, setName) ? sets[setName] : undefined;
  if (!set) throw new UsageError(`--set must be practice or heldout, not "${setName}".`);
  const runsDir = resolve(text('runs') ?? set.dir);

  if (command === 'verify') {
    // With nothing chosen, check everything that is published.
    const both = text('set') === undefined && text('runs') === undefined && existsSync(sets.heldout!.dir);
    let ok = true;
    for (const { cases, dir } of both ? Object.values(sets) : [{ cases: set.cases, dir: runsDir }]) {
      log(`\n${dir}`);
      ok = (await verify(dir, cases, log)) && ok;
    }
    return ok ? 0 : 1;
  }

  const CASES = set.cases;
  if (!CASES.length) throw new UsageError(`The ${setName} set has no cases yet.`);
  const list = (name: string, fallback: string) => [...new Set((text(name) ?? fallback).split(',').map((s) => s.trim()).filter(Boolean))];
  const ids = list('case', 'all');
  const cases = ids.includes('all') ? CASES : ids.map((id) => {
    const file = CASES.find((c) => c.id === id);
    if (!file) throw new UsageError(`No case "${id}" in the ${setName} set. Cases: ${CASES.map((c) => c.id).join(', ')}.`);
    return file;
  });
  const { runs, complete } = await evaluate({
    strategies: list('strategy', 'baseline'), cases, trials: number(text('trials'), 'trials', 1, true), concurrency: number(text('concurrency'), 'concurrency', 4, true),
    maxRunUsd, maxCostUsd: number(text('max-cost-usd'), 'max-cost-usd', 10), timeoutMs, outDir: runsDir, resume: parsed.values.resume === true, driverFor, log, signal: stop.signal,
  });
  if (runs.length) log(`\n${resultsTable(runs)}`);
  return complete ? 0 : 1;
}

// When the terminal has gone away (SIGHUP), failing to print must not stop the clean-up.
for (const stream of [process.stdout, process.stderr]) stream.on('error', () => undefined);

let exitCode = 1;
try {
  exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(printable(error instanceof Error ? error.message : String(error)));
}
process.exitCode = stopCode ?? exitCode;
