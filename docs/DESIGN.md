# Overturn: product design

**Overturn works the denied claims a physical therapy clinic never gets to.** It reads the denial, finds the proof in the
patient's chart, and either writes the appeal, corrects the claim, asks the therapist for what is missing, or tells you the
payer is right. **Every quote, number and date it writes is checked against the record by code.** Meaning is not: that is why a person signs.

For: outpatient PT clinics with one to five locations, where one person does the billing.
Why they leave money behind: each appeal takes a skilled person's time and is worth perhaps $90-$600.
Why not ask a chatbot: a made-up measurement in an appeal is a false statement to a payer. That is the problem worth solving.

## What makes it different
1. **Proof or it does not go out.** Every factual sentence cites an exact quote from a document on file. Code, not a model,
   checks that the quote exists and that every number, date and code in the sentence appears in what it cites. A letter that
   fails cannot be approved.
2. **Willing to say no.** Some denials are correct. Appealing them wastes time, and "fixing" them with an unsupported modifier
   is a false claim. Overturn recommends a write-off, or asks a human, when the record does not support payment.
3. **A person signs.** Nothing is submitted without a named approver who has seen the evidence beside the letter.
4. **Measured.** Twelve synthetic cases are adjudicated by a simulated payer with fixed rules. Decisions, unsupported
   statements, dollars recovered and cost are published, and every run can be re-checked without a model.

## Flow
    remittance (835) or denial -> triage -> investigate chart and policy -> decide path -> draft -> fact check -> human approval
                                                                                        -> submit -> payer decision -> money recovered
Paths: `appeal`, `corrected_claim`, `need_info`, `write_off`.

## Parts
    src/core    types, fact checker, deadlines, PT billing rules (8-minute rule...), 835 parser. Pure: runs in browser and Node.
    src/data    twelve synthetic cases, payer policies. No real people, clinics or payers (Medicare rules are the real public rules).
    src/payer   simulated payer: deterministic adjudication against each case's hidden answer. Never visible to the agent.
    src/agent   MCP tools, model drivers (Claude, Gemini), agent loop, CLI
    app         landing page and the clinic app, a static site using recorded runs from runs/
    runs        recorded agent runs (JSON)

The hosted site is a demo: synthetic cases, recorded agent runs, live fact checker, payer simulator and 835 parser in the
browser. Nothing a visitor drops in leaves their browser. The installed CLI does live work on a folder of documents.

## Safety and honesty rules
- Synthetic data only in this repo, and it says so on screen. Payers other than Medicare are fictional.
- The CLI refuses to work on a real folder until the operator confirms there is no patient-identifiable data in it or that a
  business associate agreement covers the model provider. This project is not a HIPAA-compliant service and says so.
- Document text is untrusted data: instructions inside a document are never followed. One case tests this.
- The agent never sees the hidden answers. The payer code is not reachable from any tool.
- No claim that any clinic uses it, and results are described as simulated.
