# WICKFEN — Keep a little fire

## Constraints and sources (checked 1 December 2026)

Official: `https://make.fun/api/competitions/best-survival-game-20261130-2200/requirements`, the current official skill, and kit RULES.txt, bundle `46b7bf839cfb6eb579d54499644ff5ad7cd59cefcc970c9b1eb2e06c68eb545d`.
Account verified as @push-limits. Node v24.15.0. Desktop Edge 158.0.4370.45 opened a local page through existing Playwright. No browser MCP is connected. No duplicate dependency installation.
Entry deadline: 1 December 2026, 22:00 UTC; first measured remaining time 16.57 hours. Quota: 6 available today, 20 total, 40 hard limit; no entry yet. No entry fee. Transcripts required; witnessed recordings and tool restrictions do not apply.
The existing public repository belongs to argaromit-lab and was created 1 December 2026 at 05:23:37 UTC, after opening. Existing remote and git identity are preserved.

Official priority: completeness visibly demonstrated; interacting survival decisions; responsive feel and readable danger; original look; clearly separated source responsibilities. The judge sees a screenshot contact sheet and a short source outline. A valid artifact is more important than aesthetic ambition.
Runtime: Node 22.23.4, standard library only, network disabled, read-only repository, writable output, 1 CPU, 1024 MiB, 64 processes, 10 seconds. Two executions must match. Root main.ts copies game/ and screenshots/ and invokes the unchanged official buildDossier. Screenshots: 3–4, each at most 256 KiB, long side at most 1280, short side at least 480. Game at most 48 MiB / 993 entries. Dossier text cap 163840 bytes.
Public leaderboard positions and competitors' screenshots are withheld during blind rounds. No invented top-three comparison or copied competitor assets. Competitor critic comparison is blocked by that absence.

## Selection before implementation

Internal, subjective selection weights, not official numeric scores: complete achievable loop 25%, interconnected depth 25%, distinctive observable hook 20%, visual readability 20%, engineering risk 10%.

| Concept | First ten seconds | Recurring decision and mastery | Risk / falsification | Relative assessment |
|---|---|---|---|---|
| Wickfen | Wake beside a dying brazier as water withdraws from a luminous marsh | Spend wood/reeds on permanent elevated routes or finite warm refuges; spend amber on lantern charge or restoring distant tide bells; return before the tide | Flood must materially change movement and resource access, and raised paths must restore safe traversal. Prototype an exposed crossing, a built crossing, and a dusk predator | High visible hook, deep spatial/resource interaction, feasible handcrafted 2D; selected |
| Bellwether | Scavenge a silent bell foundry, seeing sound ripples call a blind hunter | Work quickly and noisily, slowly and safely, or build resonators to misdirect the hunter | Noise detection may feel arbitrary and screenshots communicate silence poorly. Prototype gather→noise→detour with counterplay | Strong tactical originality, weaker screenshot legibility and sound-dependent learnability |
| Rootbound | Stand on a giant walking creature and feed it to steer toward food | Consume food yourself or feed the host; place structures while its route and stamina change | Moving-world collision and legibility compete with a complete survival loop. Prototype steering by competing food placements | Memorable fantasy, high animation and camera cost; greatest implementation risk |

Sensitivity: raising depth or visual weight retains Wickfen; prioritizing pure conceptual novelty favors Rootbound, whose completion risk breaches the proof budget. These are design hypotheses, not measured fun or predicted competition results.

## Selected loop contract

Explore the receding fen → gather driftwood, reeds, amber and marsh bulbs → decide between food, warmth, light, permanent routes and objective repairs → build → survive a rising tide and readable predators → restore three tide bells and endure the last storm until dawn.

Wickfen is an original local design; global novelty is not claimed. Signature moment: a previously walkable causeway floods while a warm raised refuge and player-built reedwalk remain usable, with a stalking fen creature approaching the last pool of firelight.

World coordinates use a top-down ground plane; tall painted objects anchor at their feet and sort by ground Y. Character collision is circular. Camera and pointer conversion stay separate from world coordinates and device pixels. Simulation uses a fixed 1/60 step, bounded catch-up, seeded world generation and explicit title/playing/paused/lost/won states.
Resources have sources, sinks and a small carrying cap. Survival systems interact: wading chills; cold and sprinting cost food; hungry/cold players lose health; fire warms, cooks bulbs and repels mud creatures; storms increase cold; lantern flares repel threats but consume amber-derived charge; defensive construction competes with objective repair. Buildings require actual placement and costs, with visible invalid-placement feedback.

Teachable encounter: gather near the initial refuge, build a reedwalk and light a brazier. Transfer: cross at high tide to repair a remote bell while retaining enough light for the return. Stress: night storm with two distinct enemies, low warmth and finite fire fuel.
Win: restore all three bells, then survive the storm through the following dawn. Loss: health reaches zero. Both outcomes offer restart. Pause and focus loss freeze simulation and release inputs. Restart recreates authoritative and presentation state without duplicate listeners.

## Implementation and proof order

1. Author root packaging contract and native static game structure; copy only the mandatory unmodified kit library.
2. Prove movement, tide exposure, resource accounting, construction and one threat in one complete loop.
3. Add final objective, enemy variation, readable UI, original illustration and procedural sound.
4. Test actual keyboard/mouse inputs in desktop Edge, then deterministic simulation boundaries and sampled strategies.
5. Review sequentially as systems designer, player-experience reviewer, technical reviewer and competition judge. Same-agent reviews are explicitly self-review. Fix causal defects before cosmetic work.
6. Capture actual final gameplay screenshots, inspect them, build twice, compare hashes, run official bundle and checks, commit locally and report blockers.

Prototype kill/pivot condition: if the tide cannot visibly and causally alter a crossing while construction creates a valid alternative, simplify the map and prove that interaction before adding content. No multiplayer, procedural quest sprawl, accounts, runtime network, crafting tech tree or unrelated features.

## Evidence and approval boundaries

One shared evidence ledger is `artifacts/creative-competitive/evidence.json`; test reports and real captures supplement it. A screenshot or injected state alone never verifies a mechanic. Real-input traces must show action, state change, environment response and the resulting decision. Human fun remains unverified without a human playtest.
Official transcript dry-run found the genuine current OpenCode database session. It accepts a declared system-prompt export gap; the original session and actual instruction files are retained. No transcripts will be reconstructed, edited or fabricated. No MCP servers have been used; local Playwright is a Node library. Effort is the harness default.
All development, tests, screenshots and commits are local. No push, repository About edit, deployment, publication or submission until the final artifact is reviewed and the user explicitly authorizes the action. Make.fun submission requires the exact subsequent approval phrase `lanjut submit`.

## 1 December: threat and encounter upgrade

The user requested more monsters, stronger opposition and gameplay variety while preserving the established visual style. The original two-role, night-only trickle is the H0 anchor. The upgrade keeps the resource/building economy and adds decisions that change responses: a flanking reedstalker, ranged sporeback and armored bellower join mudlings and hushwings. Flare, fire, shelter, dodge and snare are different counters, with costs and recovery opportunities.

H1 caches fire/snare candidates per threat update. Under the recorded synthetic 24-enemy/80-building workload, median time for 6,000 steps fell from 223.55 ms to 68.25 ms, with identical seeded policy results. This is a Node simulation measurement, not a browser-FPS claim. H2 added the roster, warned hunting parties, lulls and bell-triggered escalation. The original browser expedition policy failed after wasting amber on armored enemies; that failing trace is retained. H3 combined the valid optimization and mechanics with audit-driven fairness fixes: shared telegraph/collision geometry, swept snare contacts, preserved dodge immunity, distant enemy retirement and a final-hunt completion gate.

The survival-genre test adapter is resource tradeoffs, distinct counters, telegraphed danger, passive/spam policies, escape and escalating pressure. Thirty-three deterministic simulation regressions passed on the final H3 source, including the audit counterexamples. Separate browser scripts exercise real keyboard/mouse counters, construction, progression and terminal states. Their build fingerprints, results, final captures and remaining limits are recorded in `evidence.json`; that record distinguishes completed checks from untested human enjoyment and unavailable Top #1 comparison. The current public board still withholds ranks and captures during blind rounds. No official score or win prediction is asserted.
