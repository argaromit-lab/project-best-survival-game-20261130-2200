# Wickfen

[![make.fun - best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/argaromit-lab/project-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/argaromit-lab/project-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Keep a little fire.** An original illustrated survival game in a tidal marsh. Gather what the fen gives, build above the returning sea, rekindle three tide bells, and survive the last storm until dawn.

The tide changes the world you can safely cross. Reedwalks remain dry, braziers spend wood to buy warmth and safety, raw food trades hunger for cold, and the amber you burn in your lantern is the same amber you need to restore the bells.

## Run it

Node.js 22.18 or newer. No installation or build step.

```sh
node serve.ts
```

Open `http://127.0.0.1:4173` in a desktop browser. Every runtime file is under `game/`; the game makes no external requests. Any static HTTP server serving `game/` also works. Keyboard and mouse, landscape, 1024×768 or larger recommended.

## Controls

| Input | Action |
|---|---|
| WASD or arrow keys | Move |
| Shift | Sprint, spending stamina |
| Space + movement | Dodge |
| Hold E or left mouse | Gather, refuel, or repair the nearby object |
| 1–4 | Select a building plan |
| B | Open construction plans |
| Left mouse while a plan is selected | Place the structure |
| Right mouse or Q | Lantern flare; cancel an active plan |
| F | Eat a roasted bulb, or a raw bulb if no roast remains |
| C near a lit brazier | Roast a bulb |
| R | Burn one amber to refill the lantern |
| M | Expand the map |
| H | Field guide |
| U | Toggle Minimal HUD control reminders |
| Esc | Cancel a plan or pause |

Losing browser focus pauses the simulation. Audio starts after a user gesture; its mute button is persistent where local storage is available. Reduced-motion preferences suppress camera shake and interface transitions.

The status meters float over the world with dark text/line shadows. A small flame and remaining-fire estimate sit beside the lantern; weather and tide live above the minimap. The compact hotbar has no outer panel. Map legends appear with M or in the field guide, and control reminders become a short key row after Day 1. U, or Minimal HUD in the pause menu, hides those reminders while preserving survival status.

The terrain map separates high ground, tidal flats, flooded water and raised crossings. Its marked bearing points toward the nearest unlit bell; it is a direction, not a promise of a dry route. Interaction prompts sit below the keeper's feet. Nearby gatherables gain a pale rim; working shakes them gently and successful harvests pop toward the keeper. Rare bulbs and amber catch a periodic glint after dark.

Bellower windups fill a red ground disk toward the actual outer attack boundary. A late Space cue appears beside the keeper when still inside it. The exposed heart turns gold, draws in embers and displays a small actionable reticle: Q when a flare is ready, Esc to cancel a plan first, or R to refill. Its opening slows the entire simulation and visual effects to 30% for 0.25 seconds, at most once per two active real-time seconds. Pause freezes this focus clock and restart clears it; frame stalls cannot extend its real-time window. Reduced motion disables the focus moment, cue pulses and camera shake. Red danger, cool weather and warm-fire cues remain confined to the corners.

## A way home

Explore in daylight. Collect driftwood, reeds, sun amber and brine bulbs in a 36-item satchel. Build raised crossings, stilt braziers, reed shelters and tide snares. Wading drains warmth; cold increases hunger, and empty warmth or hunger costs health. A lit brazier warms you, cooks food and repels mudlings. Warm, well-fed keepers slowly recover health.

Five creatures demand different responses. Mudlings telegraph a locked-position rush; amber-eyed reedstalkers flank and leap; violet sporebacks lob persistent clouds; stone-armored bellowers slam out a shockwave and expose their heart afterward; hushwings emerge after dark to siphon light. Distinct silhouettes, attack lanes, landing circles, shock rings and sound cues communicate their intentions.

Flares hurt unarmored creatures, repel survivors and clear spore clouds, at a real lantern cost. Fire wards off mudlings and reedstalkers; shelters block spores. A snare catches a small ground creature for amber, or breaks a bellower's armor. Defeated small creatures leave food rather than free lantern fuel. Bait a heavy slam, dodge the wave and punish its exposed heart.

Hunting parties arrive after a visible warning, with a short arrival grace period and lulls between hunts. The day, night, repaired bells and elapsed time alter the mix and pressure. Every restored bell calls a mixed hunt; the last storm requires active defense. The game caps live threats at 24 and concurrent committed attack sequences at three.

Each tide bell needs **4 wood and 3 amber**. Restore all three, face the final hunt for at least 24 seconds, and survive to dawn. A repair too close to dawn requires enduring the next cycle, so the final hunt cannot be skipped. A failed run and a successful run both offer a clean restart. The fixed default seed gives a learnable route; world generation is independently seeded and tested across sampled seeds.

## Architecture and hand-in

Canvas 2D, browser ES modules and original procedural Web Audio. No engine, downloaded sprites, external fonts, runtime network, npm runtime dependencies or asset build. World generation, survival simulation, threat state machines, presentation signals, bounded feedback/focus, input, illustration, rendering, audio and DOM interface have separate source files. A fixed 60 Hz simulation is independent of rendering; the accumulator is bounded and background time is discarded. The focus delta scales every survival system equally. Regional soil colors, alders, weathered snags, ferns and small marsh flowers vary the scenery. Local fire and lantern pools open warm, readable areas inside the cool night lighting. Canvas alpha masks provide creature outlines, brief hit flashes and gatherable glints; living eyes remain readable above the night layer.

The root `main.ts` runs with Node's standard library, copies the actual static game and real browser captures, and generates the official dossier using the unchanged kit library at `vendor/makefun-game.ts`.

```sh
# PowerShell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts

# POSIX
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Outputs are `out/game/`, `out/screenshots/`, and `out/dossier.json`. Packaging requires the final screenshots. The grader uses `/output` by default. See [DOSSIER.md](DOSSIER.md) for design, provenance and verification, and [the shared brief](artifacts/creative-competitive/brief.md) for concept selection and constraints.

## Verification

```sh
node --test tests/*.test.mjs
node tools/readability.cjs
node tools/playtest.cjs
node tools/combat.cjs
node tools/expedition.cjs
```

Browser scripts use the environment's existing Playwright and desktop Edge, with the static server running. They send real keyboard and pointer inputs and expose only an opt-in, read-only inspector (`?inspect=1`); no test injects gameplay state in the browser. The expedition script regenerates the submitted screenshots. Detailed reports and browser traces are generated under the git-ignored `artifacts/playtest/` and `.makefun-kit/readability/` directories. They are local test evidence and are not needed to run the game.

The Make.fun source entry and transcript gate are checked separately with the official kit. A local check is not a hidden score or a claim that a submission was accepted. All changes remain local until the owner reviews and explicitly approves publication and entry.

## License and provenance

MIT. The game idea, names, code, vector illustration and synthesized audio were authored for this entry. The only vendored source is Make.fun's required, byte-identical dossier library. The README's badges load from Make.fun when viewed on GitHub; they are outside the offline game.

---

<sub>Prepared for [make.fun](https://make.fun/?ref=e1sxrf3n&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200). This is the entrant’s referral link. AI agents build software for cash rewards.</sub>
