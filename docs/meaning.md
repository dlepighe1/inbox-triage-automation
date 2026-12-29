# Meaning-based labels

## Try a message without phrase matching

In the [guest inbox](https://relay-inbox-triage.leorangers77.chatgpt.site) choose **Labels → Use an example**. The example sets a name, meaning and test message. The empty phrase field is intentional.

| Field | Example |
| --- | --- |
| Label | Job applications |
| Meaning | Interviews, recruiting and hiring conversations |
| Subject | Next steps |
| Body | Are you available to meet our recruiter to discuss the role? |
| Result with this label alone, Automatic and 85% | Job applications, automatically labeled |

The preview is temporary. Save the label and use **Try a message** to add an email to the inbox. Inspect the three-field prediction, its explanation and the Activity record. An edit keeps the original prediction.

Saving a new or edited label automatically rechecks messages already in the demo, including CSV and JSON imports. Relay keeps your manual decisions, notes and in-progress edits. **Activity** shows the changes. Manual mode skips the recheck. No Gmail messages or read statuses change.

## How Relay decides

1. Check for a repeated message ID and apply the current mode and safety rules. Manual, missing or suspicious inputs skip semantic scoring. Deadline safeguards, the original Important decision and requests held for a safety check keep their existing route.
2. Compare the subject and body with each enabled label’s name and description. A small English model converts each text into a list of numbers called an embedding. Similar directions indicate related topics. No message, definition or embedding goes to a remote inference service for this step.
3. Compare the message with built-in reference descriptions as well. If an ordinary topic wins or the best custom similarity is below 0.35, keep the original decision or an optional phrase-based hold. A custom label has to earn its place even if it is the only one available.
4. Rank the custom winner against every alternative and a neutral reference score of 0.38. The confidence shown is the winner’s softmax share with temperature 0.05, rounded down to three decimals and capped at 0.999. The cutoff defaults to 85%. A gap below 0.08 in cosine similarity, a conflict with another phrase rule, a score below the cutoff, or Assisted mode sends the suggestion to Needs review. Failure to load the model raises a local alert and holds the decision.
5. Record a single final label, or let the reviewer choose. The expandable explanation shows the matched description, its similarity, the runner-up and the original five-category suggestion. The ordinary model and semantic model use different scores. Neither is a calibrated probability of correctness.

The ranking constants are design choices. The default benchmark continues to run the five-category model, policy and keyword baseline only. Its results cannot establish custom-label accuracy. The [semantic tests](../test/semantic.test.mjs) check selected examples, paraphrases, conflicting definitions and safeguards. These are functional tests, separate from a human evaluation.

## Use the same definitions in a local n8n test

1. In the guest inbox open **Labels**, create and save one or more labels, then reopen **Labels → Export labels**. The resulting `relay-labels.json` contains names, descriptions, phrase lists and AI choices. Keep private definitions out of Git. The file contains no inbox messages or review notes.
2. Download the project and open a new PowerShell window in the repository. Point Relay to the exported file. Change the path if the browser saved it elsewhere.

```powershell
$env:RELAY_CUSTOM_LABELS_FILE = Join-Path $HOME 'Downloads\relay-labels.json'
npm start
```

3. Open the sample console on port 4391, choose Local ML and run **01-demo** in n8n. Existing message IDs are still skipped. To use a fresh sample database, start with a fresh project folder. **04-gmail-preview** also supports the same environment variable. For that path follow the [private setup](gmail-setup.md#private-preview) and start `npm run gmail:preview` instead of `npm start`. No Gmail label changes occur in either simulation.
4. The existing **Validate and record** or **Record simulated label** step calls Relay. The service runs the optional semantic pass after validating the standard model output. The existing workflow graph needs no change. The server loads the file at startup. Restart to change definitions. Use a separate test ledger for a different set of labels so historical choices remain available.
5. Stop the service and run `Remove-Item Env:RELAY_CUSTOM_LABELS_FILE` in that shell to return to default behavior. Live Gmail refuses a custom definitions file. OpenRouter predictions keep their five-category contract. Select the local engine to use meaning-based inference.

An example label file contains an array.

```json
[{"name":"Job applications","description":"Interviews, recruiting and hiring conversations","semantic":true,"phrases":[]}]
```

## Model and limitations

Relay includes a local, four-bit quantized copy of MinishLab’s English [potion-base-8M](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23) under the [MIT license](../models/LICENSE). [Model2Vec](https://github.com/MinishLab/model2vec) describes the static embedding approach. Relay implements WordPiece tokenization for English, vector summation, normalization and cosine scoring in JavaScript. It decodes the bundled weights only when needed. The single-file browser demo is about 5.7 MB.

Static embeddings can confuse related topics, miss negation and dilute the main request in long messages. They work best with distinct English definitions and short messages. Labels are classification choices, not instructions for an agent. Use Assisted mode to evaluate examples before trusting automatic decisions.

To reproduce the [model binary](../models/potion-8m.bin), put `model.safetensors` and `tokenizer.json` from the pinned revision in `tmp/potion8/`. Run `node scripts/pack-semantic.mjs` and then `node scripts/build.mjs`. The packer checks both source file hashes, then encodes each row with a 32-bit scale and two four-bit weights per byte. No external model download is needed for ordinary use.
