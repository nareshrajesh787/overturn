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

## Try it

Needs Node 24 or newer.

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

RESULTS_PENDING

## How it works

```
835 remittance or denial -> read claim, chart and policy -> choose a path -> draft -> proof check -> person approves -> insurer decides
```

| Folder | What it holds |
|---|---|
| `src/core` | Proof checker, billing rules (8-minute rule, deadlines), X12 835 remittance parser. Runs in the browser and Node. |
| `src/agent` | The agent: tools served over MCP, Claude and Gemini drivers, command line |
| `src/data` | Twelve invented denied claims with charts and policies |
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
