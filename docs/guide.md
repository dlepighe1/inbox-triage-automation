# How Relay works

## A two-minute tour

Relay begins with five categories. In the guest demo you can also create your own labels. You decide how much to automate. No workflow sends, replies to, archives or deletes mail.

1. Open **Inbox**. All mail shows every message, including those still waiting for a decision. The default work inbox starts with nine examples. Four need review under the default rules.
2. Choose **Needs review** and open Alex Rivera’s message. Read the request. The sender asks for help without a deadline. Pick **Requests**, add an optional note and save. The row leaves the review list. Find it under **Labeled**.
3. Open **Activity**. Look for the earlier suggestion, your decision and your note. You can still use **Edit label** from the inbox. Corrections record your judgment without retraining the model.
4. Return to **Inbox**. Choose **Run simulation** and try **Delivery failure**. After three attempts, open the alert and choose **Restore delivery**. Look for one new message. Try **Duplicate delivery** to see an existing ID skipped.

**Find mail by label.** Click a label on a message to see every email with that label, including your own custom labels. Only saved labels count. Choose **All mail** or click the **×** to clear the filter.

## Choose a mailbox

**Guest demo** runs on your device. The Sim account is already open. It imitates an inbox with incoming messages, labels and failures. The public site runs the same local classifier as the workflow. It does not connect to n8n or Google.

**Settings → Inboxes** lets you choose Work & interviews, Orders & payments, Campus life or a file. Check the selection, choose **Switch & reload** and confirm. Cancel keeps your current work. Confirming replaces the messages, notes and history in this tab and keeps the classification rules.

**Settings → Sim account** lets you add a fictional request, test suspicious wording, replay a message or simulate an outage. **Try a message** accepts a subject of 1–180 characters and a message of 1–1,600 characters and lets you change the mode for just that message. Use fictional text. **Replay batch** repeats the original set plus its first message. **Reset inbox** rebuilds the original set with your current rules and clears additions and activity.

**Settings → Gmail** links to a private test on your own computer. Connect a test Gmail account inside your own n8n. Preview reads at most ten messages per run and simulates changes. The separate live workflow can apply labels. You never enter Google credentials in the guest demo.

## Needs review and Activity

**Needs review** is the work waiting for you. Open this filter in the inbox to see uncertain predictions, safety flags, custom phrase matches and messages held by Assisted or Manual mode. Read the message, confirm or change the label and save. That takes it off the list. This pause protects you when the model is unsure or a message tries to influence it.

**Activity** is the record of what happened. Use it to see why a message waited, when a reviewer corrected a suggestion or whether a retry was skipped. Select a subject to reopen the current message. An older Review entry stays visible after you decide. The Needs review filter tells you what still needs attention.

For example, Relay suggests Updates for Alex’s email. You choose Requests and add “He’s asking for feedback.” The message leaves Needs review. Activity shows **Updates → Requests** with your note. You can now explain both the mistake and the correction.

## Create your own labels

1. Open **Labels** in the guest inbox. Choose **Use an example** to fill in a label, its meaning and a practice email. This preview leaves your inbox unchanged.
2. Try **Job applications** with the meaning **Interviews, recruiting and hiring conversations**. Check **Classify by meaning** and leave Match phrases blank. A new meaning enables the checkbox. For a label you made before this feature was available, use the pencil, turn on the checkbox and save.
3. Expand **Test a message**. Use “Next steps” as the subject and “Are you available to meet our recruiter to discuss the role?” as the text. See which label would win and whether Relay would apply it. Change the definition to see how it affects the result.
4. Choose **Create label** and then **Try a message** in the inbox. Submit the same example in Automatic mode. A strong match appears in **Labeled**. Choose **How the AI chose this label** to inspect the definition, the closest alternative and the original model’s suggestion. You can still edit the final label.
5. Save a new or edited label to recheck the current inbox automatically. Relay skips messages you confirmed, corrected or are still editing. **Activity** shows what changed. No reset is needed.

**How it works.** The English-language model compares ideas in the subject and text with your label names and definitions. Wording can differ. It compares against the five usual categories too. A high confidence score means one choice stood out. The percentage is a ranking score and cannot tell you how often the model is right.

**When a person decides.** Close matches, conflicting rules and low scores wait in Needs review. Important and possible deadlines keep their original checks. Suspicious text bypasses the meaning model. Assisted mode always waits for you. Manual skips both classifiers. A custom label never triggers the Important alert.

**Other choices.** Turn off Classify by meaning for a manual label or add optional comma-separated phrases. A phrase alone can suggest a label for review. If you enable both, a strong meaning match can apply the same label. A phrase pointing to a different label requires a decision.

**Valid entries.** Use a unique label name of up to 32 characters with a letter or number. Describe its meaning in up to 120 characters. A meaning is required for AI. You can add up to eight phrases of up to 48 characters each. Avoid hidden characters and angle brackets.

**Storage and sharing.** Labels stay in this browser tab through reloads and dataset switches. You can edit the meaning or phrases at any time. Finish linked reviews and reassign mail before renaming or removing a label. **Export labels** downloads a file containing the label definitions and phrases. It includes no messages or decisions. The local n8n sample and private Gmail preview can use this file with the local model. Live Gmail and the benchmark keep five categories.

## Bring a CSV or JSON file

Choose **Settings → Inboxes**. Download an example, edit it and select the file. Relay checks every row before you confirm. A message number in an error identifies the row to fix. Invalid files leave the inbox unchanged.

- Use a UTF-8 CSV or JSON file, up to 1 MiB and 1–200 messages. In CSV, put field names on the first line. Wrap text containing a comma, quote or line break in double quotes. Write a quote inside that text twice.
- **subject** is required. Use 1–250 characters of plain text.
- **text** is required. Use 1–1,600 characters. The name **body** also works.
- **sender** is optional. Use up to 100 characters. The name **from** also works. A blank name displays as Imported sender.
- **id** is optional. Give each supplied ID a unique value up to 120 characters. Use text or a safe whole number. Relay assigns internal IDs after checking duplicates.
- Leave out extra columns, duplicate headings, hidden control characters, attachments and account details. Use just one name per field. Header names ignore case. Surrounding spaces are trimmed.

A two-column CSV starts with `subject,text`. One valid next line is `Budget,Please approve the budget by Friday.`

For JSON, use a list of objects or a list under `messages`. A complete example is `[{"subject":"Budget","text":"Please approve the budget by Friday."}]`

After reload, each row appears once under All mail with a label or a review status. Check Activity to see why the first row’s deliberate replay was skipped.

## Rules and valid decisions

Use **Settings → Rules** or the mode button. A change applies to new mail. Existing decisions keep their original settings. In the guest demo, reset the inbox to rerun the whole set.

- **Automatic** can label a message after the safety checks. Set a whole-number threshold from 85% to 100%. The default is 85%. A score below the threshold goes to review.
- **Assisted** shows a suggestion and waits for your approval every time.
- **Manual** skips the model. You choose every label. Use a note of up to 140 characters, without private details.

Choose one final label. The model uses these five built-in categories.

- **Important** means the sender asks you to do a specific thing by a stated deadline. “Please approve the budget by Friday” qualifies. The word “urgent” alone is insufficient.
- **Requests** means someone asks you to act without a stated deadline.
- **Updates** covers news, schedule changes and status messages with no action requested.
- **Receipts** records a completed order, payment or refund.
- **Promotions** covers optional offers and advertising. A sale ending Friday alone does not require action.

Open **JSON** to inspect a model suggestion. A valid answer has exactly three fields. **category** is a built-in category or an enabled custom label in a meaning-based run. **confidence** is a number from 0 to 1, shown as a percentage. **reason** is a short, nonempty line of up to 120 characters without angle brackets or control characters. A high score can still be wrong.

A valid example is `{"category":"Requests","confidence":0.79,"reason":"A reply is requested without a deadline."}`. At 85%, a person must review this example.

## How n8n connects the steps

Read the workflow boxes from left to right. A **trigger** starts a run. Each arrow carries a message or decision to the next box. A question has two exits. Each message follows the exit matching its answer. A box at the end can simply mark where that path stops.

**The shared record** connects three activities that can happen at different times. Intake saves a message ID and checks the rules. The reviewer can decide later. In live mode, a separate clock picks up approved decisions. A slow review never holds up the next arrival.

**Choose from six workflows.** Use 01 for made-up messages or 04 for a private rehearsal. Use 02 with 03 for live testing. Agent mode also uses worker 05 for the demo or 06 for the disposable mailbox. The guest site lets you see these decisions without installing anything.

Follow one message through the live route below. Every approval goes to the same delivery queue. A failed automatic run also starts the alert workflow.

![From incoming mail to checks, human review, verified delivery and alerts](../UI-UX/screens/workflow.png)

## 01 · Sample workflow

You need a local Relay demo running on port 4391 and the 01-demo file open in n8n. No email account is required.

1. **Start demo → 9 samples + 1 replay.** Press Execute Workflow. Relay returns nine fictional IDs and repeats the first one.
2. **Claim once → First delivery?** Relay saves the ID before scoring. A known ID follows Skip duplicate and records a skip. A new ID continues with the selected rules.
3. **Score locally.** The local model reads the subject and excerpt and returns the three fields above. Manual mode passes only the ID. The single-call OpenRouter engine scores during intake. Agent mode can queue a case for a separate worker. Neither branch repeats local scoring here.
4. **Validate and record → Needs review?** Relay checks the answer, the threshold and safety signals. Uncertain decisions finish at Review queue. With optional label definitions, Relay also compares meanings here. A passing choice finishes at Demo label recorded. These last boxes mark outcomes already saved in Relay.
5. **Check the local inbox.** A fresh run with the defaults yields five labeled messages, four needing review and one skipped delivery. A second run skips all ten deliveries. Existing corrections survive.

## 02 · Live Gmail workflow

Use a dedicated test account, five custom Gmail labels, a private connection to Relay on port 4392 and workflow 03 linked for errors. Use the same Gmail account in every Gmail box. Start in Assisted mode.

1. **New inbox mail → Limit untrusted data.** Every minute the trigger looks for new inbox messages, read or unread. It passes the message and thread IDs, up to 250 characters of subject and up to 1,600 characters of the available preview text. An excerpt can omit the real deadline.
2. **Claim once → First delivery?** A saved ID stops at Skip duplicate. A new message takes the same scoring and checking path as 01. Relay retains the decision and ID. Open the original in the correct Gmail account to read the full message.
3. **Needs review?** A hold waits for your choice. A passing decision ends at Label queued. A human decision joins this same queue. In this mode, Queue label means delivery is still pending.
4. **Every minute → Lease one label.** A separate clock reserves one waiting decision for up to five minutes. If none is ready, there is nothing to apply. This clock can run while more mail arrives.
5. **Add approved label → Replace prior Relay label?** Gmail receives only the mapped custom label. For a correction, the new label goes on first. Remove prior Relay label removes only the previous mapped label. Other labels stay in place.
6. **Verify and close.** Relay checks the returned message ID, labels and current reservation. A verified change appears as Labeled. Missing confirmation leads to retries and then a pause. Check Gmail before retrying a blocked change.

## 03 · Failed run alert

You need the Relay service on port 4392, its private connection and the failure workflow selected in the live workflow’s settings.

1. **Failed execution.** An automatic run stops with an error. n8n starts this separate path. Pressing Execute Workflow manually does not test the automatic failure trigger.
2. **Alert local operator.** The workflow sends a run identifier to the local service. The notice contains no message body. Look in Alerts and the local service console.
3. **Investigate.** Find the run in n8n, check the failing step and reconnect the affected service before retrying. If Relay itself is down the notice may never arrive. Use a separate uptime monitor for real use.

## 04 · Private Gmail preview

You need your own n8n, a Gmail test credential, a private Relay connection and the preview service on port 4393. Choose Settings → Gmail for the setup link. This workflow contains one Gmail read operation and no Gmail changes.

1. **Start preview → Read ten inbox messages.** Run manually. You receive up to ten inbox items, including read and unread mail. An empty inbox produces no rows.
2. **Keep short excerpts → Reserve preview ID.** Relay keeps the ID, subject and short excerpt in memory. The displayed sender is Gmail preview.
3. **New preview message?** A known ID ends at Skip repeated ID. A new arrival continues to Score or bypass. Use Automatic, Assisted or Manual. The preview runs locally and can use exported label definitions. It has no OpenRouter connection.
4. **Record simulated label.** Review the choice, save a correction and inspect Activity. A label appears only in the preview. Run again to see skips. Stopping the service clears its records. Close the n8n editor after testing because it can display the original inputs.

## 05 and 06 · AI Agent

Use **05** after sample intake or **06** after disposable Gmail intake. Each worker picks one pending case and runs a native n8n AI Agent. The remote agent requires separate private setup and authorization. No agent requests are made by the guest inbox or Gmail preview.

1. Relay checks for suspicious instructions, requests for secrets, disputed transactions, cancellation language and forwarded context. A warning can block even a high score.
2. For uncertain messages the agent can check timing, risk, payment status, earlier thread decisions and similar corrections. It can also require a human decision. It cannot send mail or choose Gmail label IDs.
3. Expand **Decision inspector** to see checks and completed tool calls. **Insights** shows the review queue, manual corrections and measured response times. Agent mode also records provider attempts and reported costs when available.
4. **Forget** removes a correction from future similarity searches. Queued cases and decision history remain intact.

## What alerts and tags mean

**Alerts** are notices inside Relay. Expand a row for the cause and next action. The count includes past notices in the displayed history. Editing a label keeps the earlier notice as part of the record. **Activity** includes ordinary decisions, corrections and skips too.

- **Important** means an Important decision was recorded. Check the task and deadline. In live mode, confirm delivery in Activity.
- **Review** means the decision needs you. Look for a low score, incomplete text, an unclear request or a possible deadline. Assisted and Manual also hold messages.
- **Safety flag** means the message may be trying to control the classifier. Ignore those instructions and judge the actual request. The model has no account tools. Pattern checks can miss disguised instructions.
- **Scoring** means an ID is reserved. **Scoring stopped** means no result came back in five minutes. Review manually.
- **Model unavailable** means the optional provider failed or its answer failed validation. Review manually and test the connection.
- **Ready** or **Queued** means approved and waiting. **Leased** means a delivery attempt is in progress. **Waiting for Gmail** means Relay could not confirm the change and will retry.
- **Blocked** or **Delivery paused** means three delivery windows passed without confirmation. Inspect Gmail and the label mapping, then choose Retry label in Activity.
- **Run failed** points to the failed automation. **Simulated outage** is the practice case. Restore delivery to finish it without contacting Gmail.

## Reliability and privacy

A repeated message ID is skipped while its record exists. Retrying a label can repeat a request when confirmation is lost. Relay checks the final label state before marking success. The workflow allows three attempts on configured service calls. If the process stops before saving an ID, check the source inbox for missed mail.

Guest messages and notes stay in browser tab storage. Reloading keeps them. Switching inboxes clears the previous set. Use made-up or anonymized data because a browser can restore closed tabs. The hosted counter receives only a first-visit flag. It stores daily totals of tab opens and estimated browsers, with no message text, names or account IDs in the counter. A refresh or inbox switch in the same tab on the same UTC day does not add another open. Blocked storage, shared devices, bots and cleared browser data affect the estimates.

In the live service the local decision database persists. Protect the computer and never publish that database. The local console shows up to 300 recent activity records, including alerts. The live and sample services can use OpenRouter only after private configuration and consent. If enabled, subjects and excerpts can go to the selected provider and incur charges. Keep the local model for sensitive tests.

The guest site demonstrates the decision process. It cannot prove that Gmail credentials, automatic error routing or real label changes work in a particular installation. Complete the private acceptance checklist before relying on them.
