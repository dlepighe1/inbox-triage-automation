# Inbox triage automation

**Relay** is a human-reviewed email classifier built with n8n, JavaScript and SQLite. It decides which emails can be labeled automatically and which ones need a person. The model has no mailbox tools. The Gmail workflow changes only Relay labels.

[Watch the 23-second demo](output/demo.mp4) · [Download the offline inbox](https://raw.githubusercontent.com/dlepighe1/inbox-triage-automation/main/Relay.html) · [Results](docs/results.md) · [Automation brief](output/pdf/Automation.pdf) · [UI/UX case study](UI-UX/Review-desk.pdf)

![Relay showing all nine synthetic emails, a review flag and an editable suggestion](UI-UX/screens/inbox.png)

## What counts as Important?

Someone asks **you** to take a **specific action** by a **stated deadline**. Requests lack a deadline. Updates convey information. Receipts document completed transactions. Promotions offer optional purchases. Review is a workflow state, not a sixth category.

```mermaid
flowchart LR
   A[Gmail or sample inbox] --> B{Claim message ID}
   B -->|Duplicate| C[Skip and log]
   B -->|New| D{Mode}
   D -->|Manual| G[Human review]
   D -->|Automatic or assisted| E[Local ML or OpenRouter]
   E --> F{Schema, confidence and safety}
   F -->|Uncertain or assisted| G
   F -->|Eligible| H[(Label queue)]
   G -->|Log decision| H
   H --> I[Apply and verify Relay label]
   J[Automatic run failure] --> K[Local Alerts]
```

The default local model returns three validated fields. This example comes from the interview invitation in the demo.

```json
{"category":"Important","confidence":0.524,"reason":"Strongest cues for Important: by, tomorrow, interview."}
```

## Try it

**No setup.** Download [Relay.html](Relay.html) and open the saved file locally. It embeds the classifier, styles, icons and synthetic mailbox. Choose **Needs review**, open Alex Rivera’s message, change Updates to Requests and save a note. Inspect **Activity**, then **Replay batch**. Open **Labeled** to edit a saved category. Try the Bright Goods message to see an injection flag override a high score.

**Classification setup** applies to new messages. Choose Automatic to label passing predictions at 85% or higher, Assisted to review every suggestion, or Manual to skip scoring. **Try a message** accepts fictional text in the offline demo. **Reset demo** replaces that local sample history using the selected mode. Real mailbox changes require a separately configured service and workflow.

**Run with n8n.** Use Node 22.13+ with built-in SQLite and a self-hosted n8n process on the same computer. No dependency install is needed for the checked-in demo or server.

```sh
npm start
```

1. Start local n8n in another terminal if needed. Use its [workflow import](https://docs.n8n.io/workflows/export-import/) to open [01-demo.json](exports/01-demo.json).
2. Execute it, then open [the SQLite review console](http://127.0.0.1:4391). Use the numeric address. A fresh ledger yields nine decisions from ten deliveries. Five get simulated labels and four need review. Run it again for ten extra skips.
3. For a test mailbox, follow [Gmail setup](docs/gmail-setup.md) with [02-gmail.json](exports/02-gmail.json) and [03-alert.json](exports/03-alert.json). [OpenRouter setup](docs/openrouter.md) is optional. All exports are inactive. No keys are included. The URLs assume a same-host process, so n8n Cloud or container networks need separate secured configuration.

## Comparison on 100 synthetic messages

An AI assistant wrote and labeled this development set before running either classifier. It is separate from the 50 training examples. The independent, human-labeled study is still pending.

| Approach | Correct automatic labels | Important mislabeled | Important held | False Important alerts | Review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keyword rule | 64 / 100 | 11 | 0 | 8 | 0 |
| Local model alone | 77 / 100 | 7 | 0 | 8 | 0 |
| Local model + policy | 46 / 46 | 0 | 11 | 0 | 54 |

The policy alerted immediately on **9 of 20** Important examples. Eleven waited for a person. The automatic subset had zero errors in this small synthetic run. This does not predict production accuracy. Each local approach costs $0 in model API fees. [Results and assumptions](docs/results.md) explain time estimates, potential costs and the separate [blind human-labeling tool](Label-study.html).

## Reproduce the checks

```sh
npm test
npm run benchmark
npm run smoke
```

- The Node tests exercise output validation, injection checks, idempotency, stale claims, reviewer edits, lease recovery, a mocked OpenRouter transport and input separation.
- The benchmark writes per-message [results](output/benchmark.json). No model is run on the blind study by these commands.
- Stop the server before smoke testing. The smoke test uses ports 4391, 58978 and 58979, a fresh temporary n8n home, a synthetic HTTP 503 and two manual n8n CLI runs. It assumes standard Windows npm-global n8n. Elsewhere set `N8N_BIN` to the actual n8n JavaScript CLI entry point.
- `npm ci --ignore-scripts` and `npm run build` regenerate HTML and workflow templates. `npm run export` imports those templates into isolated n8n, exports all three, strips instance metadata, verifies the graph matches and checks for secret patterns. Use `exports/` for distribution.
- For screenshots, screen recording and the two PDFs, run `python scripts/screens.py`, `python scripts/demo.py` and `python scripts/brief.py` on Windows with Playwright Chromium, FFmpeg, ReportLab, Segoe UI and Consolas available.

## Boundaries

Verified locally with Node 22.24.0 and n8n 2.8.4. The JavaScript demo runs without the Python task runner. Gmail OAuth, live model inference and automatic error-trigger delivery require separate verification. The live workflow checks the message ID and label IDs after each change. It never sends, replies to, deletes or archives mail. Provider timeouts may repeat an idempotent label operation. SQLite prevents a second recorded classification per retained message ID.

Use a trusted single-user workstation. No shared login is provided. Do not expose the service to the internet. Read the [workflow design and limits](docs/blueprint.md) before connecting mail. UI/UX materials live in [UI-UX](UI-UX/). The bundled [Tabler icons](https://github.com/tabler/tabler-icons) and [DM Sans](https://github.com/googlefonts/dm-fonts) retain their MIT and OFL notices in the standalone files.
