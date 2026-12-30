# Inbox triage automation

**Relay** is a human-reviewed email classifier built with n8n, JavaScript and SQLite. It decides which emails can be labeled automatically and which ones need a person. The model has no mailbox tools. The Gmail workflow changes only Relay labels.

[**Try Relay as a guest**](https://relay-inbox-triage.leorangers77.chatgpt.site) · [**Read the step-by-step workflow guide**](https://relay-inbox-triage.leorangers77.chatgpt.site/guide) · [Guide on GitHub](docs/guide.md)

[Watch the short demo](output/demo.mp4) · [Download the offline inbox](https://raw.githubusercontent.com/dlepighe1/inbox-triage-automation/main/Relay.html) · [Results](docs/results.md) · [Automation brief](output/pdf/Automation.pdf) · [UI/UX case study](UI-UX/Review-desk.pdf)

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

**No setup.** Open the [guest inbox](https://relay-inbox-triage.leorangers77.chatgpt.site) or download [Relay.html](Relay.html) and open the saved file locally. The standalone [Guide.html](Guide.html) can be opened beside it. Both include their own fonts and styling. Choose **Needs review**, open Alex Rivera’s message, change Updates to Requests and save a note. Inspect **Activity**, then **Replay batch**. Open **Labeled** to edit a saved category. Try the Bright Goods message to see an injection flag override a high score.

**Settings → Rules** applies to new messages. Choose Automatic to label passing predictions at 85% or higher, Assisted to review every suggestion, or Manual to skip scoring. **Try a message** accepts fictional text in the offline demo. **Reset inbox** rebuilds the selected dataset using the selected mode. Real mailbox changes require a separately configured service and workflow.

| To try | Go to | Expected result |
| --- | --- | --- |
| Create a personal label | Settings → Labels → Create label | Describe a topic to label new mail by meaning, or use manual and phrase-only rules |
| [Find mail by label](UI-UX/screens/label-filter.png) | Click a saved label on a message | See every email with that built-in or custom label. Choose All mail to clear the filter |
| Follow a correction | Inbox → Needs review → Save label → Activity | The queue shrinks and the log shows the change, note and time |
| Switch between work, shopping and campus | Settings → Inboxes | Confirm to reload with nine examples and your current rules |
| Use your own fictional examples | Settings → Inboxes → CSV or JSON example | Validate and load 1–200 rows with subject and text, up to 1 MiB |
| Test recovery | Run simulation → Delivery failure → Alerts | Open the notice, restore delivery and check Activity |
| Check suspicious content | Run simulation → Suspicious message | A safety flag holds the message until a person decides |
| Rehearse with your own Gmail | Settings → Gmail → [private setup](docs/gmail-setup.md#private-preview) | A separate local n8n workflow reads up to ten messages and simulates all decisions in memory |

**Classify by meaning.** Open Labels → Use an example. Saving a new or edited label rechecks the demo inbox and keeps your manual decisions. In Automatic mode, clear matches also get labeled on arrival. Low scores, conflicts and close calls wait for review. The bundled English model runs locally, including in the downloadable HTML. The five-category benchmark stays independent. [Model, limits and optional n8n setup](docs/meaning.md) · [Guest walkthrough](docs/guide.md#create-your-own-labels)

Imports and decisions stay in tab storage. Use only made-up or anonymized text. The public demo uses local classification and never asks for Gmail credentials. The [hosted counter](hosting/worker.mjs) records aggregate UTC daily opens and estimated browser counts. There is no public report endpoint. Refreshes and confirmed inbox changes in a tab on the same day do not increment the count. See the [guide](docs/guide.md) for the limits of these estimates.

**Run with n8n.** Use Node 22.13+ with built-in SQLite and a self-hosted n8n process on the same computer. No dependency install is needed for the checked-in demo or server.

```sh
npm start
```

1. Start local n8n in another terminal if needed. Use its [workflow import](https://docs.n8n.io/workflows/export-import/) to open [01-demo.json](exports/01-demo.json).
2. Execute it, then open [the SQLite review console](http://127.0.0.1:4391). Use the numeric address. A fresh ledger yields nine decisions from ten deliveries. Five get simulated labels and four need review. Run it again for ten extra skips.
3. For a read-only rehearsal, use [04-gmail-preview.json](exports/04-gmail-preview.json) with [private preview setup](docs/gmail-setup.md#private-preview) on port 4393.
4. To test actual label changes, follow [Gmail setup](docs/gmail-setup.md) with [02-gmail.json](exports/02-gmail.json) and [03-alert.json](exports/03-alert.json). [OpenRouter setup](docs/openrouter.md) is optional. All exports are inactive. No keys are included. The URLs assume a same-host process, so n8n Cloud or container networks need separate secured configuration.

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
- Stop the server before smoke testing. The smoke test uses ports 4391, 4393, 58978 and 58979, a fresh temporary n8n home, a synthetic HTTP 503 and two manual demo runs. It also exercises a separate copy of the preview with a synthetic data source in place of the Gmail read step. It assumes standard Windows npm-global n8n. Elsewhere set `N8N_BIN` to the actual n8n JavaScript CLI entry point.
- `npm ci --ignore-scripts` and `npm run build` regenerate HTML and workflow templates. `npm run export` imports those templates into isolated n8n, exports all four, strips instance metadata, verifies the graph matches and checks for secret patterns. Use `exports/` for distribution.
- Run `python scripts/guest.py` for guest browser tests of simulated deliveries, private imports, reloads, responsive layouts and aggregate counters. Run `node scripts/build.mjs` to regenerate just the two browser pages from their source and [guide](docs/guide.md).
- For screenshots, screen recording and the two PDFs, run `python scripts/screens.py`, `python scripts/demo.py` and `python scripts/brief.py` on Windows with Playwright Chromium, FFmpeg, ReportLab, Segoe UI and Consolas available.

## Boundaries

Verified locally with Node 22.24.0 and n8n 2.8.4. The JavaScript demo runs without the Python task runner. Gmail OAuth, live model inference and automatic error-trigger delivery require separate verification. The live workflow checks the message ID and label IDs after each change. It never sends, replies to, deletes or archives mail. Provider timeouts may repeat an idempotent label operation. SQLite prevents a second recorded classification per retained message ID.

Use a trusted single-user workstation. No shared login is provided. Do not expose the service to the internet. Read the [workflow design and limits](docs/blueprint.md) before connecting mail. UI/UX materials live in [UI-UX](UI-UX/). The bundled [Tabler icons](https://github.com/tabler/tabler-icons) and [DM Sans](https://github.com/googlefonts/dm-fonts) retain their MIT and OFL notices in the standalone files.
