# SIMORIEL pilot checklist

## Who to interview

Recruit five engineering leads with support agents that can change an order. Ask for anonymized examples only. No customer records or access credentials belong in this pilot.

## Interview guide

1. Tell me about the last time an agent made a change someone had to reverse.
2. How did you reproduce the failure? What evidence did you wish you had?
3. What exactly does your team test before a release? Who approves it?
4. Which test would have caught that incident? How much work is it to run today?
5. Can you share a synthetic version of the case and a rule that defines success?

## Walkthrough

Run a deliberately unsafe retry policy on the lost confirmation scenario, then compare ledger verification with the same seed. Ask the engineer to identify the risky transaction without coaching. Capture the time, wrong turns, missing evidence and their decision about release. Let them try a service template and one version of their own policy via the Python callback.

## Evidence to collect

| Participant code | Current test time | SIMORIEL test time | Reproduced issue | False alarms | Next commitment |
|---|---|---|---|---|---|

A reasonable starting threshold is two reproducible partner cases and one partner willing to evaluate a second release. Treat this as a proposed criterion. No interviews or buying commitments have been recorded.
