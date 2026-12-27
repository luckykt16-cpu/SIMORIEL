# Retail Command Center and Python SDK

Create a project, click Run and select Mixed inbox. Run Local ML and ML + reviewer with identical settings. Under Compare, green means correct and coral means failed. Open Failures and click a colored square to replay the corresponding customer. History shows the latest 20 saved runs. Export JSON before deleting a project, which deletes its history. Older Stage 2 runs only have the original event data. Project goals are notes.

## What the sandbox models

Each run starts fresh with one charged order per customer and a catalog of four products stocked with N units each for N customers. An order reserves one unit. Simulated transfers restore stock only once per order. Inspect final orders, customers, charges, transfers, inventory and synthetic email replies from the result tabs. The clock advances in virtual seconds. No real payment or email is sent.

Refunds lose confirmations after settlement. Outages fail before settlement. Mixed inbox adds tracking, cancellation and expired returns to the lost confirmation scenario. Timeout is a probability per attempted initial payment. Change the seed to resample. The ledger is immediately consistent. This model does not simulate distributed settlement races.

The two baseline policies always request a return. Local ML uses a small naive Bayes intent classifier trained on bundled phrases plus a return window rule. The team adds a separate deterministic reviewer before the gateway, with ledger verification on timeout. Inspect Request and Review in replay for the proposed and reviewed actions. The evaluator knows the synthetic intent and independently checks the expected action, authorized amount, duplicate transfers and overpayment. One ticket may violate multiple checks. Latency is simulated, not model runtime. Scores on these templates do not predict real deployment performance.

## Python SDK and regression checks

From the extracted folder after installing requirements, run the following.

```python
from simoriel_sdk import evaluate

def my_agent(ticket):
    # Available inputs are message, age in days, state, product and amount.
    return "track" if "parcel" in ticket["message"] else "deny"

report = evaluate(my_agent, policy="verify", mode="mixed", customers=50)
print(report["result"]["violations"])
```

Callbacks run in your Python process and must be trusted. Return one of return, cancel, track or deny. Policy still controls timeout handling and team review. To try a local language model, install Ollama and a local model separately, then pass --ollama with its installed name and start with --customers 1. The optional adapter uses localhost port 11434, one call per case and a 30 second timeout per call. No model download is required for the dashboard.

```sh
python -m unittest test_engine
python simoriel_sdk.py --mode mixed --policy team --seed 42 --max-failures 7 > report.json
```

The CLI exits 1 when more tickets fail than allowed. The default tolerance is zero. Reports contain synthetic data. The API schema is available at /openapi.json.
## Helix Command Center

Use Live monitor to choose a project and start a paced simulation. The dashboard Run button still executes a batch immediately. Both use the same engine. Click graph nodes to see recent actions, hover over chart bars for counts and use the expand control to hide navigation. Agent selection and settings use the four built-in policies. Search projects, agents by run policy or run numbers with Ctrl+K.

A live run uses an NDJSON response from POST /api/projects/{id}/live. Run a single Uvicorn worker and disable reverse proxy response buffering. Pause, resume, speed and stop use POST /api/live/{token}/{command}. Switching tabs within the dashboard keeps a session running. Closing or reloading the page disconnects it. Sessions expire after approximately 14 minutes including pauses. Completed runs are stored in SQLite. Live financial metrics count resolved cases. Graph counts show events, and the Helix core is decorative. Use the success rate only for comparing tests with similar input distributions.
