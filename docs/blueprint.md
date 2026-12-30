# Relay design and research notes

The optional [n8n agent](agent.md) adds a bounded tool loop after local triage and before any delivery. The five-category model and single-call OpenRouter paths below remain independently selectable. Live intake now also uses the Gmail thread identifier for mailbox-local lookups. Agent mode can reference changed labels via stored embeddings. It never retrains the underlying models.

[Interactive prototype](../Relay.html) · [Workflow layout](../output/pdf/Automation.pdf) · [UI and wireframes](../UI-UX/Review-desk.pdf) · [100-message benchmark](results.md)

## The job

Give one category to each incoming message for one mailbox. A reviewer decides ambiguous cases. The workflow adds approved Relay labels. On a correction it can remove the previous Relay label. Alerts stay inside the local operator console.

| Category | Definition | Example |
| --- | --- | --- |
| Important | A specific action is requested of you by a stated deadline | Please approve this contract by Friday. |
| Requests | A direct request without a stated deadline | Could you share the design notes? |
| Updates | Information or logistics with no requested action | Our meeting moved to Room 6. |
| Receipts | Evidence of a completed payment, order or refund | Your subscription payment was received. |
| Promotions | Optional commercial offer | Take 20% off your next purchase. |

Review is a state. A reviewer assigns one of the five categories by default. The guest demo and local test mailboxes can opt in to [meaning-based custom labels](meaning.md). The live Gmail label map and the evaluation below retain the five original categories. For a mixed message, prioritize a genuine request over background details. A coupon expiry alone does not make an email Important. A meeting date alone is not a deadline for the recipient.

## Workflow layout

```mermaid
flowchart LR
  A[Gmail Trigger] --> B[Limit to ID, subject and snippet]
  B --> C{SQLite claim}
  C -->|Already seen| D[Record skip]
  C -->|New ID| P{Mode}
  P -->|Manual| G
  P -->|Scored| E[Local ML or OpenRouter]
  E --> F{Validate and check policy}
  F -->|Assisted or flagged| G[Review queue]
  G --> H[Record original and human choice]
  H --> I[(Approved labels)]
  F -->|Pass| I
  T[One minute schedule] --> J[Reserve one label]
  I --> J
  J --> K[Gmail Add Label]
  K --> R[Remove prior Relay label on edit only]
  R --> L[Check message and label IDs]
  M[Automatic run failure] --> N[Error Trigger]
  N --> O[Local alert with run ID]
```

**Sample path.** A Manual Trigger and a local sample list replace Gmail intake. The service records simulated labels in SQLite. Both paths use the same embedded classifier and server policy. The browser file uses the same policy with local storage.

**Live intake.** Gmail Trigger polls the Inbox for both read and unread messages. The workflow retains only the Gmail message and thread IDs, up to 250 subject characters and up to 1,600 characters of the available snippet. No attachments, links or remote images are loaded. Gmail snippets can omit context. Empty snippets go to review. The local live review desk uses a Gmail link to check the original in the connected account and keeps the body out of the ledger.

**Model contract.** The Code node uses multinomial Naive Bayes with binary term counts, equal priors and additive smoothing of 0.5. Reasons name up to three influential training words. Out-of-vocabulary text has little evidence. A score describes model preference and is not a calibrated probability. This is the default path. The optional [OpenRouter adapter](openrouter.md) runs at claim time and uses the same output contract.

```json
{
  "category": "Important",
  "confidence": 0.524,
  "reason": "Strongest cues for Important: by, tomorrow, interview."
}
```

Exactly three keys are accepted. The category must be in the table, confidence must be a finite number from 0 to 1 and the plain-text reason must contain 1 to 120 characters. Unknown fields, malformed predictions and invalid values fail to review. The service uses the policy flags calculated at claim time. The model cannot choose an endpoint or supply a Gmail label ID.

**Policy.** A prediction below the selected threshold (default 0.85), missing text, a suspected prompt injection or a mismatch between category and action or deadline evidence causes review. The gate checks for explicit English request and deadline cues before automatically accepting Important. A deadline cue on another category also goes to review. This simple pattern check can miss paraphrases, obfuscated instructions and context outside a snippet. A flagged instruction requires the reviewer to select a category explicitly.

**Review and correction.** On desktop, scan the left list and inspect one message on the right. Mobile uses a list followed by a detail screen. The operator reads the original, checks the model result, optionally adds a note and saves once. The database keeps the original prediction, final category, status, timestamp and correction event. Confirmations remain distinct from corrections. A second submission is rejected. Edit label uses a separate version-checked operation and cannot change in-flight deliveries. The current version does not retrain on feedback. Avoid sensitive notes. The UI shows the most recent 300 events from the persistent log.

## Reliability and failure handling

| Situation | Behavior and recovery |
| --- | --- |
| Same message appears twice | One SQLite file per mailbox. A primary key and a transaction claim the message before scoring. A duplicate takes the skip branch. A new reply has its own ID. |
| Lost claim response or crash after claim | The next delivery cannot start scoring again. After five minutes a stale claim becomes a manual review with an alert. |
| Interrupt after commit | A repeated commit returns the recorded state. The original prediction and final label remain unchanged. |
| Slow provider or transient HTTP error | Failed HTTP nodes make up to three attempts, 1.5 seconds apart. The Gmail label node uses three attempts, 2.5 seconds apart. |
| Label write or response is lost | Each schedule tick reserves one ready row for five minutes. Acknowledgment must match the lease, Gmail message and approved label. An expired lease becomes eligible again. Three expired leases pause the job until the operator checks Gmail and chooses Retry label. |
| Automatic workflow fails | The linked Error Trigger passes a run ID to the console. Open Alerts and inspect n8n. No message text or error stack is forwarded by the HTTP node. The same local service is a shared failure point. |
| Duplicate delivery after acknowledgment | The database retains the message ID. Deleting the database, changing the mailbox alias or purging IDs removes that protection. |

The guarantee is one recorded classification per retained mailbox/message ID. A provider timeout can cause repeated attempts to add the same user label. The project does not promise exactly one remote request or complete recovery of mail that never reached the claim step. Label delivery is intentionally limited to one queued message per minute. Inspect the queue before expanding volume.

## Research to implementation

| Finding | Decision |
| --- | --- |
| Gmail distinguishes the message identifier from the conversation identifier. [Google message resource](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages) | Store the provider message ID per mailbox. A thread can receive a new actionable reply. |
| SQLite can resolve a unique-key conflict without replacing the prior row. [SQLite conflicts](https://www.sqlite.org/lang_conflict.html) | Claim before classification and retain the old decision when an ID repeats. |
| n8n supports scheduled Gmail polling and per-node failure retries. [Gmail Trigger](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.gmailtrigger/) and [node settings](https://docs.n8n.io/workflows/components/nodes/) | Use bounded retries for external work and a separate schedule for label delivery. |
| The n8n failure handler runs for automatic failures. [Error Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.errortrigger/) | Link a separate error workflow, then verify it through a scheduled failure. The manual demo cannot demonstrate this integration. |
| Gmail provides a message-level label mutation, while OAuth permissions can cover sending. [Gmail modify](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/modify), [OAuth scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) and [n8n Gmail operations](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.gmail/message-operations/) | Keep credentials in n8n. Restrict operations to addLabels and removal of a previously assigned Relay label, map only approved user labels, limit workflow editors and avoid exposing tools to a model. |
| External text can contain untrusted instructions. [OWASP prompt injection guidance](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) | Use a word classifier that cannot follow commands. Treat all fields as data, escape output, validate the result and let people inspect suspicious messages. Pattern detection alone is insufficient. |
| n8n supports controlling saved executions. [Execution data guidance](https://docs.n8n.io/hosting/scaling/execution-data/) | Disable saves for successful, failed and manual executions in these exports. Audit operational metadata in SQLite. Keep full error text out of alert requests. |
| Naive Bayes can provide unreliable probability estimates. [scikit-learn model notes](https://scikit-learn.org/stable/modules/naive_bayes.html) | Use 85% as an initial threshold. Measure Important recall, errors among automatic labels and review volume separately. |

## What to improve next

1. **Measure misses first.** The [synthetic evaluation](../output/evaluation.json) produced 21 correct suggestions out of 25. Only two of five Important messages were predicted correctly. The other three went to review. Expand with consented, de-identified examples covering subtle requests, forwarded chains and dates. Include negative cases such as sale expiry and meeting reminders.
2. **Test the full integration.** Validate the original-message link, label IDs, sender privacy, failure trigger and a timed-out acknowledgment in a disposable mailbox. Add an independent health monitor for the local alert service and a catch-up scan for messages missed before intake.
3. **Tune carefully.** Split future data by conversation and time, reserve a final untouched set and report coverage, review rate, Important recall and automatic-label error rate. Compare the current classifier to a larger model on the same cases only if the measured gain warrants the extra privacy and operating cost.
4. **Prepare for shared use.** Add operator authentication, reviewer identity, encrypted storage, an explicit retention policy and rate-limited queue workers. Preserve deduplication keys when removing old review notes. No shared or public deployment is included.
