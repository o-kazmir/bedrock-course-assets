# Amazon Bedrock Basics: code examples

Complete, runnable code for the [«Основи AWS Bedrock»](https://devs-hive.tech/courses/bedrock-basics) course on Devs Hive.

Across the course we build one small Nest.js service: the assistant of «Котячий Двір» (Kotyachyi Dvir), a fictional online shop for cat owners. It talks to Amazon Bedrock through the bare AWS SDK v3: the Converse API, streaming, tool use, a Guardrail and a Knowledge Base. Every folder is a self-contained snapshot of the project at the end of a lesson.

## Quick start

You need Node.js 22+, `make`, an AWS account and credentials the AWS SDK can find (run `aws configure`, see lesson 3).

```bash
git clone https://github.com/o-kazmir/bedrock-course-assets.git
cd bedrock-course-assets
make start M=01     # creates .env, checks your AWS credentials, starts the app on http://localhost:3000
```

`make start` runs the latest example; `make start M=01` runs a specific one. Run `make` to list the commands. With the app running, send sample requests from another terminal:

```bash
make demo M=01
```

You can also use each folder's `requests.http` (VS Code REST Client, JetBrains HTTP Client) or curl. `make test` runs the unit tests with a mocked AWS SDK: no AWS account needed.

## Examples

| Folder | Lesson | What it adds |
|--------|--------|--------------|
| [`01-converse/`](01-converse) | 4 | `BedrockRuntimeClient` as a Nest provider, the Converse API, streaming with `ConverseStream` and Server-Sent Events, cancelling the request when the client leaves |
| [`02-tool-use/`](02-tool-use) | 5 | Tool use: the `getOrderStatus` tool, the `toolUse` / `toolResult` loop, JSON that matches a schema via a forced tool call |
| [`03-guardrails/`](03-guardrails) | 6 | A Guardrail in the Converse call (`guardContent`, `guardrail_intervened`) and the standalone `ApplyGuardrail` check before streaming |
| [`04-knowledge-base/`](04-knowledge-base) | 7 | A Knowledge Base on S3 Vectors: `Retrieve` as the `searchPolicies` tool and `RetrieveAndGenerate` with citations |

Orders live in memory (`src/orders/orders.service.ts`): `10234` shipped, `10235` delivered, `10236` processing. The shop's policies for the Knowledge Base are in [`04-knowledge-base/knowledge/`](04-knowledge-base/knowledge).

## AWS setup

Everything is created in the AWS Console, step by step in the lessons:

- **IAM**: [`iam-policy.json`](iam-policy.json) is the least-privilege policy the app needs (lesson 3).
- **Guardrail** (lesson 6): put its ID and version into `GUARDRAIL_ID` and `GUARDRAIL_VERSION` in `03-guardrails/.env` and `04-knowledge-base/.env`.
- **Knowledge Base** (lesson 7): upload the files from `04-knowledge-base/knowledge/` to an S3 bucket, create a Knowledge Base with **Amazon S3 Vectors** as the vector store, sync it and put its ID into `KNOWLEDGE_BASE_ID`.

## Cost

Running every example costs well under $1: you pay only per request, and nothing in this setup has an hourly charge. One exception to watch: if you pick **OpenSearch Serverless** instead of S3 Vectors as the Knowledge Base vector store, it bills by the hour even when idle (about $175/month and up). When you finish the course, delete the Knowledge Base, the vector bucket, the S3 bucket and the Guardrail (lesson 8 has the checklist).

## Notes

- The default model is Amazon Nova 2 Lite through the `us.amazon.nova-2-lite-v1:0` inference profile (`BEDROCK_MODEL_ID` in `.env`). To try Claude, set `us.anthropic.claude-haiku-4-5-20251001-v1:0`; Anthropic models ask you to submit a short use case form once per account.
- The region is `us-east-1`. Model and feature availability differs between regions.
- Every model call logs token usage, so you can see what each request costs.
