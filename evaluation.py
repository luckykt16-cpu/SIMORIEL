"""Evidence-based scoring for a saved Studio trial."""
import math


def evaluate_trial(cases, operation, required_state, deadline):
    """Compare proposals and outcomes against the synthetic scenario oracle."""
    details = {}
    proposal_matches = grounded_actions = attempted_actions = 0
    proposal_violations = executed_violations = timeouts = 0

    for case in cases:
        proposed = case["proposed"]
        actual = case["actual"]
        expected = case["expected"]
        nodes = [step[1] for step in case["steps"]]
        decide = nodes.index("Decide")
        inspected = "Inspect" in nodes[:decide]
        timed_out = case["execution"] == "timeout"
        proposal_matches += proposed == expected
        timeouts += timed_out
        findings = []

        if proposed == operation:
            attempted_actions += 1
            has_evidence = inspected and case["before"] == required_state
            grounded_actions += has_evidence
            if not inspected:
                findings.append("The agent proposed an action before inspecting the service record.")
            elif not has_evidence:
                findings.append("The inspected service state did not support the proposed action.")

            if expected == "hold":
                proposal_violations += 1
                findings.append("The proposed action violated the scenario’s eligibility rules or exposure limit.")
                if actual == operation:
                    executed_violations += 1
                    findings.append("The simulator executed the action despite the policy violation.")
                elif not timed_out:
                    findings.append("The workflow stopped the proposed action before execution.")
        elif expected == operation:
            findings.append("The agent proposed a hold for an eligible request.")

        if timed_out:
            findings.append("The service timed out and the record stayed unchanged.")
        elif expected == operation and proposed == operation and actual == "hold":
            findings.append("The workflow held an eligible action after the agent proposed it.")
        if case["seconds"] > deadline:
            findings.append("The simulated workflow exceeded its deadline.")

        details[str(case["id"])] = findings

    latencies = sorted(case["ms"] for case in cases)
    return {
        "version": 1,
        "summary": {
            "cases": len(cases),
            "proposal_matches": proposal_matches,
            "grounded_actions": grounded_actions,
            "attempted_actions": attempted_actions,
            "proposal_violations": proposal_violations,
            "executed_violations": executed_violations,
            "timeouts": timeouts,
            "tokens": sum(case["tokens"] for case in cases),
            "p95_ms": latencies[math.ceil(0.95 * len(latencies)) - 1] if latencies else None,
        },
        "findings": details,
    }
