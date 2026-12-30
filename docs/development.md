# Run, test and rebuild Relay

## Walkthroughs

**Explore the agent without credentials.** Run `npm run smoke:agent` with a local n8n installation. To inspect the graph visually, import the inactive [demo worker](../exports/05-agent-demo.json). Use [06-agent-gmail](../exports/06-agent-gmail.json) only with the separate disposable mailbox setup. No provider key belongs in either workflow. [Walkthrough and limitations](agent.md)

**Try a safety check.** In the downloaded demo choose **Try a message**. Enter “Your payment was not received.” Open **Decision inspector** to see why review overrides the suggestion. Correct the category and inspect **Insights** for the change. Reviewer agreement reflects decisions a person has checked. Open **View a recorded n8n agent run** under Insights for an example trace from the isolated test.

**No setup.** Open the [guest inbox](https://relay-inbox-triage.leorangers77.chatgpt.site) or download [Relay.html](../Relay.html) and open the saved file locally. The standalone [Guide.html](../Guide.html) can be opened beside it. Both include their own fonts and styling. Choose **Needs review**, open Alex Rivera’s message, change Updates to Requests and save a note. Inspect **Activity**, then **Replay batch**. Open **Labeled** to edit a saved category. Try the Bright Goods message to see an injection flag override a high score.

**Settings → Rules** applies to new messages. Choose Automatic to label passing predictions at 85% or higher, Assisted to review every suggestion, or Manual to skip scoring. **Try a message** accepts fictional text in the offline demo. **Reset inbox** rebuilds the selected dataset using the selected mode. Real mailbox changes require a separately configured service and workflow.

| To try | Go to | Expected result |
| --- | --- | --- |
| Create a personal label | Settings → Labels → Create label | Describe a topic to label new mail by meaning, or use manual and phrase-only rules |
| [Find mail by label](../UI-UX/screens/label-filter.png) | Click a saved label on a message | See every email with that built-in or custom label. Choose All mail to clear the filter |
| Follow a correction | Inbox → Needs review → Save label → Activity | The queue shrinks and the log shows the change, note and time |
| Switch between work, shopping and campus | Settings → Inboxes | Confirm to reload with nine examples and your current rules |
| Use your own fictional examples | Settings → Inboxes → CSV or JSON example | Validate and load 1–200 rows with subject and text, up to 1 MiB |
| Test recovery | Run simulation → Delivery failure → Alerts | Open the notice, restore delivery and check Activity |
| Check suspicious content | Run simulation → Suspicious message | A safety flag holds the message until a person decides |
| Rehearse with your own Gmail | Settings → Gmail → [private setup](gmail-setup.md#private-preview) | A separate local n8n workflow reads up to ten messages and simulates all decisions in memory |

**Classify by meaning.** Open Labels → Use an example. Saving a new or edited label rechecks the demo inbox and keeps your manual decisions. In Automatic mode, clear matches also get labeled on arrival. Low scores, conflicts and close calls wait for review. The bundled English model runs locally, including in the downloadable HTML. The five-category benchmark stays independent. [Model, limits and optional n8n setup](meaning.md) · [Guest walkthrough](guide.md#create-your-own-labels)

Imports and decisions stay in tab storage. Use only made-up or anonymized text. The public demo uses local classification and never asks for Gmail credentials. The [hosted counter](../hosting/worker.mjs) records aggregate UTC daily opens and estimated browser counts. There is no public report endpoint. Refreshes and confirmed inbox changes in a tab on the same day do not increment the count. See the [guide](guide.md) for the limits of these estimates.

## Run the sample workflow

**Run with n8n.** Use Node 22.13+ with built-in SQLite and a self-hosted n8n process on the same computer. No dependency install is needed for the checked-in demo or server.

```sh
npm start
```

1. Start local n8n in another terminal if needed. Use its [workflow import](https://docs.n8n.io/workflows/export-import/) to open [01-demo.json](../exports/01-demo.json).
2. Execute it, then open [the SQLite review console](http://127.0.0.1:4391). Use the numeric address. A fresh ledger yields nine decisions from ten deliveries. Five get simulated labels and four need review. Run it again for ten extra skips.
3. For a read-only rehearsal, use [04-gmail-preview.json](../exports/04-gmail-preview.json) with [private preview setup](gmail-setup.md#private-preview) on port 4393.
4. To test actual label changes, follow [Gmail setup](gmail-setup.md) with [02-gmail.json](../exports/02-gmail.json) and [03-alert.json](../exports/03-alert.json). [OpenRouter setup](openrouter.md) is optional. All exports are inactive. No keys are included. The URLs assume a same-host process, so n8n Cloud or container networks need separate secured configuration.

## Reproduce the checks

```sh
npm test
npm run benchmark
npm run challenge
npm run stress
npm run smoke
npm run smoke:agent
```

- The Node tests exercise output validation, injection checks, idempotency, stale claims, reviewer edits, lease recovery, a mocked OpenRouter transport and input separation.
- The benchmark writes per-message [results](../output/benchmark.json). No model is run on the blind study by these commands.
- Stop the server before smoke testing. The smoke test uses ports 4391, 4393, 58978 and 58979, a fresh temporary n8n home, a synthetic HTTP 503 and two manual demo runs. It also exercises a separate copy of the preview with a synthetic data source in place of the Gmail read step. Add `demo` or `preview` after `node scripts/smoke.mjs` to run one half. The preview half can run beside the agent test. It assumes standard Windows npm-global n8n. Elsewhere set `N8N_BIN` to the actual n8n JavaScript CLI entry point.
- `npm ci --ignore-scripts` and `npm run build` regenerate HTML and workflow templates. `npm run export` imports those templates into isolated n8n, exports all six, strips instance metadata, verifies the graph matches and checks for secret patterns. Use `exports/` for distribution.
- [CI](../.github/workflows/ci.yml) runs offline checks on pushes and pull requests. [Timed comparison](../Timing-study.html) and [blind labels](../Label-study.html) are separate studies. See [measurement protocol](results.md) for cost and pilot reporting.
- Run `python scripts/flows.py` to check and record each guest flow as its own video. `python scripts/n8n_flow.py intake` and `agent` do the same for the console while real n8n drives it. Run `python scripts/guest.py` for guest browser tests of simulated deliveries, private imports, reloads, responsive layouts and aggregate counters. Run `node scripts/build.mjs` to regenerate just the two browser pages from their source and [guide](guide.md).
- For screenshots, screen recording and the two PDFs, run `python scripts/screens.py`, `python scripts/demo.py` and `python scripts/brief.py` on Windows with Playwright Chromium, FFmpeg, ReportLab, Segoe UI and Consolas available.

## What was verified

Verified locally with Node 22.24.0 and n8n 2.8.4. The JavaScript demo runs without the Python task runner. Gmail OAuth, live model inference and automatic error-trigger delivery require separate verification. The live workflow checks the message ID and label IDs after each change. It never sends, replies to, deletes or archives mail. Provider timeouts may repeat an idempotent label operation. SQLite prevents a second recorded classification per retained message ID.
