<p align="center">
  <img src="public/assets/sprites/title_logo.png" alt="2141" width="420" />
</p>

<h3 align="center">OFFICIAL PILOT'S FIELD MANUAL</h3>

<p align="center">
  <strong>YEAR 2141 // MULTI-VECTOR ARCADE SHOOT 'EM UP // 1 TO 4 PLAYERS ONLINE CO-OP</strong><br />
  <a href="https://2141.forthexp.com"><strong>PLAY LIVE AT 2141.FORTHEXP.COM</strong></a>
</p>

---

## TABLE OF CONTENTS

1. [Mission Briefing](#1-mission-briefing)
2. [Flight Controls](#2-flight-controls)
3. [Cockpit Instrumentation & R-Type II Beam Gauge](#3-cockpit-instrumentation--r-type-ii-beam-gauge)
4. [Starfighter Hangar & Unlock Roster](#4-starfighter-hangar--unlock-roster)
5. [Ordnance, Force Pod & Power-Up Capsules](#5-ordnance-force-pod--power-up-capsules)
6. [Hostile Fleet Recognition Guide](#6-hostile-fleet-recognition-guide)
7. [Sector Dreadnoughts (Boss Encounters)](#7-sector-dreadnoughts-boss-encounters)
8. [Flight Modes & Online Squadron Co-op](#8-flight-modes--online-squadron-co-op)
9. [Pilot Progression & Adaptive Rank](#9-pilot-progression--adaptive-rank)
10. [Maintenance & Local Development](#10-maintenance--local-development)

---

## 1. MISSION BRIEFING

The year is **2141**. Autonomous dreadnoughts have seized twenty deep-space corridors stretching from the **Orbital Foundry** to the **Throne of Khro**.

Your squadron is cleared for multi-vector sortie operations across **8 scrolling orientations**: East, Northeast, North, Northwest, West, Southwest, South, and Southeast. Every sector is procedurally charted, adapts its hostility rank to your combat performance, and culminates in a multi-phase armored Dreadnought Core.

Launch solo, compete on the shared **Daily Seed**, train in the **Flight Simulator**, or open a **2 to 4 player online room** and fly wing-to-wing with friends.

---

## 2. FLIGHT CONTROLS

2141 supports full keyboard rebinding (accessible from the top-right gear icon or the Pause menu), two built-in presets, plus direct mouse and touch flight.

| Action | WASD Preset (Default) | Arrows Preset | Mouse / Touch |
| :--- | :---: | :---: | :--- |
| **Maneuver Ship** | `W` `A` `S` `D` | `↑` `↓` `←` `→` | Drag anywhere on the playfield |
| **Primary Fire** | `J` (Hold) | `Z` (Hold) | Auto-fires while dragging / holding |
| **Wave Cannon (BEAM)** | `Space` | `X` | Right-click or tap the bottom `BEAM` gauge |
| **Barrel Roll (Deflect)** | `Shift` | `Shift` | Double-tap on playfield |
| **Toggle Force Pod** | `C` | `C` | Tap `POD: ORBIT / DOCK` in bottom bar |
| **Pause / Menu** | `Esc` | `Esc` | Tap top-right Pause icon |

> **Pilot Tip (Barrel Roll Deflection):** A well-timed Barrel Roll (`Shift`) spins your fighter for `0.56s` with a `30px` deflection aura. Enemy orbs, mines, and even Boss Sweeping Beams caught during the roll are reflected back at the hostile fleet for bonus XP.

---

## 3. COCKPIT INSTRUMENTATION & R-TYPE II BEAM GAUGE

Your visor is split into a top tactical header and an authentic **R-Type II style bottom arcade strip** drawn directly on the playfield canvas:

```text
TOP BAR:   [ 2141 | XP 14,850 | LV 4 ==== | BEST 42,100 | Stage 2 · East -> · Rail Laser Lv.2 ]   [ ♥ 3 | 🛡 | 🔊 | ⏸ ]

BOTTOM:    [ STG 02  ====|----◆ ]     BEAM [ ██████████|░░░░░░ ] RDY [SPACE]                      [ POD: ORBIT ]
             ^ sector progress & boss          ^ 45% ready notch & MAX gold charge                  ^ Force Pod toggle
```

* **BEAM Gauge (Wave Cannon):** Charges passively while in flight and faster during combat.
  * **0% to 44% (Charging):** Cyan energy bar building toward the vertical threshold notch.
  * **45% to 97% (`RDY`):** Bright cyan pulse. Press `Space` (or click/tap the `BEAM` gauge) to unleash a piercing Wave Cannon blast.
  * **98% to 100% (`MAX!`):** Flashing gold-orange overheat. Fires a full-power Wave Cannon capable of shattering boss armor and clearing entire formations.
* **Sector Track (`STG`):** Tracks your advance through the corridor with a white ship pip moving toward the crimson Boss diamond. Switches to flashing `BOSS` once the Dreadnought enters the arena.
* **Force Pod Indicator (`POD`):** Appears once a Force Pod capsule is collected. Toggle between **ORBIT** (forward escort shield + extra firepower) and **DOCK** (nose-mounted battering ram).

---

## 4. STARFIGHTER HANGAR & UNLOCK ROSTER

All 8 starfighters feature distinct base speeds, starting ordnance, chassis armor, and preferred Bit Drone profiles. Start with the **X-07 Valkyrie** and unlock the rest of the fleet through career milestones.

| Sprite | Fighter | Role & Loadout | Base Speed | Starting Weapon | Lives | Bit Drone | Unlock Requirement |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| <img src="docs/manual/sprites/ship_valkyrie.png" width="72" alt="X-07 Valkyrie" /> | **X-07 VALKYRIE** | Interceptor | `330` | Seeker | `3` | Assault | Starter (Unlocked) |
| <img src="docs/manual/sprites/ship_vanguard.png" width="72" alt="V-01 Vanguard" /> | **V-01 VANGUARD** | All-Rounder | `280` | Pulse | `4` | Assault | Clear Stage 1 |
| <img src="docs/manual/sprites/ship_nighthawk.png" width="72" alt="N-17 Nighthawk" /> | **N-17 NIGHTHAWK** | Stealth | `305` | Rail Laser | `3` | Assault | Clear Stage 2 |
| <img src="docs/manual/sprites/ship_earthcat.png" width="72" alt="RS-23 Earthcat" /> | **RS-23 EARTHCAT** | Hunter | `285` | Seeker | `3` | Assault | Clear Stage 3 |
| <img src="docs/manual/sprites/ship_firebird.png" width="72" alt="S-16 Firebird" /> | **S-16 FIREBIRD** | Striker | `295` | Spread | `3` | Assault | Clear Stage 4 |
| <img src="docs/manual/sprites/ship_khrobear.png" width="72" alt="I-30 Khrobear" /> | **I-30 KHROBEAR** | Armored Heavy | `235` | Spread | `4` | Shield | Clear Stage 5 |
| <img src="docs/manual/sprites/ship_thundersaur.png" width="72" alt="T-16 Thundersaur" /> | **T-16 THUNDERSAUR** | Shock Heavy | `255` | Pulse | `4` | Shield | Defeat 10 Bosses |
| <img src="docs/manual/sprites/ship_titan.png" width="72" alt="T-99 Titan" /> | **T-99 TITAN** | Fortress Heavy | `230` | Rail Laser | `5` | Shield | Defeat 20 Bosses |

---

## 5. ORDNANCE, FORCE POD & POWER-UP CAPSULES

Destroy glowing **Supply Pods** and high-value escorts to release upgrade capsules. Collecting matching weapon capsules raises Weapon Level up to **Lv.3**.

### Power-Up Capsules

| Sprite | Code | Capsule | Effect |
| :---: | :---: | :--- | :--- |
| <img src="docs/manual/sprites/powerup_spread.png" width="44" alt="Spread" /> | `S` | **Spread Shot** | Equips or upgrades multi-angle fan salvos for crowd control. |
| <img src="docs/manual/sprites/powerup_laser.png" width="44" alt="Rail Laser" /> | `L` | **Rail Laser** | Equips or upgrades high-velocity piercing beams. |
| <img src="docs/manual/sprites/powerup_homing.png" width="44" alt="Seeker" /> | `H` | **Seeker Missiles** | Equips or upgrades lock-on missiles that track agile targets. |
| <img src="docs/manual/sprites/powerup_force-pod.png" width="44" alt="Force Pod" /> | `F` | **Force Pod / Bit** | Deploys your indestructible Force Pod. Extra pickups equip up to 2 Bit Drones. |
| <img src="docs/manual/sprites/powerup_speed.png" width="44" alt="Speed" /> | `V` | **Thruster Boost** | Increases flight speed step (up to Lv.4). |
| <img src="docs/manual/sprites/powerup_shield.png" width="44" alt="Shield" /> | `B` | **Aegis Barrier** | Surrounds your hull in a plasma shield that absorbs one lethal impact. |

### Special Support Hardware

| Sprite | System | Tactical Function |
| :---: | :--- | :--- |
| <img src="docs/manual/sprites/force_pod.png" width="56" alt="Force Pod" /> | **Force Pod** | Indestructible plasma orb. Blocks incoming enemy fire, deals contact damage, and toggles between **Docked** and **Orbit** (`C`). |
| <img src="docs/manual/sprites/bit_assault.png" width="44" alt="Assault Bit" /> | **Assault Bit Drone** | Flanks your fighter and fires synchronized forward volleys. |
| <img src="docs/manual/sprites/bit_shield.png" width="44" alt="Shield Bit" /> | **Shield Bit Drone** | Orbits your wings and intercepts incoming enemy projectiles before they reach your hull. |
| <img src="docs/manual/sprites/fx_proj_wave.png" width="64" alt="Wave Cannon" /> | **Wave Cannon** | Unleashed from the `BEAM` gauge (`Space`). Pierces armor, clears lines of enemies, and strips Boss Turrets. |

---

## 6. HOSTILE FLEET RECOGNITION GUIDE

Memorize enemy silhouettes and threat profiles before entering contested sectors.

| Sprite | Designation | HP | XP | Speed | Combat Profile |
| :---: | :--- | :---: | :---: | :---: | :--- |
| <img src="docs/manual/sprites/enemy_drone.png" width="52" alt="Drone" /> | **Scout Drone** | `22` | `120` | `125` | Standard sine-wave patrol craft; flies in tight formations. |
| <img src="docs/manual/sprites/enemy_weaver.png" width="52" alt="Weaver" /> | **Weaver** | `14` | `90` | `135` | Fragile swarm unit that zigzags across the corridor. |
| <img src="docs/manual/sprites/enemy_interceptor.png" width="52" alt="Interceptor" /> | **Interceptor** | `30` | `180` | `195` | High-speed flanker that fires aimed plasma orbs. |
| <img src="docs/manual/sprites/enemy_swooper.png" width="52" alt="Swooper" /> | **Swooper** | `26` | `160` | `210` | Fast dive-attacker that hooks sharply across your flight lane. |
| <img src="docs/manual/sprites/enemy_lancer.png" width="52" alt="Lancer" /> | **Lancer** | `34` | `220` | `120` | Charges forward in a straight line to bisect your evasion space. |
| <img src="docs/manual/sprites/enemy_turret.png" width="52" alt="Wall Turret" /> | **Wall Turret** | `48` | `240` | `0` | Anchored to corridor bulkheads; tracks your position with steady fire. |
| <img src="docs/manual/sprites/enemy_supply.png" width="52" alt="Supply Pod" /> | **Supply Pod** | `36` | `250` | `110` | Unarmed logistics craft. Guaranteed Power-Up capsule drop on destruction. |
| <img src="docs/manual/sprites/enemy_sniper.png" width="52" alt="Sniper" /> | **Sniper** | `44` | `340` | `90` | Holds range at the far edge and fires fast precision shots. |
| <img src="docs/manual/sprites/enemy_splitter.png" width="52" alt="Splitter" /> | **Splitter** | `60` | `300` | `85` | Fractures into fast Splitter Shards when destroyed. |
| <img src="docs/manual/sprites/enemy_bomber.png" width="52" alt="Bomber" /> | **Heavy Bomber** | `72` | `320` | `95` | Armored hull that blankets the corridor with spread volleys. |
| <img src="docs/manual/sprites/enemy_mine_layer.png" width="52" alt="Mine Layer" /> | **Mine Layer** | `80` | `380` | `70` | Deploys drifting proximity mines along your flight path. |
| <img src="docs/manual/sprites/enemy_carrier.png" width="60" alt="Carrier" /> | **Drone Carrier** | `115` | `450` | `78` | Heavy command craft that launches reinforcement waves until neutralized. |
| <img src="docs/manual/sprites/enemy_shield_bearer.png" width="60" alt="Shield Bearer" /> | **Shield Bearer** | `140` | `420` | `65` | Front-armored vanguard; use Rail Laser, Seeker, or Wave Cannon to crack it. |
| <img src="docs/manual/sprites/enemy_gunship.png" width="72" alt="Gunship" /> | **Assault Gunship** | `520` | `1500` | `55` | Mid-stage mini-boss with heavy firepower and massive XP bounty. |

---

## 7. SECTOR DREADNOUGHTS (BOSS ENCOUNTERS)

<p align="center">
  <img src="docs/manual/sprites/boss_core.png" width="180" alt="Boss Core" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/manual/sprites/boss_turret.png" width="84" alt="Boss Turret" />
</p>

At the end of every sector, scroll locks and a **Dreadnought Core** (*Dreadnought Core*, *Sentinel Spire*, *Abyssal Leviathan*, *Obsidian Foundry*, *Hyperion Maw*, or *Valkyrie Bastion*) engages:

* **Armored Turret Ring:** Destroy the flanking **Boss Turrets** first to strip the core's armor protection (`ARMORED` status in the boss health bar).
* **Three Combat Phases (`PH I` -> `PH II` -> `PH III`):** As core integrity drops, the Dreadnought escalates through radial orb rings, aimed spreads, flanking mines, escort launches, and a telegraphed **Sweeping Mega-Beam**.
* **Deflection Counter:** Barrel Roll through the sweeping beam or use a charged `MAX` Wave Cannon to punish exposed phases.

---

## 8. FLIGHT MODES & ONLINE SQUADRON CO-OP

* **Arcade Campaign:** Endless procedural sectors across 20 unique biomes (*Orbital Foundry*, *Bio-Core Cavern*, *Cryo Trench*, *Solar Citadel*, *Neon Megacity*, *Quantum Lab*, *Dark Matter Rift*, *Throne of Khro*, and more). Choose any of the 8 starting flight vectors from the title hangar.
* **Daily Challenge:** A deterministic daily seed shared by all pilots with a dedicated Daily Best score.
* **Flight Simulator (Tutorial):** Interactive 7-step training sortie covering movement, primary fire, Barrel Roll deflection, Force Pod toggling, Wave Cannon charging, and a live training boss.
* **Online Squadron Co-op (2 to 4 Players):**
  * Click the **Wi-Fi icon** next to Settings on the title screen (or **Online Co-op** in the Pause menu) to open the Squadron Lobby.
  * **Host Private Room:** Generates a 6-character invite code and one-click shareable link (`https://2141.forthexp.com/?room=CODE`).
  * **Host Public Room / Quick Match:** Lists your squadron in the public 2141 lobby or matches you into an open room automatically.
  * **Mid-Run Pause Handover:** Already deep into a solo run? Pause (`Esc`), open **Online Co-op**, and select **Host Current Run** to bring up to 3 wingmen directly into your active stage without losing your progress or score.
  * **Peer-to-Peer WebRTC:** Rooms signal through `play-api.forthexp.com` and stream live authoritative snapshots over low-latency WebRTC DataChannels.

---

## 9. PILOT PROGRESSION & ADAPTIVE RANK

* **Per-Ship Pilot Levels:** Every XP point earned in real runs banks toward your active starfighter's Pilot Level. Leveling up mid-run triggers an immediate **Level-Up Boon** (instant Aegis Shield + Weapon Level Up), and higher pilot levels grant permanent starting weapon and life perks on that hull.
* **Adaptive Difficulty Director:** Tracks hit rate, time-to-kill, and survival streaks in real time, adjusting enemy speed, spawn density, and fire rate across difficulty tiers. Review your exact Stage Clear breakdown and Rank math after every boss defeat.

---

## 10. MAINTENANCE & LOCAL DEVELOPMENT

```bash
# Install dependencies (from monorepo root or apps/2141)
pnpm install

# Start local dev server (http://localhost:3000)
pnpm --dir apps/2141 dev

# Run TypeScript check
pnpm --dir apps/2141 exec tsc --noEmit

# Build static export for GitHub Pages (outputs to apps/2141/out/)
pnpm --dir apps/2141 build
```

Optional environment variable:
* `NEXT_PUBLIC_PLAY_API`: Overrides the default online signaling endpoint (`https://play-api.forthexp.com`).
