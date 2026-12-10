Objective: Phase 1 of the model-era metrics work: fix objective measurement/attribution errors (class A) before any recalibration.
Branch: dhaka/claude-blog-agent-harness-research = tracker (renamed from dhaka/e39h6 by Conductor) (draft, no-merge). Delivery: chained PRs, Feature Branch Chain (user choice 2026-12-10); one PR per task, child #1 targets tracker, later children target the previous child. Test runner: `python3 -m unittest discover -s tests`.
Evidence: .context/metrics-proposal-v1.md (research, simulation, blind validations).

## Specs

- S1 Scope. User: "Si, la idea es arreglar todos los issues y aplicar las recomendaciones? Usando ODD?" Phase 1 covers only class-A fixes confirmed by the blind validation (2026-12-10); recalibration is Phase 2, landing + release notes Phase 3, research skill Phase 4.
- S2 Delivery. User: "Si arranca con la fase 1, encaremos esto como prs encadenados".
- S3 User: "En ningun momento intentes forzar numeros, quiero entender no mas". No change may be motivated by raising a score; each fix must be justified by what actually happened in the transcript.
- S4 User: "Simpre granted para el review" (RDD candidate consent is granted).
- S5 Codex shell test outcomes: a shell test run inside a Codex `exec` wrapper resolves success/failure from the paired `event_msg` `item_completed` `CommandExecution.exit_code` (0 = success, non-zero = error; "Script failed" = error), so Verification coverage counts it. Unpaired stays unresolved (fail-closed, as today).
- S6 `/lunax` workers: a Codex rollout with session_meta `originator == "codex_exec"` that is linked to a Claude `Bash` call running `codex exec` (same cwd, rollout start within that call's time window) is a delegated child: its user messages are not human prompts, it is not a top-level session, and the parent Bash call counts as a dispatch. Unlinked `codex_exec` rollouts keep today's behavior (product decision deferred).
- S7 Codex adapter misreads: (a) `send_message` is a dispatch like `send_input`; (b) a forked child rollout keeps the id from its FIRST session_meta and does not re-count the replayed parent prefix; (c) `exec` scripts using template literals without `${}` interpolation are parsed like plain string literals.
- S8 Read-only shell: a `Bash` call whose every pipeline segment's command head is on a read-only allowlist (cat, sed -n, head, tail, grep, rg, ls, find, wc, git log/show/diff/status, ...) and that writes no file (`bash_writes_file` false; no `sed -i`, no redirection, no heredoc to file) classifies as `explore`, not `execute`. Mixed or ambiguous commands stay `execute`.
- S9 Fable: Anthropic `fable` models get a routing tier above `opus` in `_MODEL_TIERS`.
- S10 Versioning: one contract bump (20:20:20) with zero calibration delta covering S5-S9, following the v18 precedent; docs/scoring reference updated; replay semantics checked.

Out of scope (class B, Phase 2): ODD/spec-doc plan detection, unlinked codex_exec, mixed shell commands, any target/weight change.

## Tasks

- T1 S5 Codex test outcome resolution. Route: delegated (Luna) + parent fix. Status: done (branch dhaka/e39h6-01-codex-test-outcomes; commits cdeb5c7 reviewed+acked, 1414ed1 advisories assessed medium/under_budget, pending boundary).
- T2 S6 codex_exec worker attribution. Route: delegated. Status: pending. Depends T1 (same file).
- T3 S7 Codex adapter misreads (send_message, fork replay, template literals). Route: delegated. Status: pending. Depends T2.
- T4 S8 read-only shell -> explore. Route: delegated. Status: pending. Independent of T1-T3.
- T5 S9 Fable tier. Route: inline (small). Status: pending.
- T6 S10 contract bump + docs + replay check; independent verifier over the whole feature (Risk item 3: contracts others consume). Status: pending.

## Log

- L1 (2026-12-10, user, original request): "que podemos tomar de esto y aprender o modificar con esto? https://claude.dev/blog/unhobbling-agent-harnesses/ Despues habia un post de opus nuevo que hablaba de lo bueno que era y como cambiaba las cosas, ejemplo que no habia que planificar tanto. Hagamos un research grande de todas las cosas estas importantes, quiero entender un poco cómo cambiaron las métricas desde antes hasta ahora con estos modelos para luego usando ODD generar un plan para actualizar las métricas y estar más finos. Antes de todo esto quiero que me propongas cómo variarían las métricas, cómo las cambiarías. Quiero que las cosas las valides con agente ciego"
- L2 (user): "Ok valida antes de arrancar que la fase 1 sea realmente asi con un agente ciego. Si arranca con la fase 1, encaremos esto como prs encadenados"
- L3 Blind validation result: Q1 codex_exec = A (unlinked part B); Q2 Codex tests = A (516 test runs, 0 resolved; CommandExecution carries exit_code); Q3 read-only Bash = A for pure reads, B mixed; Q4 ODD plan detection = B (moved to Phase 2); Q5 Fable = A; new A: send_message, fork replay double count, template-literal exec parsing. Versioning: zero-calibration-delta bump per v18 precedent.
- L4 (user): "Quiero que la fase 4, sea hacer una skill para que haga el research de las ultimas tendencias, y me sugiera cambios (lo que hicimos en esta session)... en .context anda dejando una especie de retro / anotaciones" -> .context/retro-metrics-research.md.
- L5 T1 evidence: Luna's first version matched CommandExecution.command by string equality; real rollouts record argv (['/bin/zsh','-lc',cmd]) so 0/2555 nested calls paired. Parent added argv unwrapping, prefix match for 'Script failed', and one aggregated result per wrapper (nested calls share the wrapper call_id). RED: 2/7 failing on argv-unaware copy; GREEN 7/7; full suite 1870 OK. Real Dec 2026 Codex: test_covered 0/81 -> 70/81 (524 shell test runs). Risk: item 3 (score semantics consumed by the dashboard; bump in T6).
- L6 T1 follow-up 1414ed1: review advisories fixed (null payload in output scan, result anchored after wrapper tool_use, non-integer exit_code never pairs). RED 3/3 new tests on HEAD copy; GREEN 10/10; suite 1873 OK. RDD assess: medium, review_due false (under_budget).
- L7 (user, 2026-12-10): "Y usemos subagentes no nativo, vamos a cuidar mas el contxto (para la suguiente vez)" -> T2+ writers/explorers via Luna (/lunax); Opus reviews stay native.
