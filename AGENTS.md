# email-test-delivery-agent — AGENTS.md

Agent-specific guidance for `@cinatra-ai/email-test-delivery-agent`. The flow is declared in `cinatra/oas.json`; the repository holds no program code.

## The flow

The test send takes the same road as the campaign send of `@cinatra-ai/email-delivery-agent`:

- `emails_wrap` / `emails_check` / `emails_branch`: check the reviewed emails handed in (1 to 50, each with an email body, a revision and a subject, no body twice).
- `read_bodies`: the host's batch `artifact_content_read` of each revision as `@cinatra-ai/email:body`; `bodies_check` refuses an entry that was not read whole at the handed-in revision.
- `from_list`: the one read of the sending addresses, a step without a model that calls the email connector's read tool `email_sender_addresses_list` once; `from_rows` keeps the rows whose id is one address. The step declares `metadata.cinatra.optional` (`tolerates: ["could_not_run"]`, default `items: null`): a call that could not run does not stop the run, it goes on with no items list, which `from_rows` reads as a failed read, so the run ends with the sentence that the sending addresses could not be read.
- `from_gate`: a root gate that declares a choice of one sending address (`metadata.cinatra.choice`, `rowsFrom: "senders"`, one required), which the application draws. `from_picked` takes the picked address from the offered rows; no address to offer, a failed read or no valid pick ends the run with a plain sentence before the test address is asked.
- `address_gate`: a plain required text field (`userResponse`, `x-required`) for the test address.
- `address_check`: reads the text of an answer that was sent with attached files (the files are not used), refuses a blank answer or one that is not one email address, and builds the card's values: `recipients` (artifact id, test address, subject prefixed with "[Test] ") and `emailBodies` (artifact id and revision), in the order handed in.
- `send`: the one top-level publishing step (`publishes: true`). The application holds the run in front of it on its publish card (From, Test emails, Emails); its From is the picked address. The model calls `email_send` with the two ids of each email; the host fills address, subject, sender and text from the released card. The step input `belongsTo` carries the run's `campaignId`; it is no row of the card, the host hands it to each call when it is not blank.
- `read_items_used`: `run_decision_items_used` for `send`; `test_summary` states the counts.
- Every refusal goes through `run_refuse` with a plain sentence, before the publish card.

No step names a screen of its own, and the flow has no loop: a second test is a new run.

## Tests

`npm test` runs the flow's own templates and `jq` programs (the `jq` command line tool must be on the path) and reads its graph.
