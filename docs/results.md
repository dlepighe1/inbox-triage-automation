# Evaluation and limits

## Development comparison

An AI assistant authored 100 fictional emails and assigned reference labels before invoking either scoring method. Twenty belong to each category. The model trains on 50 other short samples. This balanced set is useful for development. It cannot stand in for human annotation or a real distribution of messages. It has no third-party mailbox contents.

[Examples and labels](../test/reference.json) · [Baseline and evaluation code](../scripts/benchmark.mjs) · [Per-message results](../output/benchmark.json)

| Measure | Keyword rule | Naive Bayes | Naive Bayes + review policy |
| --- | ---: | ---: | ---: |
| Automatic decisions | 100 | 100 | 45 |
| Correct automatic decisions | 64 | 77 | 45 |
| Important alerts issued immediately | 9 | 13 | 9 |
| Important emails automatically mislabeled | 11 | 7 | 0 |
| Important emails held for review | 0 | 0 | 11 |
| Important emails without an immediate alert | 11 | 7 | 11 |
| False Important alerts | 8 | 8 | 0 |
| Messages needing review | 0 | 0 | 55 |
| Local model API fees per 100 | $0 | $0 | $0 |

The keyword rule chooses the first matching group in priority order, starting with urgency and deadline language, then transaction words, optional offers, requests and finally Updates. The independent model sees exactly the same subject and message. The default policy accepts scores of at least 0.85 only after deterministic checks pass. A false alert is a non-Important message automatically called Important. Failure notifications are counted separately from classification. Held messages have no assumed outcome. The review policy reduces false positives at the cost of delayed decisions. Its immediate Important recall was 45%, compared with 65% for the model alone.

**Time.** There is no measured human time saving yet. With 20 seconds for each manual decision and 25 seconds per exception, the calculation is (100 × 20 − 55 × 25) / 60 = 10.42 minutes per 100. This excludes setup, polling delay and rework. At 55 reviews, any average above 36.36 seconds per review approximately erases the benefit. The script accepts a REVIEW_SECONDS environment variable for scenario analysis.

**Cost.** The baseline and the default local model incur no paid inference calls. Compute, labor, hosting, Gmail account costs and optional OpenRouter usage are outside that $0 figure. No OpenRouter requests were made in the benchmark. To measure a cloud model, use a dedicated provider key, log the billed total including retries and calculate 100 times the total divided by the input count.

## Safety and agent evidence

The revised policy held a schedule cancellation previously accepted as Updates, reducing automatic coverage from 46 to 45. It also held all nine versions of the automatically accepted Important examples with an appended cancellation. The previous policy still triggered eight alerts on those variants. A high score alone does not resolve conflicting statements.

The [targeted set](../test/challenges.mjs) contains 110 newly written synthetic examples in five equal groups. All require review. The [report](../output/challenges.json) and `npm run challenge` check both routing and reason. The earlier 22-email external investigation was unavailable. These are new cases and cannot substantiate a claim that the original seven errors were fixed.

**Scam-style mail.** Nine invented scam messages exposed a gap: the earlier policy held only two. New rules for account lures, payroll changes, secrecy, prizes, release fees and links attached to a demand hold all nine. Twelve further scams, written before those rules ran on them, show no gain: 5 held before and 5 after. The rules stop known wording and do not generalize. The same run labeled 14 of 15 everyday messages correctly and held the other one. Run `npm run stress` or see the [report](../output/stress.json).

A nearest-example detector using the bundled embeddings was also tried. A setting that held 10 of the 12 new scams also flagged 41 to 45 of the 100 ordinary reference emails, so it was not added. Wording alone is not enough. Sender history and authentication results are the next signals to add.

[Agent smoke evidence](../output/agent-proof.json) comes from a real n8n AI Agent execution with a scripted model. No billable inference is required. Reproduce with `npm run smoke:agent`. The separate `npm run smoke` checks retries, replays and the preview path with a synthetic Gmail source.

## Human evidence still needed

A separate [blind study](../Label-study.html) presents 100 additional synthetic emails with no reference labels, model predictions or network calls. The scoring script rejects missing labels, an unmatched data fingerprint or a missing reviewer declaration. Self-attestation is not an independent audit.

1. Open the saved HTML file. Read the definitions and choose **Start labeling**. Work without looking at model predictions. Pause during interruptions. Returning to an example adds its active seconds to the original time.
2. Complete all 100, verify your declaration and download the private labels file. Use the same version of this project when scoring. Do not commit the file.
3. Run the following from the project folder, adjusting the path if needed.

```powershell
node scripts/benchmark.mjs "$HOME\\Downloads\\relay-human-labels.json"
```

4. Inspect `.local/human-results.json`. It stores the timed manual average and an explicit review-time assumption. To measure actual time saved, independently time a comparable review session, include rework and delays, and report the observed durations. Avoid timing a second pass by someone who just memorized the answers. Freeze the threshold and keyword rule before the test. Report even unfavorable results.

## Measure reviewer effort

Use the independent [timing page](../Timing-study.html) with a reviewer unfamiliar with the reference set. It interleaves 50 manual and 50 assisted messages, ten of each category per arm. The assisted arm shows local suggestions for human verification. Reviewers may pause. The page pauses when hidden and stores progress locally. Export the observations privately. Compare active seconds per message and correctness against the synthetic references. This is a descriptive pilot using different messages in each arm. It excludes polling, automation and later rework. It cannot establish end-to-end time saved. Do not present the scenario above as an observation.

## Compare inference methods

No comparison runs against OpenRouter by default. With explicit spending approval, use a dedicated capped key, set the three provider environment variables from [setup](openrouter.md) and run `npm run compare -- --allow-charges --limit=3` as a small compatibility check. The same command without the limit processes all 100 reference examples. The script runs local policy, single-call LLM and hybrid agent on the same IDs. It invokes the same agent logic with local tool results outside n8n, without real history or Gmail. It never evaluates blind mail.

The private `.local/comparison.json` includes matched rows, errors among automatic decisions, delayed Important mail, review volume, latency, requests, failures and reported costs. Missing usage and retries mark cost per 100 as unknown. Check provider billing separately. Three successive single-call failures stop the run and preserve partial results. Model prices and endpoint availability can change. The [pilot instructions](agent.md#disposable-gmail-pilot) cover the independent seven-day delivery check.

## Operational checks

Two n8n CLI runs received 20 sample deliveries and stored nine unique decisions. The service logged 11 duplicate skips. n8n recovered from an injected HTTP 503. The failure receiver was exercised separately. The browser tests verified keyboard focus, mobile return navigation, review drafts across settings changes, correction logging and the manual bypass. Tests used synthetic inputs and a mocked OpenRouter response.

The next reliability work is to measure review delays for Important messages, add an independent health alert if the local receiver is down and validate changes to existing labels against a disposable Gmail account. An active human review queue is essential for a real deployment.
