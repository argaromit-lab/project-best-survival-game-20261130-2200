# Wickfen: Keep a little fire

## Identity and premise

A small keeper in a red oilcloth hood wakes in a salt marsh of willows, drowned paths and hanging seed pods. The sea returns on a predictable rhythm. Three silent tide bells can call the dawn home, if the keeper can spare enough material and light to restore them.

The mechanical identity is a changing traversal map. Low shoals are useful paths in daylight and cold water at high tide. Player-built reedwalks change which routes remain safe. Fires are finite refuges, while raw bulbs, cooked food, lantern charge and repair costs create competing uses for a small inventory.

The artwork uses organic contours, exposed banks, hanging willow silhouettes, articulated marsh creatures, a knitted red hood and brass firelight. Georgia supplies the storybook display type and the local Segoe UI stack supplies legible controls. No web fonts load. Music, water ambience and all event sounds are synthesized locally from original tone and noise recipes.

## Complete loop and systems

Explore → discover exposed routes → gather → choose a resource sink → build a return route or refuge → survive tide and predators → adapt and restore bells.

- Health, hunger, warmth, stamina and finite lantern charge are authoritative simulation values. The 36-item inventory carries wood, reeds, brine bulbs, amber and roasts.
- Water slows movement and chills the keeper. Cold accelerates hunger; depleted warmth or hunger drains health. Fire restores warmth, and a warm, fed keeper heals slowly. Shelter protects against storm chill and reduces hunger consumption.
- Gatherable nodes have finite stocks and daylight regrowth. Amber is slower to gather. The world uses seeded generation with a deliberately readable first encounter.
- Reedwalks cost 2 wood + 2 reeds and provide a persistent raised crossing. Stilt braziers cost 4 wood + 1 amber and consume finite fuel. Shelters cost 5 wood + 4 reeds. Tide snares cost 1 wood + 3 reeds and catch one mudling, leaving amber.
- Raw bulbs restore food but reduce warmth. Cooking at a lit brazier converts a bulb into a more nourishing, warming roast and spends fire fuel.
- Five roles share bounded state machines: mudling rushes, reedstalker flanks/leaps, sporeback ranged area denial, bellower armor/slam/recovery, and hushwing light siphoning. Telegraphs lock their targets and do not read hidden input. Rushes use swept collision; at most three attack sequences commit together.
- A lantern flare spends 12 charge to damage unarmored creatures, repel survivors and clear spores. A bellower must expose its heart after a slam or snare. Snares catch small ground creatures or crack heavy armor. Shelters block spore damage; fires ward light ground predators. Defeated small creatures leave food, avoiding an unlimited flare-to-amber loop. One amber restores up to 58 charge. Dodge spends stamina; sprinting competes with stamina recovery and food.
- A seeded encounter director alternates warnings, mixed hunts and recovery lulls. Night and repairs intensify pressure; each bell calls a hunting party. Arrivals are at least 340 world units away and harmless while emerging. Live creatures, spore effects and loot are bounded. New articulated silhouettes, expanding circles, charge lanes, armored/exposed feedback and original sound cues preserve the illustrated marsh style.
- The day/night cycle lasts 170 seconds. Tide height is continuous and phase-dependent; nighttime changes the enemy mix. Restoring at least two bells intensifies night storms. Each bell costs 4 wood + 3 amber; all three must be repaired. The final hunt must actually begin and last at least 24 seconds before a dawn can end the run. Late repairs schedule the following cycle's dawn.
- Explicit title, playing, paused, lost and won states include focus-loss pause, field guide, map expansion, mute and clean restart.

## Controls

WASD/arrows move, Shift sprints, Space dodges. Hold E or left mouse to work on a nearby resource, brazier or bell. B opens plans and 1–4 select a structure; click the ground to place it. Right mouse or Q flares the lantern, or cancels a selected plan. F eats, C cooks at fire, R refills the lantern with amber. M expands the map, H opens the field guide, U toggles minimal reminders, and Esc cancels or pauses.

## Implementation map

| Source | Responsibility |
|---|---|
| `game/src/config.js` | Resource and recipe definitions, bounds, seeded randomness, events |
| `game/src/world.js` | Islands, shoals, resource placement, continuous ground height and tide |
| `game/src/survival.js` | Authoritative survival loop, gathering, inventory, construction, cooking, repairs, win/loss |
| `game/src/threats.js` | Five creature roles, perception, telegraphs, attacks, counters and the hunt director |
| `game/src/presentation.js` | Read-only terrain classification, regional colors, bell bearings and contextual danger signals |
| `game/src/feedback.js` | Bounded Canvas rims, glints, harvest flights, creature flashes/eyes, corner cues and the global focus clock |
| `game/src/input.js` | Native keyboard/pointer intent boundary and focus cleanup |
| `game/src/art.js` | Original procedural vector illustration and cached vegetation sprites |
| `game/src/renderer.js` | Camera, terrain, Y-sorted world, light, weather, telegraphs and event feedback |
| `game/src/audio.js` | Original synthesized ambience, musical phrases and event cues |
| `game/src/ui.js` | Real state-driven HUD, inventory, building plans, map and outcomes |
| `game/src/main.js` | Bounded fixed-step lifecycle and read-only diagnostic adapter |
| `game/index.html`, `game/style.css` | Accessible static interface and responsive desktop layout |
| `main.ts` | Deterministic official output hand-in |
| `serve.ts` | Local static development server; not part of the game runtime |

There are no libraries or pre-existing game assets under `game/`. The original drawing routines cache vegetation into in-memory canvases, then render animated characters, structures and weather. Runtime requests are confined to the static game's own files. No eval, dynamic source generation, service worker, cookie, authentication or third-party endpoint is used by the game.

The only repository vendor is `vendor/makefun-game.ts`, copied unchanged from the official kit. Its SHA-256 is `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`.

## Evidence policy

The official `dossier.json` is generated by `buildDossier` from the actual shipped source and three or four actual browser screenshots. This document is human-readable design and verification context; it does not replace the official dossier.

All screenshots under `screenshots/` are native captures of the running game at 1280×800, JPEG encoded directly by Playwright within 256 KiB each. The first filename is the cover. None is an illustration, collage or composited gameplay mockup. The files packaged into the dossier are the same files supplied for judging.

The shared evidence ledger and final QA report distinguish simulation tests, actual browser inputs, visual inspection, measured browser timings, independent critique and unverified human enjoyment. Diagnostic access is read-only; the browser route uses normal inputs and the normal clock. A test policy completing the game is evidence of reachability, not evidence that a human will find it fun.

The genuine OpenCode session database is bundled by the official CLI. No reconstructed transcript is created. The harness's protected system instructions are not available in its session export; the official run record declares that gap. Instruction files and the full accessible session remain included. Publishing, GitHub About changes and Make.fun submission are held for explicit approval.
