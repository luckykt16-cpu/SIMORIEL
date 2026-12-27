# SIMORIEL • From refund simulator to paid pilot

Our first buyer hypothesis is an engineering lead shipping a customer support agent with refund permissions. The release decision is whether a change causes incorrect payments.

## 1 · Demonstrate the failure — built

Open index.html in a browser or serve this directory with `python -m http.server 8192 --bind 127.0.0.1`. Visit http://127.0.0.1:8192/ and select Lost payment confirmation. Compare with Payment rejected once. Both look like unsuccessful attempts to the agent, but only one moved money. Export the trace as JSON.

The lab scores the final amount under a fictional 30-day policy. Both agents are scripts. The ledger is immediately consistent and requests run sequentially. A ledger check alone cannot prevent concurrent duplicates in real systems.

With the server running, use `python test.py` with Python Playwright and Chromium at /usr/bin/chromium.

## 2 · Validate the buyer — week 1

Interview five support automation leads. Ask about the last refund incident, how they reproduced it, who approved the fix and what testing cost. Compare their current tools against the demo. Proceed when two teams share anonymized cases and one agrees to try the prototype. Otherwise revisit the workflow.

## 3 · Connect one agent — week 2

Separate the simulator from the UI. Give a staging agent mock order lookup, refund and escalation tools. Keep the evaluator's expected outcome hidden. Limit steps, time and model spend. Record tool calls and model versions. Require all five scenarios to finish or report a clear error with no live payment access.

## 4 · Compare releases — week 3

Add partner cases, delayed ledger updates and concurrent requests. Model idempotency keys. Repeat runs across two agent versions, report failures by scenario and replay recorded events. Verify the report catches a deliberately introduced duplicate and flags unresolved refunds.

## 5 · Test willingness to pay — week 4 onward

Offer one team a scoped two-week pilot at a proposed $250. Agree on data deletion and a release checklist first. Run before two releases and measure review time and confirmed defects. Invest in hosted accounts and billing once a team pays and wants another release tested.
