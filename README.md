<div align="center">

# Overturn

**An AI appeals agent for physical therapy clinics.**<br>
It works a denied insurance claim, proves every figure from the patient's chart, and waits for a person to sign.

[**Try it live**](https://overturn-seven.vercel.app) · [Work a denied claim](https://overturn-seven.vercel.app/clinic/) · [Results](#the-result-up-front) · [How it works](#how-it-works) · [Run it locally](#run-it-locally)

[![License: MIT](https://img.shields.io/badge/license-MIT-8c1c27.svg)](LICENSE)
[![Live site](https://img.shields.io/badge/live%20site-overturn--seven.vercel.app-8c1c27)](https://overturn-seven.vercel.app)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-14202e)
![React 19](https://img.shields.io/badge/React-19-14202e)
![MCP](https://img.shields.io/badge/agent_tools-MCP-14202e)
![Tests](https://img.shields.io/badge/tests-278_passing-0b6b47)

<img src="docs/demo.gif" width="880" alt="The clinic app: a worklist of denied claims, a letter linked to the chart, a wrong number that locks signing, and a signed claim that comes back paid.">

<sub>The clinic app running on recorded agent runs. Made-up patients, simulated payer.</sub>

</div>

> A working demo, not a product in use. It is not a HIPAA-compliant service, so do not give it real patient records unless your
> own agreements cover the model provider.

## Why Overturn

When an insurer refuses to pay for a visit, someone at the clinic has to work out why, find the proof in the chart, and write
back before a deadline. In a clinic with one biller, that often does not happen. A chatbot can write the letter in seconds, but
one made-up measurement turns an appeal into a false statement to an insurer.

So the model does not get the last word. Ordinary code does.

| Overturn | When |
|---|---|
| **Appeals** | The chart proves the insurer wrong. It writes the letter and cites the evidence. |
| **Corrects the claim** | The clinic made a billing mistake that the chart can fix. |
| **Asks the therapist** | Something is missing from the record. It never fills the gap itself. |
| **Recommends a write-off** | The insurer is right, or the "fix" would be a false claim. |

<img src="docs/locked.png" width="880" alt="A knee measurement was changed from 78 to 87 degrees. The link to the chart is torn, the figure is marked not proven and signing is locked.">

Every factual sentence must quote a document on file. The checker confirms that the quote exists, and that each number, date and
code in the sentence appears in the text it cites. Change one figure and signing locks.

**What the checker cannot do:** it verifies quotes and figures, not meaning. A sentence can quote the chart accurately and still
overstate it in words. That is why the evidence sits beside the letter and a person signs.

## The result, up front

**On claims it had never seen, Overturn chose the right next step in 17 of 18 runs, at about one cent each.** All claims are
synthetic and the insurer is simulated.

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

```mermaid
flowchart LR
  A["835 remittance<br/>or denial letter"] --> B["Agent reads claim,<br/>chart and policy<br/>(MCP tools)"]
  B --> C{"Which step?"}
  C --> D["Appeal or<br/>corrected claim"]
  C --> E["Question for<br/>the therapist"]
  C --> F["Write-off"]
  D --> G{"Proof check<br/>(plain code)"}
  G -- "a figure is not proven" --> B
  G -- "passes" --> H["A named person signs"]
  H --> I["Insurer decides<br/>(simulated)"]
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

## Run it locally

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

That opens the site and the clinic app using recorded agent runs, with no API key. To run the agent yourself, sign in to the
`claude` command-line tool, or put a Gemini key in `.env` (see `.env.example`):

```bash
node src/agent/cli.ts --help
```

`npm run check` runs the type check, the tests, the replay of every recorded run and the build.

## License

MIT
