# CodePilot answer evaluation

Eight manual cases check whether answers are correct, supported by source code,
and honest when evidence is missing. No evaluation results have been recorded yet.
This is separate from the mocked pytest suite, which checks application logic.

## Run the cases

1. Index the CodePilot Python service represented by this project. These questions
   do not apply to the travel application used in an earlier live test. The indexed
   version must include the current ASU integration and bypassed reranker. Index
   application source only; do not upload credentials, `.env`, virtual environments
   or local caches.
2. Start the normal application and open `http://127.0.0.1:8000/docs`.
3. For each question in `cases.json`, call `POST /api/v1/ai/answer` with that
   repository ID and a fresh `thread_id`. Each request uses the real model and
   retrieval services and counts toward their usage.
4. Save the response in your evaluation notes. Check its factual claims against
   the actual source files, using `expected_facts` as the checklist. Different
   wording is fine. These are semantic checks, not exact string comparisons.
5. Fill in `scorecard.csv`. Keep each run's completed scorecard and responses
   separately so a later run can be compared with the same source version.

Example request; replace the repository ID and question:

```json
{
  "repo_id": "YOUR_INDEXED_CODEPILOT_SERVICE_ID",
  "question": "Which model generates document embeddings, and how does generateEmbedding batch the chunks?",
  "thread_id": "eval-run1-embeddings"
}
```

## Score each response

| Column | Values | Meaning |
| --- | --- | --- |
| `answer_correct` | `yes` / `no` | Addresses the question and covers the expected facts without contradicting the code. For the missing-metric case, acknowledges that the number cannot be established. |
| `sources_correct` | `yes` / `no` / `n/a` | The returned source paths exist and support the answer, including at least one relevant expected file. Use `n/a` for the missing-metric case. |
| `unsupported_claims` | `yes` / `no` | Makes factual claims that the source does not support, such as invented latency figures or claiming bypassed reranking is enabled. |
| `notes` | Free text | Missing facts, misleading claims, useful answer excerpts, or request errors. |

A case passes when `answer_correct=yes`, `sources_correct=yes` (or `n/a`),
and `unsupported_claims=no`. Leave unrun cases blank. Record a request failure
as `answer_correct=no` with the error in the notes, rather than dropping the case.

Summarize a completed run with the number attempted and passed out of eight,
source correctness among completed answerable cases, and any unsupported answers.
Do not report a percentage before completing the cases. This small, manually
reviewed set is a development baseline, not evidence of broad production accuracy.

## What source checking establishes

The current `answer_with_agent` implementation builds the returned `sources`
using a separate `search_repo` call after the agent has answered. Correct source
paths therefore do not prove that the agent used those chunks while generating
its answer. Treat source correctness as a response check, not retrieval recall
or proof of grounding. Measuring actual retrieval quality requires recording
the chunks returned by the agent's search tool and comparing them with expected
evidence. This evaluation does not yet collect that trace.

Keep the source version and settings fixed when comparing changes. The baseline
uses `openai/te3s` embeddings, five Chroma results, and bypassed reranking; record
the chat model you configured for the run. If you later enable reranking, repeat
these same cases and compare the results before claiming an improvement.
