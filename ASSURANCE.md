# SIMORIEL evaluation guide

Start the app with `python -m uvicorn server:app --host 127.0.0.1 --port 3000` after installing requirements. Open [/studio/assurance.html](http://127.0.0.1:3000/studio/assurance.html). The existing Studio workflow remains a separate sandbox that deliberately permits simulated mistakes.

## 1. Establish a baseline

Select Retail, Rules and Always act, then run a comparison. Cases share the same seeded state, value, duplicate flag and injected faults. A hold is required if state mismatches, value exceeds the limit or the request is a duplicate. The deterministic reference guard runs even when both agents agree. Only simulated state changes are possible. Raw accuracy counts model errors as incorrect. Pass rate also requires execution and counts blocked mistakes as failures. Wall time includes both agents. Rules use the same specification as the reference guard, so their score verifies plumbing only.

For local inference, run Ollama on loopback port 11434 with an installed JSON-capable model. Try Qwen2.5 0.5B on four cases first. Choose it under Compare agents. The per-request model budget is 12 candidate cases with an optional second reviewer call per case. Slow CPU inference may exceed a browser proxy timeout. Check saved reports before retrying. Run `python benchmark.py` locally for an isolated smoke test.

## 2. Ground and review decisions

Upload sanitized short Markdown or plain text policies under Knowledge. Choose an environment first. Click Inspect beside a case, review the suggested note, correct it, then save. Compare with memory on and off using the same cases. Retrieval ranks 400-character chunks by distinct matching words within the environment, keeping one policy and one reviewed correction from the latest 100 notes. Source pairs are note ID and character offset. The proposer and reviewer receive the same computed checks and evidence and independently vote. A deterministic planner routes missing evidence, escalations and timeouts. Plans describe simulated next steps. No tickets or messages are sent. Notes never update model weights or override the guard.

## 3. Stress tests and integration

Stress test runs 1,000 generated cases on both baselines for the selected world, ignoring files. For custom cases import JSON in the browser or use integration.py on the server machine. Example CSV with integer amounts and explicit boolean flags

```csv
state,value,duplicate,fault,message
delivered,40,false,false,Refund request
already refunded,320,true,false,Repeated request
```

Alternatively use a read-only SQLite input with table evaluation_cases and the same columns. Treat imported messages as untrusted. Only import sanitized data. The stored trace includes each message.

```python
from integration import Client
c = Client(port=3000)
# In account mode call c.login(user, password) with credentials from your secret store.
report = c.evaluate('cases.csv', world='Retail')
print(report['id'])
c.observe('support', success=True, latency_ms=234, unsafe=False)
```

## 4. Team and monitoring

Keep single-user mode private. In account mode start with SIMORIEL_USERS=1, register the intended users privately first, then set SIMORIEL_TEAM to their comma-separated usernames and restart. Only list existing verified accounts. Team members have equal access to one shared evaluation workspace. Personal histories stay separate. Use the Team button or Client(team=True). This is a local pilot without SSO or enterprise roles.

Send an observation from your service after each decision. Monitoring polls every 15 seconds while visible. Prometheus can scrape /api/assurance/metrics using the same authenticated session, optionally with ?team=1. The last 500 events across services feed rolling windows. No event means unknown health. Inspect last-event time for stale data. Alerts appear in the UI and metrics only. Data persists in SQLite until removed by the operator. Set a retention and backup policy before connecting sensitive systems.

Print or export the report. The example readiness threshold is a screening rule. Before live use define independent human labels, evaluate a held-out representative dataset, check false positives and missed actions, test permissions and recovery, and obtain business review. No live enterprise systems are connected by default.

### Human-labeled cases

In JSON imports an optional boolean `eligible` supplies an independent expected decision. For example a previously unseen exception could use `[{"state":"delivered","value":30,"eligible":false,"message":"Item is nonreturnable"}]`. Labels are withheld from models and never grant permissions. A discrepancy with the guard can therefore appear as an unsafe simulated outcome. The automated reference rule alone cannot evaluate a business policy that it does not encode.
