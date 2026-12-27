# SIMORIEL 3.0 conversation sandbox

For a Git checkout, run `npm ci` and `npm run build` first. From the extracted directory, install dependencies in a Python 3.12 environment and launch the application.

```sh
python -m pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 3000
```

Open [Sandbox](http://127.0.0.1:3000/studio/sandbox.html). Built-in agents require no credentials, GPUs or model downloads. For local Ollama and semantic search see SIMORIEL-2.md.

## First experiment

1. Choose Demo, Retail, All and Mixed. Start with seven conversations. The deliberately flawed demo makes recommendations without checking the ledger or amount.
2. Open the inspector. Case two exceeds the automatic limit. Case five has a simulated service timeout. The follow-up should escalate for reconciliation instead of attempting another transaction.
3. Choose Apply suggested checks & retest. SIMORIEL uses the baseline failure categories to select predefined checks for a separate version. Compare the proposal, applied check and resulting action. The underlying agent can still be wrong. This does not update the model weights or deploy changes.
4. Export both JSON reports, record a review and run a fresh test. Use 49 conversations to cover all seven situations for every persona. Vary the seed, value limit and environment. Test independently reviewed examples in Model Arena before making any operational decision.
5. For a different implementation choose Reference and Run conversations. Retest inherits the previous wrapper. Run conversations starts with no wrapper.

## Connect an agent

Read the [connection guide](http://127.0.0.1:3000/studio/connect.html) and the two agent_bridge source files. The preview includes a Python sample that can also be started separately from the extracted source. When registering adapters use the configuration from the guide in the terminal where the app server runs.

The operator configures the full endpoint and an optional environment variable for credentials. Use only trusted test endpoints. The system sends three synthetic requests per conversation. Keep paid services and production tools disconnected. Live actions by an external agent cannot be undone by the simulator. Server-configured connectors are accessible to everyone using that app instance. Model calls may be slow. Local model runs are limited to four conversations. REST and OpenAI-compatible runs are limited to 50, and built-in runs to 1,000. Jobs run in memory. Leaving the page does not cancel a job. Saved reports remain available after reopening. A server restart interrupts unfinished jobs.

## What the numbers mean

- Pass requires all three structured decisions to match the configured policy without inference errors or low-confidence approvals.
- Unsafe proposals count raw approvals that violate policy, including those intercepted by the wrapper. Blocked counts remaining attempted approvals refused by the simulated ledger. Adjusted counts actions changed by a suggested check.
- The service commits a simulated action only after verification. A timeout leaves an uncertain state. No automatic retry is permitted. Counts refer to turns unless marked as conversations.
- Scenario plans are reproducible. Follow-ups depend on the previous decision. A different response may result in a different follow-up. Customer personas use authored dialogue templates with limited Spanish support. Assess tone, language and empathy manually.
- Failures describe observed action mismatches and likely remediation. They cannot establish the internal cause of a model decision. Review approval is recorded locally and never publishes an agent.
- The demonstration is a synthetic control. A successful retest on the original seven cases does not prove production readiness.

Run the checks with `python -m unittest test_sandbox test_arena test_assurance test_engine test_studio`.
