# Relay’s n8n agent

[Demo worker](../exports/05-agent-demo.json) · [Disposable Gmail worker](../exports/06-agent-gmail.json) · [Policy](../src/policy.mjs) · [Model adapter](../src/agent.mjs) · [Local gateway](../src/gateway.mjs)

## What the agent controls

The [n8n AI Agent](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/tools-agent/) chooses which tools to call, reads their results and proposes one of five labels. It can require human review. It has no Gmail, arbitrary network, file, shell or general SQL tool. The service owns message selection and final authorization. The separate label worker still verifies every write.

```mermaid
flowchart TD
  I[01 sample or 02 Gmail intake] --> S{New message ID?}
  S -->|No| D[Skip duplicate]
  S -->|Yes| R{Agent mode}
  R -->|Sensitive, disputed or withdrawn| H[Human review]
  R -->|Clear and no related history| L[Local decision]
  R -->|Uncertain or related history| Q[In-memory queue]
  Q --> W[05 demo or 06 Gmail worker]
  W --> A[n8n AI Agent]
  A <--> M[Local model gateway to OpenRouter]
  A <--> T[Six scoped Code Tools]
  A --> V{Validate output, evidence and policy}
  V -->|Failure, conflict or assisted| H
  V -->|Eligible| B[Approved label]
  L --> B
  H -->|Reviewer approves| B
  B --> G[Simulate or apply and verify]
```

The normal local and single-call OpenRouter modes still work independently. The offline HTML and read-only Gmail preview cannot run the remote agent. Agent mode uses the original five labels. Custom semantic labels remain local to the guest, sample and preview paths.

## What you can run without a key

Use Node 22.13+ with the project's dependencies and a local n8n CLI. Open PowerShell in the project. Stop other Relay test services before the smoke tests. Set `N8N_BIN` to the actual n8n JavaScript entry point if it is outside Windows npm-global.

```powershell
npm.cmd test
npm.cmd run challenge
npm.cmd run smoke:agent
```

The last command creates an isolated n8n home and temporary local credentials. The real agent and two Code Tools run against a scripted model transport. The test checks a verified deadline observation and a human-review veto on a 97% suggestion. It never calls OpenRouter or Gmail. Model usefulness, real costs and Gmail performance need separate tests.

## Connect the demo when ready

**No remote calls are required for local development.** Starting the service does not itself call a provider. A probe or remote model run can incur charges. Do not activate a remote path without deciding on a spending limit and permitted data. Use a dedicated key, keep it outside chat and Git, and choose a model and provider route that support [tool calling](https://openrouter.ai/docs/guides/features/tool-calling), required tool selection and your privacy constraints. The single-call classifier and probe additionally need strict JSON schema. A successful probe proves only that single call works.

1. Use a fresh demo database for a new walkthrough. Previously claimed sample IDs are skipped. To preserve prior work, use another checkout if needed. Create a random local Relay token of at least 32 characters in a password manager. This token must be different from every cloud credential.
2. Start self-hosted n8n in a separate terminal without the OpenRouter key. Start Relay with `.\scripts\setup.ps1 -Mailbox Demo -OpenRouter`. Enter the local token, then the provider/model ID, a reasoning effort (`low` for models that always reason, such as GLM 5.3) and the masked key at the prompts. The script restores prior process variables on exit. Relay reads no .env file.
3. Import [01-demo](../exports/01-demo.json) and [05-agent-demo](../exports/05-agent-demo.json) into n8n. Keep unpublished. In the worker, select an **HTTP Header Auth** credential on **Take one case** and **Validate recommendation**. Set its header name to `X-Relay-Key` and value to the local token.
4. On **Relay via OpenRouter**, use a new **OpenAI API** credential for the local gateway. Before saving it, set its **Base URL** to `http://127.0.0.1:4391/agent/v1` and its API key to the same **local Relay token**. Check the node also has that exact base URL and model ID `relay-agent`. This node speaks the OpenAI-compatible protocol to Relay. Only Relay holds the real OpenRouter key. Never use the local token on a public endpoint. Never enter a provider key in this node.
5. On the [local demo](http://127.0.0.1:4391) choose **Settings → Rules → Assisted → n8n AI Agent**. Read the consent and save only when ready for external inference. Open **01** and execute it once. Immediately run **05** once per pending case, or use its ten-second schedule in a controlled test. Stop the worker after the queue drains. A manual execution with no pending cases ends after the first HTTP node.
6. In the desk, open **Decision inspector**, **Insights** and **Activity**. Check a trace and the review reason. Do not count a case with no verified tool observation as an agent success. Switching to local only affects new intakes. Stop remote workers and restart Relay without `-OpenRouter` to disable the connection. Untreated scoring jobs expire to review after five minutes.

## Which tools can run

| Tool | Result scoped to this case |
| --- | --- |
| `getThreadContext` | Up to three earlier locally observed decisions and status signals in the same Gmail thread. No historical mailbox fetch. |
| `searchPastCorrections` | Up to three changed label pairs and similarity scores from this mailbox. |
| `extractDeadline` | A literal time phrase when detected and separate request and deadline signals. |
| `checkTransactionStatus` | Completion language, unsettled language or unknown. This is textual evidence only. |
| `assessRisk` | Policy flags for changes, quoted context or other concerns. |
| `requestHumanReview` | A binding veto of automatic labeling. |

Each tool returns only its named slice of a case snapshot. The worker receives a random handle and those slices. Relay reconstructs the prompt with the subject (250 characters maximum), excerpt (1,600 maximum), local category and verified tool results. The model sees neither the handle nor the Gmail message or thread IDs. It may still see personal information in text. Relay rejects unverified tool observations, arguments, repeated tools, invalid responses and mismatched final output. Four model rounds maximum with at most one transient retry per round. An agent execution that loses contact with Relay eventually goes to review. The web desk shows observed tool outcomes, never private model reasoning.

Agent mode stores 256-dimensional message embeddings in the local SQLite ledger for eligible mail. Embeddings can reveal information. Up to 500 recent candidates are retained in addition to reviewed corrections. Retrieval scans the latest 500 corrected examples with cosine similarity at least 0.68. Raw mail, vectors, notes and identifiers are excluded from correction tool output. **Insights → Forget** deletes that example's vector for future intake. It preserves audit entries and snapshots of already queued cases. Relay holds proposals that disagree with a retrieved correction or follow a prior risk flag, even if the model skips that tool. Interpret similar examples cautiously. Neither the base classifier nor the embedding weights are retrained.

## Disposable Gmail pilot

Start with [04 read-only preview](gmail-setup.md#private-preview) using `.\scripts\setup.ps1 -Mailbox Preview`. Authenticate only the disposable account in n8n using [Google OAuth setup](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/). Gmail passwords and OAuth secrets never belong in Relay.

For a local-only label test use `.\scripts\setup.ps1 -Mailbox Gmail` and follow [Gmail setup](gmail-setup.md#configuration) for the five label IDs, 02 and 03. Use Assisted first. Test a positive transaction, a reversal, a withdrawn task, a suspicious request, a duplicate and a correction. Verify actual labels on the disposable account. Keep sensitive and real-world mail out of the test.

Only with separate permission to send disposable Gmail excerpts to OpenRouter, restart with `-Mailbox Gmail -OpenRouter`. Import **06** in place of **05**, use port **4392** in both local credential and model base URL, select the test mailbox's Relay header credential, and link 03 in worker error settings. Pick Assisted and agent mode. Never reuse the demo worker credentials for the mailbox. Delivery is limited to one label per minute. A burst can exceed the worker queue's five-minute window.

For seven days, record delivery time, missed or late messages, observed wrong labels, review effort and any required recovery independently. Run `npm.cmd run pilot` each day with the disposable service running. Inspect `.local/pilot.json`, a rolling seven-UTC-day aggregate, and compare Gmail against the ledger. An intake count cannot detect mail missed before intake. Disable workflows after the test, revoke temporary credentials, and retain only the evidence you intend to keep. No automated pilot, live verification or production approval is implied.
