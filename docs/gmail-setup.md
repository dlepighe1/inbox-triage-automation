# Gmail test mailbox setup

For the optional agent, see [the worker and seven-day pilot](agent.md#disposable-gmail-pilot). The Windows setup helper prompts for a Relay token, label IDs and an optional provider key. A local-only Gmail test needs no provider key.

These instructions cover the **optional, unverified Gmail integration**. The offline file and n8n synthetic demo need no Gmail access. No workflow in this package is active by default.

## Before enabling anything

Use a disposable test account on a trusted single-user machine. Run Node and self-hosted n8n on that same machine. Keep ports 4391, 4392 and 4393 on loopback. The local review UI assumes the signed-in computer user is the reviewer. It has origin, host and custom header checks, but no login. Other local software could access it. Avoid shared systems or public tunnels.

Use a supported, patched n8n release for any real data. Local compatibility checks here used 2.8.4. Recheck the node versions, execution retention and error settings in your version. Do not bypass a network protection that prohibits local HTTP requests. The setup requires n8n to reach the local service.

## Private preview

To rehearse custom AI labels, see [the optional label file setup](meaning.md#use-the-same-definitions-in-a-local-n8n-test). It applies to the sample and preview services only. Leave the file variable unset during live testing.

This is the **Settings → Gmail** path. It reads up to ten messages per manual run. The only Gmail node reads messages. Relay simulates every label in memory, with no label setup or cloud model. Use a dedicated test mailbox. The n8n editor can display message contents and Google may request broader permissions than this workflow uses.

1. Download the repository, open a terminal in its folder and install Node 22.13 or later. Run self-hosted n8n on this computer. Keep both tools private. You can use the prebuilt HTML and service directly.
2. In n8n, follow [Google’s connection setup for self-hosted n8n](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/). Enable Gmail API, add your test account, copy the n8n redirect address into Google’s client settings and sign in using the credential in n8n. Check consent carefully.
3. Generate a random secret of at least 32 characters in a password manager. Create an HTTP Header Auth credential in n8n with header name `X-Relay-Key`. Use that secret for its value.
4. In a new PowerShell window in the repository, run the following and enter the same secret at the prompt.

```powershell
$secret = Read-Host 'Relay preview secret' -AsSecureString
$env:RELAY_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
npm run gmail:preview
```

5. Import [04-gmail-preview.json](../exports/04-gmail-preview.json) into n8n. Choose your Gmail credential on **Read ten inbox messages**. Select the new header credential on **Reserve preview ID** and **Record simulated label**. Check that both point to 127.0.0.1 on port 4393. Keep execution saving disabled and leave the workflow unpublished.
6. Open [the local preview](http://127.0.0.1:4393/). Check the heading says **Gmail preview**. Choose Assisted in Rules and save. In n8n select **Execute Workflow**. Refresh the preview. Inspect the short text and select a label. Only the local decision changes. Confirm that Gmail has no new labels. Run the workflow again and check Activity for skipped IDs.
7. Stop the service with Ctrl+C, close the terminal and editor, and disconnect the test credential when done. This clears Relay’s preview records. Check n8n’s separate execution retention and never pin or share actual Gmail inputs.

The remaining sections describe a separate live test that writes custom labels. You can stop here for the preview.

## Configuration

1. In the test account create five **custom** labels named Relay/Important, Relay/Requests, Relay/Updates, Relay/Receipts and Relay/Promotions. Avoid Gmail system labels.
2. Configure [Google single-service OAuth for self-hosted n8n](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/). Enable the Gmail API, configure the consent screen and test user, and register the redirect URL displayed by n8n. Store OAuth secrets only in credentials. Check the actual consent scopes. [Google documents that gmail.modify includes sending permission](https://developers.google.com/workspace/gmail/api/auth/scopes). This export permits only adding an approved label or removing the prior Relay label on a correction. Restrict who can edit the workflow and use the credential.
3. Find the five IDs by running an isolated read-only Gmail **Label → Get Many** node with Return All. Record the ID next to each name. [Label operations](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.gmail/label-operations/)
4. Create a random secret in a password manager, at least 32 characters long. In n8n create an [HTTP Header Auth credential](https://docs.n8n.io/integrations/builtin/credentials/httprequest/) named Relay local, header name `X-Relay-Key` and that secret as the value. Never put the key or OAuth tokens in workflow JSON.
5. In a new PowerShell session in this folder, set a stable mailbox alias using lowercase letters, digits, underscores or hyphens. Replace all five example label IDs with real IDs. Enter the same header secret when prompted.

```powershell
$env:RELAY_MODE = 'gmail'
$env:RELAY_MAILBOX = 'test-inbox-1'
$env:RELAY_LABELS = '{"Important":"Label_101","Requests":"Label_102","Updates":"Label_103","Receipts":"Label_104","Promotions":"Label_105"}'
$secret = Read-Host 'Relay header secret' -AsSecureString
$env:RELAY_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
node src/server.mjs
```

The service accepts distinct IDs matching `Label_` followed by digits. It cannot verify their names or ownership. The alias chooses a database at `~/.relay-triage/<alias>.sqlite`. Never reuse an alias for another account or change the mapping while jobs are outstanding. The database is local and unencrypted. Protect the operating system account, storage and backups.

## Link the workflows

1. [Import](https://docs.n8n.io/workflows/export-import/) [03-alert.json](../exports/03-alert.json) first. Select Relay local on **Alert local operator**. Save the error workflow and publish it if required by the installed version.
2. Import [02-gmail.json](../exports/02-gmail.json). Assign the same Gmail test credential to **New inbox mail**, **Add approved label** and **Remove prior Relay label**. Confirm the write operations are **Message → Add Label** and **Message → Remove Label**. The inputs are always one approved user label ID and the original provider message ID. [Gmail operations](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.gmail/message-operations/)
3. Select Relay local for **Claim once**, **Validate and record**, **Lease one label** and **Verify and close**. These are HTTP Request nodes. Their URLs stay on 127.0.0.1 port 4392.
4. In the Gmail workflow settings select **Relay | Failed run alert** explicitly as the Error workflow. Import can assign different IDs. Verify manual, success, error and progress execution saving are disabled. Never pin actual messages. The editor can show raw inputs during testing.
5. Open [the Gmail review console](http://127.0.0.1:4392). Confirm the header says Gmail. The static demo can also load your own examples. The service on port 4391 uses synthetic data only.

Choose **Settings → Rules** in the local console. Start in Assisted or Manual mode on the test account. [Optional OpenRouter setup](openrouter.md) requires separate consent. Use Automatic to test confident delivery.

## Acceptance checklist

- [ ] First validate failure routing with a separate temporary workflow containing a schedule trigger and [Stop And Error](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.stopanderror/). Set its error workflow to Relay, use a generic message and let one scheduled run fail automatically. Disable the temporary schedule immediately afterward. Verify a run ID appears in Alerts. [Manual executions do not exercise Error Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.errortrigger/).
- [ ] After confirming credentials and settings, publish the Gmail workflow only for the test mailbox. Check a newly received test message. The trigger looks at read and unread inbox mail. Check that the subject and snippet are present and the IDs correspond to that account.
- [ ] For a confident category, wait for a schedule tick and verify exactly one intended custom label, unchanged read state and no other mailbox changes. Inspect the returned label IDs if acknowledgment fails. Change one completed decision and check that the prior Relay label is removed only after the new one is present. Unrelated labels must remain untouched.
- [ ] For an ambiguous or flagged message, verify that no category is applied before review. Open the original under the correct Google account. The link assumes the first signed-in account and Gmail may show the entire conversation. Verify the matching message before deciding. Save a correction, then confirm Activity and the eventual label.
- [ ] Repeat intake with the same synthetic test ID and verify a skip. Inspect an interrupted run and confirm review or retry status. A label in the blocked state requires checking Gmail and the mapping before choosing **Retry label** in Activity.
- [ ] Before relying on alerts, add an independent service health monitor. If the local service is completely unavailable, its own alert endpoint is also unreachable. No email or chat notifications are sent.

To pause, unpublish the Gmail workflow before stopping the service. Keep the SQLite file to preserve duplicate protection. Close the PowerShell session holding the secret. Disconnect the OAuth credential when the test is over.
