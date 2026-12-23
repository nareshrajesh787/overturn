# Overturn

**An AI appeals agent for physical therapy clinics. Every quote, number and date it writes is checked against the record.**

When an insurer refuses to pay for a visit, someone at the clinic has to work out why, find the proof in the patient's chart,
and write back before a deadline. In a clinic with one biller, that often does not happen.

Overturn reads the denial and the chart, then does one of four things:

| | When |
|---|---|
| **Appeals** | The chart proves the insurer wrong. It writes the letter and cites the evidence. |
| **Corrects the claim** | The clinic made a billing mistake that the chart can fix. |
| **Asks the therapist** | Something is missing from the record. It never fills the gap itself. |
| **Recommends a write-off** | The insurer is right, or the "fix" would be a false claim. |

A named person approves everything. Overturn never submits anything by itself.

> **Status: working demo.** Patients, clinic and commercial insurers are invented, and the insurer's decisions are simulated.
> No clinic uses this. It is not a HIPAA-compliant service, so do not give it real patient records unless your own agreements
> cover the model provider.

## Why not just ask a chatbot?

A made-up measurement in an appeal is a false statement to an insurer. So the model does not get the last word: ordinary code does.

Every factual sentence must quote a document on file. The checker confirms that the quote exists, and that each number, date and
code in the sentence appears in the text it cites. Change "112 degrees" to "121 degrees" and the letter cannot be approved.

**What the checker cannot do:** it verifies quotes and figures, not meaning. A sentence can quote the chart accurately and still
overstate it in words. That is why the evidence sits beside the letter and a person signs.

![The proof workspace: a figure in the letter was changed, so its link to the chart is torn and signing is locked](docs/workspace.png)

## Try it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

That opens the site and the clinic app, using recorded agent runs. No API key needed.

To run the agent yourself, use a logged-in `claude` command-line tool, or put a Gemini key in `.env` (see `.env.example`):

```bash
node src/agent/cli.ts --help
```

## Results

The agent was improved on twelve practice claims. Then its prompt and the proof checker were frozen, and six new claims were
written by an agent that had not seen the prompt. They were [committed](src/data/heldout) before any model ran on them.

| | Runs | Right path | Passed the proof check | Simulated money recovered | Model cost per claim |
|---|---|---|---|---|---|
| **New claims, Claude Haiku** | 18 | **17** | 18 | $470.24 of $470.24 | $0.011 |
| New claims, form letter without AI | 6 | 2 | 0 | $0 | none |
| Practice claims, Claude Haiku | 36 | 36 | 36 | $931.51 of $938.85 | $0.011 |
| Practice claims, form letter without AI | 12 | 5 | 0 | $0 | none |

Money is the average for one pass over each set. Haiku worked every claim three times.

**The misses.** On one new claim the right answer was to write it off, and in one of three tries the agent asked the clinic a
question instead. On one practice claim it corrected two of three lines, which left $22.03 unpaid.

**What this does not show.** Eighteen invented claims are a small test, and the simulated insurer judges the evidence that was
sent, not how well a letter is written. Real insurers are less predictable. Cost and time are as recorded and cannot be re-checked;
everything else can, with `npm run verify`. The recorded set is 48 practice runs and 24 runs on new claims.

## How it works

```
835 remittance or denial -> read claim, chart and policy -> choose a path -> draft -> proof check -> person approves -> insurer decides
```

| Folder | What it holds |
|---|---|
| `src/core` | Proof checker, billing rules (8-minute rule, deadlines), X12 835 remittance parser. Runs in the browser and Node. |
| `src/agent` | The agent: tools served over MCP, Claude and Gemini drivers, command line. The Gemini driver has not been run against the live service |
| `src/data` | Eighteen invented denied claims with charts and policies: twelve for practice, six held out |
| `src/payer` | Simulated insurer with fixed rules. The agent has no tool that can reach it. |
| `app` | Landing page and clinic app |
| `runs` | Recorded agent runs |

Design choices worth a look:

- **The answers are out of reach.** The agent's tools cannot import the insurer's code, and a test enforces it.
- **Documents are data, not instructions.** One chart contains a message telling AI tools to write off the balance.
- **Runs can be re-checked.** `npm run verify` replays every recorded tool call, proof check and insurer decision without a model.
- **Failures are kept.** A run where the agent gives up or fails the proof check is recorded and counted.

## Checks

```bash
npm run check
```

## License

MIT
