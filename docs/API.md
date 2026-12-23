# Module API (build against this)
    src/core/index.ts      re-exports types;
      checkDecision(file: CaseFile, d: Decision): CheckResult          the gate: no approval unless ok
      claimTotals(claim): { billed, paid, denied }                     cents
      daysLeft(file): number                                           disputeBy - today
      timedUnits(minutes: number): number                              8-minute rule
      CPT: Record<string,{name, timed:boolean}>, CARC / RARC: Record<string,string> plain meanings, denialText(line): string
      parseRemittance(text: string): Claim[]                           X12 835; throws RemittanceError with a clear message
      money(cents): string
    src/data/index.ts      CASES: CaseFile[]; getCase(id)              safe to show the agent and the app
    src/data/sample.835    remittance covering several of the cases (exported as SAMPLE_835 string from src/data/sample835.ts)
    src/payer/index.ts     adjudicate(file, decision | null): PayerDecision
                           answerFor(id): { path: Path; recoverable: number; lesson: string }   spoilers: app may show after a decision
    src/agent/cli.ts       evaluate, verify, work <folder>, serve
Case ids: skilled-need, over-threshold, two-regions, same-region, auth-on-file, auth-expired, filed-on-time, unsigned-plan,
too-many-units, true-duplicate, maintenance, missing-minutes
