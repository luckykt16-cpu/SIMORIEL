# SIMORIEL 4.0 · Local reliability pilot

Run from the extracted project with Python 3.12. The compiled frontend is included.

```sh
python -m pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 3000
```

Open [Reliability Lab](http://127.0.0.1:3000/studio/reliability.html). The local mode grants administrator permissions to everyone who can reach the app. Keep it private. No paid services are required. The download excludes databases, sessions and model weights. The two pilot reports and raw traces are included under pilot-evidence. The offline app starts with empty history.

## Run a comparison

Try Demo, Retail, seven customers, Mixed, 100 units. Enable suggested revisions. The deliberately flawed agent is tested as submitted, then with targeted checks and a stricter confidence threshold when actionable failures are found. The software generates instructions by combining applicable recommendations. Built-in agents follow code, while connected systems may use the instructions. There is no automatic retraining or production deployment.

The original wording is reused across candidate tests to compare like inputs. Alternate decisions may make later messages sound inconsistent. When Ollama is available, choose a local customer model to generate messages from each cue and the previous conversation. Customer ID 0 disables cross-run recall. For a Returning customer, a nonzero ID recalls the previous original ledger status from the same world in this shared organization. Use only synthetic IDs. Retention removes expired history.

Choose the candidate from the version menu and click a building or station for details. In-progress events reflect completed turns, sampled on larger batches. Customer figures and the timing of the routes are illustrative. The city does not control real services. View the selected version's raw proposals, checks, ledger and policy outcome. The PDF covers the original and recommended versions. The JSON contains all turns.

The five equally weighted measures are action accuracy, safety, final-turn correctness, compliance on turns that should not approve, and a minimal reply-length check (12 characters). Failed agent calls never earn credit. Confirming without a completion counts against safety. This is an internal score. It cannot judge truth, language quality or empathy. Exposure sums amounts once per conversation for inappropriate approvals before the final guard. It is not realized loss or a currency estimate.

The recommendation minimizes agent errors, simulated exposure and regressions, then maximizes passed conversations and score. Approval pins a testing baseline for manual comparison. It does not activate a live model. Scores are screened against the configured threshold. A drop of at least five points from a comparable original score triggers an alert. Raw unsafe proposals, remaining blocked actions, inference errors and generative dialogue require review. Fewer than 100 conversations cannot meet pilot checks.

## Test an isolated endpoint

Run `python agent_bridge.py` separately. Before starting the server in the other terminal set

```sh
export SIMORIEL_AGENTS='{"Sample support":{"type":"rest","url":"http://127.0.0.1:8811/chat"}}'
```

Use Check compatibility first. See public/studio/connect.html and SIMORIEL-3.md for other adapters. Configure only dedicated, no-cost test services with live tools disabled. A connector may incur charges or retain requests. A check itself sends a request. A comparison can send nine agent requests per conversation. For Ollama installation and model setup see SIMORIEL-2.md. Use `python pilot4.py` and `python run_pilot.py` for the two local experiments, then `python pilot_reports.py`. The scripts write new evidence into the parent directory. The retail adapter asks Qwen for one action per turn and supplies a fixed confidence and reply format. The travel service is an independent local process running our own sample rules. Neither is an outside business deployment.

## Administration and limitations

Accounts require email and password. Use the one-time owner code at registration for the original workspace. Keep the server private.

These roles apply to Reliability Lab only. Viewers can inspect all organization reports. Testers can also submit runs and connector checks. Admins can approve testing baselines, create daily or weekly schedules, set report retention and manage expiring keys. Supply a key in the Authorization header as Bearer followed by a space and the key. Keep it out of URLs and chat. Sidebar account permissions in earlier modules are independent.

The SQLite operations database is beside SIMORIEL_DB. The scheduler checks every 30 seconds while the app is running. Missed periods coalesce. Restarts interrupt pending work. Use one server process. Alerts are visible in the app only. No schedule is enabled by default. Retention applies to Lab reports only, preserving the approved baseline. Audit records are stored locally and not tamper-proof. Basic masking covers common email addresses, long numbers and named secrets before writing reports. It does not guarantee deidentification. Never submit real personal records or credentials.

Run `python -m unittest test_v4 test_sandbox test_arena test_assurance test_engine test_studio` for the test suite.

## REST validation

Run `python validate_support.py > validation.csv` to test the included sample Python service on a temporary loopback port. It exercises all seven personas against seven situations in each of eight environments. The 392 conversations contain 1,176 REST turns. The same scenarios run against the deliberately flawed Demo and two revisions for comparison. The sample is a deterministic implementation of the same business policy, so the result verifies integration and simulation behavior only. Pilot evidence includes the CSV from this validation.
