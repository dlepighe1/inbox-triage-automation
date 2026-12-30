# Optional OpenRouter setup

This page describes the single-call classifier. See [agent setup](agent.md) for the native n8n tool loop, its separate local token and the data sent in agent mode. Both paths start disabled without configuration. Setup alone requires no paid test.

Local ML is the default. Manual mode bypasses inference. The offline demo has no model API connection. In the n8n workflow, the loopback service runs optional external inference when a new ID is claimed. The Code node scores only local-mode mail. A completed external result bypasses the local model.

## Enable only for authorized content

First use the fictional n8n demo. Choose a model with [structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs) and an endpoint compatible with the [provider constraints](https://openrouter.ai/docs/guides/routing/provider-selection) and [zero data retention policy](https://openrouter.ai/docs/guides/features/zdr). Check pricing and set a spending limit on a separate key. A request can incur charges.

In the terminal for Relay only, enter the model ID in provider/model format and enter the key via the masked prompt. For Gmail testing, configure the mailbox environment in the same terminal first. Keep n8n itself in a separate terminal.

```powershell
$env:RELAY_ALLOW_EXTERNAL = 'yes'
$env:RELAY_OPENROUTER_MODEL = Read-Host 'OpenRouter model ID'
$secret = Read-Host 'OpenRouter API key' -AsSecureString
$env:OPENROUTER_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
$env:RELAY_REASONING = 'low'   # only for models that always reason, such as GLM 5.3
node src/server.mjs
```

Reasoning counts against the reply limit. Relay allows 4,000 tokens and 27 seconds per request, including one retry, because the n8n step waits 30 seconds. If a test fails, the console says whether the cause was the key, credit, rate limit, privacy routing, reply length or time.

1. Open [the sample console](http://127.0.0.1:4391) or [the Gmail console](http://127.0.0.1:4392). Choose **Settings → Rules** and **Assisted** for the first trial.
2. Select **OpenRouter**. Review the consent text. If authorized, check it and choose **Test with one synthetic message**. A successful response reports the returned category and score. The test call is separate from mail intake.
3. Save only if the test works and the data flow is acceptable. New messages use the selected classifier. Previously claimed IDs are never submitted again merely because settings changed.
4. To disable external use, choose **Local ML** and save. Stop Relay and close the terminal that holds the secret. Restart without the external variables.

The request uses a fixed [Chat Completions endpoint](https://openrouter.ai/docs/api/api-reference/chat/send-chat-completion-request), a server-side bearer token and strict JSON Schema. The server requests `require_parameters: true`, `data_collection: deny` and `zdr: true`. These settings restrict eligible routes. They do not keep the content on your computer. Only the subject and available excerpt are sent as user data. Each may contain sensitive personal information. Provider-generated reasons may also contain private content. The API key never enters the client or exports.

Known suspicious messages and empty excerpts bypass remote inference. Pattern matching is incomplete. The model has no tools or credentials. The server validates the returned fields, rejects tool calls and runs the same deterministic policy. HTTP 429, 502 and 503 receive one bounded retry. If no compatible route is available or validation fails, Relay records an alert and holds the item for a person. There is no silent switch to a less restrictive provider.

The adapter has been checked with mocked responses. No live API request or price estimate is implied.
