# SIMORIEL local beta

## Install and try it

From a source checkout, use Node.js 22 and Python 3.12. Run `npm ci`, `npm run build`, then `python setup_simoriel.py`. A compiled release can skip the two npm commands. Create an account to start. Keep owner-code.txt private.

Go to http://127.0.0.1:8765/welcome.html for a walkthrough. Use the Studio link in the Command Center for extended scenarios. Existing project runs and Studio trials have separate histories.

1. In Studio select Travel, eight cases, seed 42 and zero failure probability. Click Run trial.
2. Under Agents create an Always act agent and turn off reviewer. Repeat with the same parameters. Compare the matches under Results. The two baselines are deterministic. The prompt and memory switches only affect LLMs.
3. Change the exposure gate to Require my approval. Only checked high-exposure actions can proceed. The reviewer and write permission can still block them. Audit counts above-limit execution as a violation even with approval.
4. Drag Inspect after Decide to test missing context. Audit must finish the chain and Decide must precede Execute. Review after execution cannot reverse a tool effect. A workflow file includes the local agent version ID. Re-select an agent when importing on another machine.
5. In Results choose a case, then Print and select Save as PDF. In 3D replay use WebGL 2, press Play, select a desk and drag to orbit. Time is compressed by workflow step. The room illustrates recorded outcomes, with up to 12 waiting customers displayed. The same office is used across industries.

## Local inference

Install Ollama on the backend host. Use `ollama serve` if it is not already running. Use `ollama pull qwen2.5:0.5b` or another installed local model with structured output. Refresh models in Agents, select an engine, save the version, and start with one case. CPU inference may take minutes. The per-call timeout is 120 seconds. Each call uses structured output to select one simulated action or hold. Token totals are from Ollama. The model sees synthetic ticket state, your prompt and up to three prior case decisions if enabled. There is no persistent conversational memory. Install and remove models through Ollama. No model weights or credentials are distributed here.

## Testing and integrations

Run `python -m unittest test_engine test_studio` and `python simoriel_sdk.py --max-failures 7`. The CI workflow assumes this folder is the repository root. Review the hosting provider's free usage limits before enabling CI. For browser tests see README.md and verify_studio.py, which requires a temporary account server on port 8787. Always use a disposable database for tests.

The Developers tab lists API routes. The JS client uses the browser session for same-origin requests. Use probe() with a trusted Python function to call your own agent. It receives a synthetic ticket and must return the ticket operation or hold. SDK code runs in your process with your permissions. Never load untrusted plugins.

## Access and boundaries

Email and password are required. To attach the original database and become administrator, expand Link existing workspace and enter the private owner-code.txt stored beside the database. This code works once. Email ownership is not verified. Registration is open to anyone who can reach the server. Account mode uses scrypt passwords, eight-hour server sessions and one database per user. Databases store inputs and results in plaintext. Stop the server and back up all SQLite files together. Keep synthetic data only. There is no recovery service for lost passwords.

This build is for a trusted private environment. Do not expose it directly to the internet. Before production add invitation controls, throttling and resource quotas, HTTPS enforcement, retention and deletion controls, backup recovery tests, and independent security and load reviews. No public deployment or customer interviews have taken place.
