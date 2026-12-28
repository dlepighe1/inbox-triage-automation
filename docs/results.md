# Evaluation and limits

## Development comparison

An AI assistant authored 100 fictional emails and assigned reference labels before invoking either scoring method. Twenty belong to each category. The model trains on 50 other short samples. This balanced set is useful for development. It cannot stand in for human annotation or a real distribution of messages. It has no third-party mailbox contents.

[Examples and labels](../test/reference.json) · [Baseline and evaluation code](../scripts/benchmark.mjs) · [Per-message results](../output/benchmark.json)

| Measure | Keyword rule | Naive Bayes | Naive Bayes + review policy |
| --- | ---: | ---: | ---: |
| Automatic decisions | 100 | 100 | 46 |
| Correct automatic decisions | 64 | 77 | 46 |
| Important alerts issued immediately | 9 | 13 | 9 |
| Important emails automatically mislabeled | 11 | 7 | 0 |
| Important emails held for review | 0 | 0 | 11 |
| Important emails without an immediate alert | 11 | 7 | 11 |
| False Important alerts | 8 | 8 | 0 |
| Messages needing review | 0 | 0 | 54 |
| Local model API fees per 100 | $0 | $0 | $0 |

The keyword rule chooses the first matching group in priority order, starting with urgency and deadline language, then transaction words, optional offers, requests and finally Updates. The independent model sees exactly the same subject and message. The default policy accepts scores of at least 0.85 only after deterministic checks pass. A false alert is a non-Important message automatically called Important. Failure notifications are counted separately from classification. Held messages have no assumed outcome. The review policy reduces false positives at the cost of delayed decisions. Its immediate Important recall was 45%, compared with 65% for the model alone.

**Time.** There is no measured human time saving yet. With 20 seconds for each manual decision and 25 seconds per exception, the calculation is (100 × 20 − 54 × 25) / 60 = 10.83 minutes per 100. This excludes setup, polling delay and rework. At 54 reviews, any average above 37 seconds per review approximately erases the benefit. The script accepts a REVIEW_SECONDS environment variable for scenario analysis.

**Cost.** The baseline and the default local model incur no paid inference calls. Compute, labor, hosting, Gmail account costs and optional OpenRouter usage are outside that $0 figure. No OpenRouter requests were made in the benchmark. To measure a cloud model, use a dedicated provider key, log the billed total including retries and calculate 100 times the total divided by the input count.

## Human evidence still needed

A separate [blind study](../Label-study.html) presents 100 additional synthetic emails with no reference labels, model predictions or network calls. The scoring script rejects missing labels, an unmatched data fingerprint or a missing reviewer declaration. Self-attestation is not an independent audit.

1. Open the saved HTML file. Read the definitions and choose **Start labeling**. Work without looking at model predictions. Pause during interruptions. Returning to an example adds its active seconds to the original time.
2. Complete all 100, verify your declaration and download the private labels file. Use the same version of this project when scoring. Do not commit the file.
3. Run the following from the project folder, adjusting the path if needed.

```powershell
node scripts/benchmark.mjs "$HOME\\Downloads\\relay-human-labels.json"
```

4. Inspect `.local/human-results.json`. It stores the timed manual average and an explicit review-time assumption. To measure actual time saved, independently time a comparable review session, include rework and delays, and report the observed durations. Avoid timing a second pass by someone who just memorized the answers. Freeze the threshold and keyword rule before the test. Report even unfavorable results.

## Operational checks

Two n8n CLI runs received 20 sample deliveries and stored nine unique decisions. The service logged 11 duplicate skips. n8n recovered from an injected HTTP 503. The failure receiver was exercised separately. The browser tests verified keyboard focus, mobile return navigation, review drafts across settings changes, correction logging and the manual bypass. Tests used synthetic inputs and a mocked OpenRouter response.

The next reliability work is to measure review delays for Important messages, add an independent health alert if the local receiver is down and validate changes to existing labels against a disposable Gmail account. An active human review queue is essential for a real deployment.
