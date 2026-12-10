Objective: Phase 2 of the model-era metrics work: recalibrate the AQ terms that measure model behaviour or tool defaults instead of developer practice (class B), proposal first, user decision before any implementation.
Branch: dhaka/e39h6-07-recalibration (Feature Branch Chain, child of dhaka/e39h6-06-contract-bump / PR #110). Delivery: chained PRs (user choice 2026-12-10). Test runner: `python3 -m unittest discover -s tests` (pytest also used locally).
Evidence: .context/metrics-proposal-v1.md (research, simulation), odd/tasks/metrics-attribution-fixes.md (Phase 1, final real AQ 87 vs main 85, L28).

## Specs

- S1 Scope. Phase plan from Phase 1 S1: "recalibration is Phase 2". Class B items carried over (Phase 1 doc, "Out of scope (class B, Phase 2): ODD/spec-doc plan detection, unlinked codex_exec, mixed shell commands, any target/weight change") plus the Phase 1 review advisories (Phase 1 L29).
- S2 Proposal before implementation. Each class B change is proposed with real-data evidence, validated by a blind agent, and decided by the user before code changes. Planning-only until the user decides.
- S3 User: "En ningun momento intentes forzar numeros, quiero entender no mas". A recalibration is justified by what the term measures, never by the resulting score.
- S4 User: "Por ejemplo, creo que ahora no se tiene que planificar tanto, o si?" Planning terms must be conditional on task size, not a universal ritual.
- S5 User: "Simpre granted para el review" (RDD candidate consent is granted). Reviews run with Opus.
- S6 User (2026-12-10, start of Phase 2): "Si".

- S7 P1 (user decision 2026-12-10, verbatim option): "Link + worker fallback (Recommended)" — "Link through wrapper scripts the parent wrote; any codex_exec still unlinked with a single machine-built prompt is a child of an unknown parent and leaves the per-session denominators (its tool activity still counts in volume)." Implementation note: a `codex exec` rollout has one human-visible prompt by construction, so the fallback applies to every unlinked `codex_exec` rollout with exactly one non-injected user message.
- S8 P2 (user decision, verbatim option): "Review coverage (Recommended)" — "Share of change sessions with a completed review after the last code write: a review skill, a review subagent, or a gentle-ai review lifecycle (start/capture/acknowledge; not status/assess/mode). Scored like test coverage, no tool-call denominator."
- S9 P3 (user decision, verbatim option): "Make it descriptive (Recommended)" — "Publish the ratio (with and without thinking) but stop scoring it; Craft renormalizes over Verification, Context Intelligence and Compounding. Context Intelligence already scores grounded-before-write coverage."
- S10 P4 (user decision, verbatim option): "Change sessions + ODD (Recommended)" — "Denominator = non-trivial change sessions only; numerator = plan mode, a planning skill, or a spec/task document under odd/tasks/ written before the first code write. Target stays 30%."
- S11 P5 Phase 1 review advisories (attribution): exclusive linking for parallel siblings without prompt evidence (R3-004), null/non-string text parts never abort a rollout scan (R3-005), deterministic shell skill read order (R3-001), test that a parent change session gains its linked child's test outcome (R3-003), comment on `_session_key` vs bucket key (R2-002).
- S12 Versioning: one contract bump with a real calibration delta (S8-S10 change scoring), new fingerprint, docs and CONTRIBUTING updated, replay refuses payloads that lack the new inputs.

## Tasks

- T1 S1-S4 Evidence run: per-session measures on real data (Nov 1-Dec 10) for every candidate alternative (Grounding without thinking, explored-before-first-write coverage, review after last write, ODD feature docs as plan artifacts, unlinked codex_exec rollouts, delegation share). Route: inline (instrumented scratch copy). Status: done (L4).
- T2 S1-S4 Proposal v2 in .context/metrics-proposal-v2.md, grounded on T1. Route: inline. Status: done (P1-P5).
- T3 S2 Blind validation of the proposal (native Opus, code + data only, no conclusions handed over). Route: delegated (native Opus). Status: done (L5).
- T4 S2 User decision per item. Status: done (S7-S10).
- T5 S7(a) S11 Linking through parent-written wrapper scripts + exclusive linking + null-text guard. Route: delegated (Luna writer; parallel with T7-T9, disjoint surface codex_exec_links.py + its tests). Status: done, e356073 (parent fixed per-call capacity: one child per codex exec launch, unbounded in loops; loop bodies detected).
- T6 S7(b) Orphan codex_exec workers leave per-session denominators. Route: inline. Status: pending.
- T7 S9 Grounding descriptive. Route: delegated (one sequential Luna writer for T7-T9: shared aq.py/accumulator.py; context backstop). Status: done, 93edebc.
- T8 S10 Planning practice over change sessions + ODD documents. Route: delegated (one sequential Luna writer for T7-T9: shared aq.py/accumulator.py; context backstop). Status: done, 93edebc.
- T9 S8 Review coverage. Route: delegated (one sequential Luna writer for T7-T9: shared aq.py/accumulator.py; context backstop). Status: done, 93edebc.
- T10 S11 remaining advisories (R3-001, R3-003, R2-002). Route: inline. Status: pending.
- T11 S12 Contract bump, docs, real-data before/after. Route: inline. Status: pending.

## Log

- L1 (2026-12-10, user, original request of the model-era work, verbatim in odd/tasks/metrics-attribution-fixes.md L1).
- L2 (2026-12-10, user): "Si" — start Phase 2.
- L3 Final Phase 1 axis breakdown (Nov 1-Dec 10, 02a464c): AQ 87. Headroom (axis gap x pillar weight): Verification 19.2/35 (~5.5 AQ; review_skills per call 0.00086 vs target 0.004, test coverage 0.882), Discipline 7.9/17 (~2.7; planning practice share 0.105 vs 0.30), Orchestration 24.2/33 (~2.6; frequency 0.382 vs 0.78), Model mix 41.8/50 (~1.2). Saturated: Grounding (ratio 1.36, but its numerator includes 47,212 thinking blocks; without them the ratio is estimated near 0.4), Context Intelligence (0.907 vs 0.6), Compounding (4x target), Recovery 93.7.
- L4 T1 evidence (corpus accumulator, 546 session keys, 162 eligible): unlinked codex_exec workers = 115 of 135 Codex keys and 72 of 162 eligible (55 Paseo, 17 other); human Codex eligible 1. Per eligible session: ran_test 143 (88%), review after last code write 52 (32%; Claude 52/89 = 58%, Codex 0/73), planning skill 41, ODD feature doc 41 (Claude 41/89), either 61 (38%), delegated 59 (Claude 58/89). Grounding without thinking 21,042/50,529 = 0.42 (per-session median 0.39); explored before first write 161/162. First probe run read a trend-window accumulator (195 keys) and was discarded.
- L5 T3 blind Opus validation: P1 PARTIAL (workers have human Claude parents in Paseo worktrees; launched through a parent-written wrapper script `dispatch.sh` that the linker misses; parent spot check confirmed, bee6af02 references it 46 times), P2 CONFIRMED (gentle-ai review lifecycle 77 sessions uncounted; regex fixes needed), P3 CONFIRMED (thinking 69% of numerator), P4 CONFIRMED (ODD doc before first code write 35/44). Details in .context/metrics-proposal-v2.md.
- L6 (2026-12-10, user decisions via AskUserQuestion): P1 "Link + worker fallback (Recommended)", P2 "Review coverage (Recommended)", P3 "Make it descriptive (Recommended)", P4 "Change sessions + ODD (Recommended)". Recorded as S7-S10.
- L7 (2026-12-10) T5, T7-T9 landed on branch 07. T5 (e356073): Luna capped every direct call at one child; parent added `_launch_capacity` (one per launch, unbounded with loops) and `do/then/else` prefix stripping, RED first. T7-T9 (93edebc): Luna writer built the scoring change; parent added two fixes with RED tests: review coverage gated on `skill_reads` (Gemini/Pi/OpenCode cannot observe reviews) and Codex/Cursor SKILL.md reads of review skills count as reviews. 38 existing tests reconciled by three parallel Luna writers; parent rejected two weakened reconciliations (Cursor test with a false rationale; golden growth edges no longer pinned) and found one bug they masked: the `--tools` review diagnostic read Verification signals and printed 0 when the axis was not scored; fixed to count from the skills list. Suite: only the 12 known environmental failures plus tests/test_docs_metrics_sync.py (T11). Leftovers for T11: dead Grounding branch in gnomon/scoring/insights.py:255 and the Grounding glossary entry in gnomon/scoring/gstack.py:80.
