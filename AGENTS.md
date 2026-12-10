# email-test-delivery-agent — AGENTS.md

Agent-specific guidance for `@cinatra-ai/email-test-delivery-agent`. The flow is declared in `cinatra/oas.json`; the repository holds no program code.

## The flow

The test send takes the same road as the campaign send of `@cinatra-ai/email-delivery-agent`:

- `emails_wrap` / `emails_check` / `emails_branch`: check the sending mailbox and the reviewed emails handed in (1 to 50, each with an email body, a revision and a subject, no body twice).
- `read_bodies`: the host's batch `artifact_content_read` of each revision as `@cinatra-ai/email:body`; `bodies_check` refuses an entry that was not read whole at the handed-in revision.
- `address_gate`: the one step the person meets, a plain required text field (`userResponse`, `x-required`).
- `address_check`: refuses a blank answer or one that is not one email address, and builds the card's values: `recipients` (artifact id, test address, subject prefixed with "[Test] ") and `emailBodies` (artifact id and revision), in the order handed in.
- `send`: the one top-level publishing step (`publishes: true`). The application holds the run in front of it on its publish card (From, Test emails, Emails). The model calls `email_send` with the two ids of each email; the host fills address, subject, sender and text from the released card.
- `read_items_used`: `run_decision_items_used` for `send`; `test_summary` states the counts.
- Every refusal goes through `run_refuse` with a plain sentence, before the publish card.

No step names a screen of its own, and the flow has no loop: a second test is a new run.

## Tests

`npm test` runs the flow's own templates and `jq` programs (the `jq` command line tool must be on the path) and reads its graph.
