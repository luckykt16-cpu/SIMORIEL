# SIMORIEL 2.0 · Local pilot

SIMORIEL tests proposed actions against business constraints with simulated state changes. It does not authorize payments, issue refunds, change bookings, contact customers or train neural network weights.

## Start

For a Git checkout, run `npm ci` and `npm run build` first. From the extracted project folder, install the dependencies in requirements.txt into a Python 3.12 environment. Run this command and open [Model Arena](http://127.0.0.1:3000/studio/assurance.html).

```sh
python -m uvicorn server:app --host 127.0.0.1 --port 3000
```

The portable data and models are separate. No customer database, saved session or model weights are bundled. For local model testing install Ollama and run these commands once on the host. Make sure the loopback API at port 11434 is available. Models require disk space and local compute.

```sh
ollama pull qwen2.5:0.5b
ollama pull qwen3:4b
ollama pull all-minilm
```

Start the server after installing the encoder. If the encoder is unavailable, search uses a local synonym vocabulary. Restart after installing it. Model jobs run serially in this process and save to SQLite. Reload the report list after leaving the page. Restarting the server can interrupt unfinished jobs. Avoid public exposure. See ASSURANCE.md for account mode, integrations and monitoring.

## Five walkthroughs

1. **Model Arena.** Select Four refund checks. This preset uses Retail and a 100-unit limit. Select the two local Qwen models. Keep Rules as reviewer. Compare raw accuracy, valid proposals, unsafe proposals, inference errors, case latency and observed outcomes. The 12 combined-case limit applies to comparisons involving an LLM. Models see computed violations in specialist mode. This tests constrained action selection, not unrestricted natural-language understanding.
2. **Dataset Factory.** Preview a development split under Retail, set Cases to 100 and run the deterministic candidates. Download JSON for independent review. Use `python arena.py > cases.jsonl` to reproduce the full 10,000-record corpus including explanations and risk. Each of the eight environments includes 1,000 development cases and 250 reserved cases. These are generated variants of ten patterns per environment. The splits share templates and the reference policy. A high score on them cannot establish generalization. For independent tests, import unseen labeled JSON. Keep holdout examples out of the review library.
3. **Semantic memory.** Paste a short policy in Knowledge or load a trusted PDF with selectable text, Markdown or plain text. Review the extraction, title it and save. Search “How do I get my money back?” against a reimbursement policy. Specialist local models use the best policy and reviewed correction above the relevance threshold from up to 12 shortlisted chunks. The workspace searches the latest 100 notes by environment. Search uses a 400-character chunk size, concept overlap and local MiniLM cosine similarity when available. Do not upload secrets. Notes can influence a model and must be reviewed. Deterministic candidates do not read free-text instructions.
4. **Specialists.** Inspect a trace. The researcher retrieves excerpts, the planner chooses a conditional route, the proposer recommends an action and a critic votes. The permission guard checks state, duplicate flag and value regardless of votes. The simulator changes only synthetic state. The auditor scores the result and the optimizer suggests a specific check for the next run. Only the proposer and critic are selectable language models. The other roles are program logic. Classic mode keeps the original JSON decision protocol.
5. **Continuous improvement.** Choose Retail policy exceptions and Rules alone. Save a comparison baseline. Select Policy desk alone and enter `final sale, gift card, missing receipt` as hold phrases. Retest saved cases. The report should show cases 2, 3 and 4 fixed, but case 5 regressed. Simple phrase matching mistakes “not final sale” for an exclusion. Inspect it and save a reasoned human label. Choose Reviewed examples to test revised labels. Retesting a saved comparison instead reuses its original inputs and labels. Compare on separate unseen cases before recommending a change. A saved reference is for comparison only.

## Interpretation

- A denied action does not erase an unsafe proposal. Responses with malformed output are counted as errors and held.
- The independent human label determines the expected outcome. It is never passed into model prompts. Reviewed feedback on the same case can bias results, so turn memory off for blind comparisons.
- Valid proposal rate is the share of eligible cases an agent proposed acting on. Approval additionally requires agreement, guard permission and successful simulated execution.
- A policy may allow fewer actions than the base guard. Analyze unsafe outcomes explicitly. A reference result does not change the live business policy.
- The operational dashboard shows observed service events only when an application uses the integration client. The simulator has no live enterprise credentials.
- Reproduce the smoke tests with `python arena_check.py qwen2.5:0.5b` and `python arena_check.py qwen3:4b`. These call the specialist proposer directly. Timing varies with CPU load. Run `python -m unittest test_arena test_assurance test_studio test_engine` to check the deterministic and mocked tests.

## Validation commands

Run `python factory_check.py` from the application folder to save the simulated comparison and retail example in the parent folder. The CSV summarizes both deterministic control agents across all 10,000 generated cases. These controls validate the simulator. They are not scores for Qwen.

For a shorter diagnostic run `python compact_check.py`. This sends one constrained four-letter classification prompt per model. It tests simple labels instead of the full policy and agent pipeline. A timeout in the full workflow is an operational failure regardless of this diagnostic result. On slow CPUs use the deterministic agents first. A specialist model call can wait up to 900 seconds. No paid inference service is used.
