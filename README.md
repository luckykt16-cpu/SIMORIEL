# SIMORIEL

**Test AI agents against simulated service failures, compare their decisions and replay what happened in 3D.**

[![Regression checks](https://github.com/luckykt16-cpu/SIMORIEL/actions/workflows/regression.yml/badge.svg)](https://github.com/luckykt16-cpu/SIMORIEL/actions/workflows/regression.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-245578)
![Node.js 22](https://img.shields.io/badge/Node.js-22-31745c)
![Local beta](https://img.shields.io/badge/status-local%20beta-126a79)

[Quick start](#quick-start) · [First experiment](#first-experiment) · [Architecture](#architecture) · [Regression tests](#regression-tests)

A customer asks to cancel an order. The service times out. Should the agent retry, escalate or tell the customer the cancellation succeeded? SIMORIEL lets you inspect the agent’s response alongside the simulated order and transaction history. You can catch a confident answer that disagrees with the underlying record.

![Atlas sign-in screen with a rotating globe and animated network routes](docs/atlas.gif)

## First experiment

1. In **Studio**, choose **Travel**, eight cases and seed **42**. Set the timeout probability to zero and run a trial with a built-in agent.
2. Raise the timeout probability to **40%**. Run again with the same seed and agent.
3. Compare the pass rates in **Results**. Select a case and check the service record before deciding whether the agent handled the interruption correctly.
4. Open **3D replay**, press **Play** and select a desk to inspect a recorded decision.

| Configure a trial | Inspect recorded decisions |
| --- | --- |
| [![Studio scenario builder showing the workflow and trial settings](docs/studio.png)](docs/studio.png) | [![Studio 3D replay with service desks and playback controls](docs/replay.png)](docs/replay.png) |

The seed helps reproduce synthetic inputs. Language model responses can still vary. The replay visualizes recorded events on a compressed timeline.

## Quick start

Use Python 3.12, Node.js 22 and npm. The build uses a POSIX shell such as Bash. Built-in agents run without paid APIs or model downloads.

```bash
git clone https://github.com/luckykt16-cpu/SIMORIEL.git
cd SIMORIEL
npm ci
npm run build
python setup_simoriel.py
```

Open [SIMORIEL on localhost](http://127.0.0.1:8765/welcome.html) and create an account. The installer creates a Python virtual environment and starts the local server. Use a WebGL 2 browser for 3D replay.

**Workspace ownership.** To administer the original workspace, expand **Link existing workspace** and enter the one-time code from the server’s `owner-code.txt`. Keep that file private. Other accounts start with separate project databases.

## Architecture

```mermaid
flowchart TD
    UI["Command Center · Studio · Sandbox"] --> API["FastAPI · sessions and workspace selection"]
    API --> Engine["Python simulation and evaluation"]
    Engine --> Local["Built-in policies"]
    Engine --> Models["Optional Ollama or REST agents"]
    Engine --> Records["Case results and event traces"]
    Records --> DB[("SQLite")]
    Records --> View["Reports and Three.js replay"]
    SDK["Python SDK · GitHub Actions"] --> Engine
```

| Component | Implementation |
| --- | --- |
| User interface | Next.js, React and TypeScript for the Command Center, JavaScript and Three.js for interactive simulation views |
| Simulation | Python models synthetic orders, inventories, service requests, timeouts and review policies |
| Agent evaluation | Compare built-in policies, supply a trusted Python callback or connect an installed Ollama model or REST agent |
| Application server | FastAPI and Uvicorn serve the exported frontend and API. SQLite stores accounts, projects and run history |
| Access control | Salted scrypt password hashes, login throttling and eight-hour server sessions |

## Regression tests

The [GitHub Actions workflow](.github/workflows/regression.yml) runs the engine and Studio tests on pushes and pull requests, then checks a synthetic retail workload. Run these commands in an environment with the Python requirements installed.

```bash
python -m unittest test_engine test_studio
python simoriel_sdk.py --max-failures 7 > report.json
```

| Sample run | Result |
| --- | --- |
| Team policy, mixed inbox, seed 42 | 100 simulated customers |
| Timeouts recorded | 10 |
| Failed cases | 7 wrong decisions |
| Exit status | 0, within the seven-failure limit |

The command exits with status 1 if failures exceed the limit. A passing run can still contain incorrect decisions. The figures above describe the built-in policy on one synthetic workload.

## Scope and data handling

SIMORIEL is a local beta. Use synthetic data and keep the server private. Registration is open to anyone who can reach it. Email ownership verification and password recovery are unavailable. SQLite stores scenario inputs and results in plaintext. External agents may receive scenario data, so connect only trusted endpoints.

## Guides

- [Installation, Studio and replay](RELEASE.md)
- [Retail scenarios and custom Python agents](docs/retail.md)
- [Model Arena and policy review](SIMORIEL-2.md)
- [Conversation sandbox and connectors](SIMORIEL-3.md)
- [Reliability Lab and scheduled checks](SIMORIEL-4.md)
