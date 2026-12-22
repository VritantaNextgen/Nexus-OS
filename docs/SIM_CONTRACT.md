# Simulation contract

Every island has a game where the learner changes live system variables and sees the consequence at once. A sim is one file, `site/sims/<id>.js`, made of a pure **engine** and a **view**, hosted by `site/sims/simkit.js`. Read `site/sims/_example.js` first: it shows every part of this contract in about 120 lines.

## The file

```js
(function (root) {
  'use strict';
  const engine = { /* pure, no DOM */ };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }   // node tests stop here
  root.NX.registerSim({ id: engine.id, title, sandbox, engine, howto: { … }, view: { render(ctx, state) { … }, guide(state, ctx) { … } } });
})(typeof window !== 'undefined' ? window : globalThis);
```

Do not edit `simkit.js` (the games fixer owns it), `lessons/kit.js` or any other file. Put helpers inside your own file.

## Engine (pure, deterministic, tested headless)

| Member | Contract |
|---|---|
| `id` | the file name without `.js` |
| `domain` | island id: prog, dsa, db, os, net, sec, swe or auto |
| `realtime` | `true` if time passes in `tick` actions: the host then shows Run, Pause and Step |
| `levels` | at least 3 challenge levels, easy to hard: `{title, goal, …params}`. `goal` is one plain sentence saying what winning means |
| `create({mode, level, seed})` | the start state. `mode` is `'sandbox'` or `'challenge'`. Plain JSON only (no Map, Set, class, function, undefined, NaN or Infinity) |
| `actions(state)` | the legal actions now (at most about 60), e.g. `[{type:'tick'},{type:'place',x:2,y:3,kind:'router'}]`. Used by the fuzzer, so it must list only legal moves |
| `apply(state, action)` | returns a NEW state; never mutates its input. Return the same `state` object for an illegal or no-op action. `{type:'tick'}` advances time when `realtime` |
| `status(state)` | `{phase:'playing'}`, `{phase:'won', score}` or `{phase:'lost', reason}`. The reason names the misconception in plain words, e.g. "the router had no route to 10.0.2.0/24" |
| `invariants(state)` | `[]` when consistent, else short strings. Check what must always hold (no two blocks overlap, packet counts conserve, locks held by live transactions only …) |
| `telemetry(prev, next, action)` | hook names this step proved, from your island's list below only. Emit when the learner demonstrates the idea (a split happened, a path was found), not on every click. A winning run must prove at least 2 different hooks; across play at least 3 |
| `demo.win`, `demo.loss` | `{opts:{mode:'challenge', level}, actions:[…]}`: a script that reaches a win or a loss exactly on its last action |

Determinism: no `Math.random`, `Date` or timers. Keep a seeded generator's state inside the state (for example an integer `rng` advanced by an LCG). Same seed and actions give the same state.

Sandbox is free play: no win needed, but a loss is allowed for a dramatic failure (a segfault, a breach), and Reset starts over.

## View (paper-craft, checked in a browser)

`view.render(ctx, state)` returns `{svg, h, controls, say, stats}`:

- `ctx`: `w` (stage width, 300 to 1240 px), `narrow` (`w < 600`), `ui` (view-only state such as the selected tool), `setUI(patch)`, `mode`, `level`, `levelDef`, `color` (the island colour), `reduced` (reduced motion), `ended`.
- `svg`: markup for a stage `w` wide and `h` tall. Draw with the kit: `NX.label`, `NX.para`, `NX.box`, `NX.sheet`, `NX.arrow`, `NX.token`, `NX.zone`, `NX.tick`, `NX.crack`, and the isometric helpers `NX.isoFit(w, gridW, gridD, maxHeight, pad, maxScale)` / `NX.iso(ox, oy, scale)`, which return `P(x,y,z)`, `tile`, `block`, `link`, `token`, `depth`. Physical things (servers, routers, memory cells, tables, machines) are isometric paper blocks; panels, tables of values and timelines are flat sheets. Draw back to front (sort by `depth`).
- `controls`: HTML buttons, selects and range inputs. An element with `data-a="type"` and optional `data-p='{"json":"payload"}'` dispatches `{type, …payload}` (plus `value` from an input or select). An element with `data-ui='{"tool":"router"}'` only changes `ctx.ui`. Group with `<h4>` labels.
- Clickable SVG shapes use the same `data-a` / `data-p` / `data-ui` attributes and an `aria-label`; the host makes them keyboard-reachable. Two-step moves (pick a tool, then a tile; pick a device, then another to link) keep the pick in `ctx.ui`.
- `say`: one or two plain sentences explaining what just happened and why. This is the teaching voice. On a phone it shows about three lines above the controls, next to the verdict, so lead with the news.
- `stats`: up to 4 `{label, value}` numbers that matter (packets delivered, page reads, p95 latency …).

Rules the checker enforces: text at least 13 px; no text overlapping text; nothing outside the stage; no sideways page scroll; works from 300 to 1240 px wide (below 600 use a simpler, stacked layout, fewer labels, larger tap targets); every control is a real button, input or select; no console errors. Colours: the island colour and `NX.PALETTE` for accents; CSS variables (`var(--ink)`, `var(--sheet)`, `var(--tint)`, `var(--line)`, `var(--mute)`, `var(--good)`, `var(--red)`, `var(--kraft)`) for neutrals so dark mode works. Never put light text on a light fill: `NX.onCol(hex)` picks ink or white.

## How to play card (`howto`, optional but every shipped sim has one)

Before the first run of each level (and the sandbox) the host shows a three-step card: **Goal** (the level's `goal`, or `sandbox`), **What to tap** and **How you win**, plus a one-line glossary. The learner dismisses it with Start; the `?` button in the level bar reopens it. Seen cards are remembered in `localStorage['nxs-howto-seen']`; a host can pass `howto: false` to `NX.playSim` to skip them.

```js
howto: {
  tap: 'Which controls to use, in one or two sentences.',
  win: 'What winning looks like, in words a newcomer understands.',
  sandboxWin: 'What a good sandbox run looks like (optional).',
  terms: [['R', 'how many replicas a read asks'], …],          // the glossary: every term the goals use
  levels: [{ tap, win, terms }, …],                            // optional per-level overrides, same index as engine.levels
  sandbox: { tap, win },                                       // optional sandbox overrides
}
```

## Guided steps (`view.guide`, optional)

`view.guide(state, ctx)` returns `null` or `{ steps: [{ t, done }], next }`. The host shows "Step k of n: …" for the first step not done, with progress dots, above the controls, and rings `next` (a CSS selector inside the host, for example `.nxs-ctl [data-ui*='"tool":"switch"']` or `.nxs-acts [data-host="run"]`): an HTML control gets a dashed outline, an SVG element a ring drawn over the scene. Use it for a first level that must teach the mechanics (Packet Router, Macro Factory, Zero-Trust and Outage Drill level 1) or a checklist that comes from data the sim already has (Blueprint Board's requirements, Estimate It's units). It must be pure and cheap: it runs on every render. Never let it change the state.

## The host on a phone

Below 900 px the host is "compact": the action sheet (verdict stamp, XP note, goal line, guided step, the `say` line, Run/Step/Reset, Fit and the fold toggle, then your `controls`) is sticky above the app's bottom dock and takes at most about half the screen; `controls` scroll inside it. The scene scales down to fit what is left, never below 85% (so 13 px text stays at least 11 px); "Fit" shows the whole scene at once. So keep `controls` short and grouped under `<h4>` headings, put the control the learner needs first at the top, and fold rarely used groups into `<details data-k="…"><summary>…</summary><div class="nxs-in">…</div></details>` (the host keeps each one open or closed across renders). Run, Step and Reset belong to the host, not to `controls`.

## Teaching bar

- The scene shows the mechanism (the mental model), not a dashboard about it.
- Challenge levels need understanding, not luck or speed; each harder level adds one idea.
- Loss reasons name the misconception and hint at the fix.
- Plain English, sentence case, no jargon without a word of explanation, no brand, university or exam-board names, no copyrighted characters.

## Checks (run until both are clean, then look at the pictures)

```
node tools/test_sims.mjs <id>          # PASS: levels, win/loss/reset, deterministic, pure, fuzz, telemetry
python3 tools/check_sims.py <id>       # PROBLEMS: 0; PNGs in .shots/sims/<id>/
```

Open the PNGs with your image reader at 1100, 780 and 390 px and in dark mode. Fix anything cramped, ugly, unreadable or confusing.

## Telemetry hooks by island

- **prog**: inspect_cell_bytes, predict_overflow_correct, stack_frame_pushed, stack_trace_predicted, deref_chain_followed, dangling_pointer_detected, block_allocated, leak_prevented, double_free_blocked, object_instantiated, invariant_preserved, dispatch_traced, vtable_lookup_predicted, race_reproduced, lock_applied_correctly, pure_function_identified, refactor_to_map_filter
- **dsa**: growth_curve_matched, ops_counter_predicted, splice_performed, access_cost_compared, collision_resolved, rehash_triggered, rotation_applied, height_kept_logn, sift_up_completed, heapify_ops_counted, sort_race_finished, comparisons_counted, frontier_expanded, shortest_path_found, heuristic_admissible, memo_table_filled, greedy_counterexample_found
- **db**: key_identified, fk_violation_caught, operator_tree_built, join_result_predicted, query_result_matched, null_logic_correct, fd_found, decomposition_lossless, btree_split_observed, index_scan_chosen, rollback_performed, crash_recovered, dirty_read_reproduced, anomaly_blocked, wait_for_cycle_found, victim_chosen
- **os**: state_transition_traced, context_switch_counted, thread_spawned, switch_cost_measured, gantt_built, avg_wait_minimised, starvation_detected, critical_section_guarded, producer_consumer_balanced, safe_sequence_found, condition_broken, address_translated, tlb_hit_ratio, page_fault_defended, belady_anomaly_seen, inode_traced, permission_set_least_privilege
- **net**: cycle_stepped, register_value_predicted, encapsulation_ordered, layer_identified, link_budget_met, media_chosen, subnet_calculated, broadcast_identified, mac_table_learned, broadcast_domain_split, route_lookup_correct, packet_delivered, handshake_completed, cwnd_adjusted, congestion_survived, dns_resolved, request_lifecycle_ordered
- **sec**: threat_classified, asset_mapped, cipher_selected, hash_vs_encrypt_sorted, chain_validated, mitm_blocked, rbac_policy_written, privilege_escalation_blocked, rule_order_correct, ddos_wave_mitigated, sqli_blocked, xss_payload_neutralised, chain_of_custody_kept, timeline_reconstructed, risk_matrix_scored, control_mapped
- **swe**: iteration_planned, requirement_traced, test_written_first, regression_caught, merge_conflict_resolved, commit_graph_traced, dom_mutation_traced, event_loop_ordered, endpoint_designed, idempotency_checked, pipeline_green, rollback_executed, traffic_spike_survived, cache_hit_ratio, bottleneck_identified, service_model_matched, overfit_detected
- **auto**: loop_automated, exit_code_checked, pattern_matched, greedy_vs_lazy_correct, pipeline_step_ordered, schema_validated, reference_type_correct, lookup_built, macro_recorded_then_refactored, object_model_navigated, pivot_built, chart_type_matched, bug_reproduced, bisect_completed, dag_scheduled, retry_policy_set

When a learner wins a challenge level, the app gives XP and credits a fold of mastery to each skill whose hooks that run proved, so emit hooks honestly: they are evidence of learning.
