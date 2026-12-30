# Email Test Delivery Agent

Send a test of reviewed outreach emails to one address before the real launch. The run is handed the reviewed email bodies, asks you to pick the sending address from the addresses of your connected mailboxes and to type one test address, and sends every handed-in email there once, after you allow the send on the publish card.

Install from the Cinatra marketplace. The agent depends on `@cinatra-ai/email-connector` for the send and `@cinatra-ai/email-artifacts` for the email body type it reads.

Input: `reviewedEmails`, at most 50 items of `{ artifactId, representationRevisionId, subject }`: an email body, the revision a person approved, and the email's subject. Optional: `campaignId`, the campaign the emails belong to; the record of each sent test email keeps it. Outputs: `sendItems` and `decisionUsedWhole`, which say which test emails were handed to the mail connector.

Every handed-in email is sent; there is no pick of single drafts, so hand in only the emails to test. One run makes one test send; a second test is a new run. An email handed to the mail connector is not confirmed as delivered.

## Works with

- Gmail and the other mailboxes of the email connector

## Capabilities

- Check the handed-in emails and read each reviewed body at its approved revision; a run with nothing to send, more than 50 emails, an email without a subject, or a body that cannot be read ends with a plain sentence before anything is asked
- Ask you to pick the sending address from the addresses of your connected mailboxes; a run with none ends with a plain sentence before anything is sent
- Ask for one test address in a plain field
- Show the publish card before anything is sent: From, one line per test email with the test address and the subject it is sent with ("[Test] " and its subject), and the emails themselves
- Send each email once through the email connector, with the address, the subject and the text taken from the card you released
- End with plain sentences on how many test emails were handed to the mail connector
