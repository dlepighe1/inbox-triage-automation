# Relay · Human-supervised email triage in n8n

Relay sorts incoming email into five labels and decides **which emails are safe to label automatically and which need a person**. It combines n8n workflows, an n8n AI Agent with six tools, a local classifier and a SQLite review desk. The model never touches the mailbox.

[**Try it in your browser**](https://relay-inbox-triage.leorangers77.chatgpt.site) · [Watch the demo](output/demo.mp4) · [Guide](docs/guide.md) · [Results](docs/results.md)

![Relay showing nine synthetic emails, a review flag and an editable suggestion](UI-UX/screens/inbox.png)

## How it works

```mermaid
flowchart LR
   A[Gmail or sample inbox] --> B{Claim message ID}
   B -->|Duplicate| C[Skip and log]
   B -->|New| D{Mode}
   D -->|Manual| G[Human review]
   D -->|Automatic or assisted| E[Local ML or OpenRouter]
   D -->|Agent mode| T{Local triage}
   T -->|Risk| G
   T -->|Clear| F
   T -->|Needs context| A1[n8n AI Agent]
   A1 <--> A2[Six case tools]
   A1 --> F
   E --> F{Schema, confidence and safety}
   F -->|Uncertain or assisted| G
   F -->|Eligible| H[(Label queue)]
   G -->|Log decision| H
   H --> I[Apply and verify Relay label]
   J[Automatic run failure] --> K[Local Alerts]
```

- **Safety checks override the model.** Prompt injection, credential requests, failed payments and known scam wording always go to a person, whatever the score.
- **Every decision can be traced.** The inspector shows the checks, tool calls and reason. Activity records each correction.
- **Failures are handled.** Repeat deliveries are skipped, temporary errors are retried, and paused deliveries raise an alert.
- **Corrections are remembered.** Agent mode looks up similar past corrections before it suggests a label.

## Watch each flow

Every clip is recorded by a script that also checks the result.

| Flow | What it shows |
| --- | --- |
| [Review](output/flows/01-review.mp4) | Correct an uncertain suggestion and see it logged |
| [Prompt injection](output/flows/02-safety.mp4) | An email that instructs the classifier is held |
| [Scams](output/flows/03-scams.mp4) | An account scam and a failed payment are held |
| [Custom labels](output/flows/04-meaning.mp4) | Describe a label in plain words and match by meaning |
| [Find](output/flows/05-find.mp4) | Filter by label, search and sort by confidence |
| [Recovery](output/flows/06-recovery.mp4) | Three failed deliveries, an alert and one clean restore |
| [Duplicates](output/flows/07-duplicates.mp4) | A full replay changes nothing |
| [Control levels](output/flows/08-modes.mp4) | Automatic, assisted and manual |
| [Import](output/flows/09-imports.mp4) | Validate and load a CSV |
| [Insights](output/flows/10-insights.mp4) | Agreement, cost and a recorded agent run |
| [n8n intake](output/flows/11-n8n-intake.mp4) | Real n8n fills the live console and recovers from an HTTP 503 |
| [n8n AI Agent](output/flows/12-n8n-agent.mp4) | The real agent calls tools and asks for review. Model replies are simulated |

## Results

All test emails were written and labeled by an AI assistant. They show how the policy behaves, not real-world accuracy.

| 100 synthetic emails | Labeled automatically | Of those, correct | Sent to a person |
| --- | ---: | ---: | ---: |
| Keyword rules | 100 | 64 | 0 |
| Local model alone | 100 | 77 | 0 |
| **Local model + Relay policy** | 45 | **45** | 55 |

**Known weakness.** Relay judges wording, not the sender. It holds all 9 scam examples used to write its rules, but [only 5 of 12 new ones](output/stress.json). A meaning-based detector did better, but also flagged over 40 of the 100 ordinary emails, so it was left out. Checking the sender is the next step.

## Run it

Needs Node 22.13+ and, for the workflows, a local n8n. No install step or API key.

```sh
npm start
```

Import [01-demo.json](exports/01-demo.json) into n8n, execute it, then open http://127.0.0.1:4391. See [running and testing](docs/development.md), [the AI Agent](docs/agent.md), [OpenRouter](docs/openrouter.md) and [Gmail](docs/gmail-setup.md).

## Not verified yet

- Live model calls through OpenRouter, including cost and accuracy
- Labeling a real Gmail account
- Accuracy against human labels, and time saved

Relay is for one person on one trusted computer. It has no login, so do not expose it to the internet. It never sends, replies to, deletes or archives mail.

[MIT license](LICENSE). The [embedding model](models/LICENSE), [Tabler icons](https://github.com/tabler/tabler-icons) and [DM Sans](https://github.com/googlefonts/dm-fonts) keep their own licenses. More: [workflow design](docs/blueprint.md) · [automation brief](output/pdf/Automation.pdf) · [UI/UX case study](UI-UX/Review-desk.pdf)
