# Soft Handoff: Backend Restructuring Sub-Orchestrator

## Milestone State
- **M1: Setup Layers** - DONE.
- **M2: Refactor ai-agent** - IN_PROGRESS. The initial pass of M2 (Explorer -> Worker -> Reviewer) was executed. However, the gate FAILED because the Reviewers found a critical bug: the `AsyncGenerator` in `server/services/ai-agent.service.ts` uses `return { reply: ... }`, which is ignored by the `for await...of` loop in the controller, causing the final AI response to be dropped. The Forensic Auditor reported CLEAN, and Challengers passed, but the Reviewer failure means the gate fails.
- **M3: Refactor others** - PLANNED.

## Active Subagents
- None. All subagents for M2's first iteration have completed.

## Pending Decisions
- M2 needs to be looped back. We need to dispatch a fresh set of Explorers (or directly dispatch the Worker with the feedback) to fix the `AsyncGenerator` bug. Since we already know the bug and fix, you can dispatch 3 Explorers, passing them the failure output and Reviewer handoff reports, and they will recommend the fix strategy.

## Remaining Work
- Loop back on M2:
  1. Spawn 3 Explorers for M2 with the failure context (Reviewers 1 and 2 `handoff.md`s).
  2. Synthesize Explorer fixes and dispatch a Worker.
  3. Dispatch Reviewers/Challengers/Auditors for M2's second iteration.
- Complete M3 once M2 is DONE.

## Key Artifacts
- Scope document: `d:\Malek-3mk\proj\dorx\.agents\sub_orch_m2_backend\SCOPE.md`
- Original Reviewer 1 report (contains bug details): `d:\Malek-3mk\proj\dorx\.agents\reviewer_m2_1\handoff.md`
- Original Reviewer 2 report (contains bug details): `d:\Malek-3mk\proj\dorx\.agents\reviewer_m2_2\handoff.md`
