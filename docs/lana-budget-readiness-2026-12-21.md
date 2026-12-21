# Lana website budget and entry readiness — 2026-12-21

## Status
User approved 50 RUB/day and 500 RUB/month for website AI. Public access explicitly NOT authorized.
Apps Script deployment v22 applied 21 December 2026 17:55 Perm, existing endpoint unchanged.
LANA_WEB_ENABLED remains pilot. Backend still requires private pilot code on every call.
Frontend PUBLIC_LANA_ENABLED=false; prepared public greeting/consent layout without code is disabled.
Public activation still needs a reviewed server public-mode release, production booking mode/labels, and final launch approval. Merely changing the frontend flag cannot authorize public API calls.

## Budget
ProxyAPI key “Лана — сайт”: 500 RUB monthly provider budget saved; only openai/gpt-6-luna permitted.
Provider stated settings may take up to 10 minutes to propagate. Senler key unchanged.
App adds day/month accounting in Perm calendar dates: 5,000/50,000 kopecks.
Initial accounting conservatively included all prior observed website-key consumption (5.39 RUB) in today's counters.
Before every AI call a locked reservation covers UTF-8 bytes + 4096 framing allowance and 1600 output tokens.
Text-only model fixed; tools/oversize input rejected. Published rate maxima used: input/cache write 75 RUB/M, output 225 RUB/M.
Rates checked on https://proxyapi.ru/models/openai/gpt-6-luna on 2026-12-21.
Usage settles reservation at these conservative rates, not actual invoice rates. Missing/invalid usage, timeout, HTTP failures keep reservation.
Unexpected usage above reserve stops further AI calls. Tariff changes require review; this app ledger is not a provider invoice.
Day/month totals shared across sessions, reserved before the external call. Global 30 AI calls/minute, session 40/day and 5-second minimum interval.
Session/start protections remain. Resume, calendar, cancellation, rescheduling, correction and explicit specialist flow do not spend the AI budget and remain usable without the model key.
No paid tools or alternate models enabled.

## Validation
15 focused budget checks passed locally: day/month ceilings, concurrent pending reservations, Perm midnight/month rollover, settlement, unknown usage, conservative stop, per-session/global rates, oversized context, exhausted-budget history/calendar/handoff, closed gate.
Existing suites passed: 43 chat, 10 notifications, 9 cancellation, 9 reschedule, 7 phone, 8 details, 6 simulated failures, plus booking-facts assertions.
These are mocked provider/calendar tests, not induced live outages.
Live website question answered successfully after v22 deployment; text input and history retained.
Owner-run report after live call: access=pilot; limits=50/500; conservative day/month accounting=5.90 RUB; stopped=false.
No calendar booking created or changed by this live question. No VK notification test performed in this work.

## Before launch
- Approve remaining product FAQ conditions and load confirmed answers.
- Review public backend admission/abuse controls and production booking mode; preserve private/public session separation.
- Validate final consent copy and retention behavior in public layout.
- Clean disposable calendar test fixtures.
- Obtain explicit user launch instruction before exposing public entry.
