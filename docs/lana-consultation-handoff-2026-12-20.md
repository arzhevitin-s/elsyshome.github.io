# Website consultation handoff — 2026-12-20

Status: deployed to private website pilot; NOT public launch. Senler unchanged.

## Behavior

Explicit request for a specialist (including the calendar Specialist button) opens a separate consultation flow. The customer supplies a question or approves the existing conversation summary, provides a phone number (or confirms a previously supplied booking phone), reviews the request, and presses Send to specialist. Address, booking date and time are not required. Editing and cancelling are available. Cancellation preserves the conversation without sending. Accepted consultation leaves chat input available.

Owner receives a separate TEST consultation notification with КС sequence number, phone, question, summary, selected configuration and a short conversation excerpt. Fixed owner recipient and token are server-side. No calendar event is created by this flow. Queue is durable before acknowledgement, retries reuse the VK random_id, sent markers remove message contents, and interrupted acceptance is reconciled from the queue.

## Deployment and verification

- Apps Script active deployment: version 13, 20 December 2026 00:39 Asia/Yekaterinburg.
- Website client asset: lana-chat.js?v=20261220-consultation. Pages build and deployment run 50531012834 succeeded.
- 41 mocked session/dialogue/handoff tests and 10 mocked notification tests passed. These include contact editing, explicit confirmation, cancellation, reload, duplicate suppression, VK retry and interrupted acceptance recovery.
- Live owner-run probe at 00:42: consultation КС-0001, status sent, VK message ID accepted, no booking in response, repeat confirmation suppressed. Real Luna route used: customer Anna in Perm, not ready for measurement, asks about purchasing materials independently.
- Probe session was deleted after test; previous visitor conversations were left intact.
- Updated client asset loaded in the browser; existing booked conversation restored after reload.
- Owner receipt confirmation and customer-side manual walkthrough of the new consultation controls remain pending.

## Scope and limits

The full client UI walkthrough was not performed on the existing booked browser session because it is ended and was preserved. The live smoke test used the same server dispatch with a disposable session. Public enable flags, production capacity, FAQ approval, and public launch checklist remain separate work. The probe helper is saved in Apps Script editor HEAD and in apps-script/probe-consultation.gs; it is not required by the deployed public handler. Do not copy it twice if importing split repository files into the single live WebChat file.
