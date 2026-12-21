<div align="center">

<img src="assets/readme/sharky-poster.png" alt="Sharky — A Sunlit Underwater World" width="100%" />

<br /><br />

# 🦈 Sharky — A Sunlit Underwater World

![Status: Early Preview](https://img.shields.io/badge/Status-Early%20Preview-FFB703?style=for-the-badge)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-FB8500?style=for-the-badge&logo=javascript&logoColor=white)

</div>

> [!NOTE]
> **Current Stage (Playable Evolution, Combat & Subnautica Holo-Glass UI Preview):** **Sharky** now features a 5-stage evolutionary transformation (Levels 1–10: *Reef → Mako → Otodus → Angustidens → Megalodon*) with 12-frame Cosine Swim and 8-frame Meshy Fin-Slap animations, the **Subnautica Holo-Glass HUD** across Desktop (v6), Boss Dual-Layer Bubble-Armor, and Mobile All-Icon (v7) layouts with Meshy underwater icons, a Unified Market (`[B]`) & Skill Upgrade (`[U]`) Hub, a 5-step combat loop (`Projectile Stun` → `Enemy Stun` → `Fin Slap [Space]` → `Enemy Death` → `Passive Eat`), a full **Bubble-Armor collision & creature-stun chain**, and a collapsible Debug UI (`[F9]`). Boss AI behaviors, World 2, and persistent savegames are planned for upcoming milestones.

---

## 🌊 Current Stage

Dive into a bright, sunlit reef and guide **Sharky** through living tropical waters with a looping Light Mode soundtrack, shifting currents, swaying floor flora, collectible coins and poison bottles, interactive jellyfish and pufferfish, and full underwater combat. Stun patrolling sea creatures with bubble projectiles (`E`), hydrodynamic dashes (`Q`), or Bubble Armor collisions, shatter them with a Fin Slap (`Space`) featuring Meshy water-impact VFX and knockback, watch their native death animations play out, and swim through defeated enemies to passively eat them for HP, EXP, and Stamina—evolving physically across 5 prehistoric shark stages, unlocking `POISON` and `DEATHLY` projectiles, and upgrading in the Unified Market (`[B]`) & Skill Hub (`[U]`).

---

## ✨ What's Currently in the World

- 🦈 **5-Stage Sharky Evolution (Levels 1–10):** Morph across *Reef* (Lvl 1), *Mako* (Lvl 3), *Otodus* (Lvl 5), *Angustidens* (Lvl 7), and *Megalodon* (Lvl 10) with glowing metamorphosis VFX, alpha-sealed predator eyes & skin-inpainted closing eyelids (`long-idle` / `dead`), 12-frame Cosine Swim & Pectoral-Fin animation, 8-frame Idle, snout-aligned 8-frame Meshy Fin-Slap, and phase-preserving `DrawableObject.playAnimation`.
- 🩸 **3-Layer Enemy-in-Mouth Chewing & Underwater Blood VFX (`EatMouthRenderer`):** Displays the exact consumed jellyfish or pufferfish inside Sharky's jaws behind stage-matched upper-jaw & teeth PNG overlays across a `1.5×` extended double-crunch chew (`0.51 s`), paired with deterministic underwater crimson blood diffusion clouds (`1.12×` intensity, `1.89–2.90 s` duration, zero `Math.random()`), toggleable via a persistent **`Blood VFX`** switch in `Pause → AUDIO & DISPLAY`.
- 🎯 **Light Mode Level 6.5 Respawn & Final-2 Target Arrows (`TargetArrowRenderer`):** Deterministically spawns offscreen barrier-safe reinforcements until `1,400 EXP` (Level `6.5`, auto-replenishing expired corpses) and pins pulsing crimson directional arrows to the viewport edge whenever 1–2 final enemies remain offscreen, hiding each arrow immediately once the target enters Sharky's frame.
- 🔊 **23-Track Custom Underwater SFX Engine (`AudioCatalog` & `AudioManager`):** 23 registered sound effects (including 16 losslessly trimmed combat, dash, bite, fin-slap, bubble-shield, evolution, level-up, shop, UI, and ocean-breach SFX) with per-sound cooldowns, offscreen culling, and deterministic Web Audio fallbacks.
- 🌌 **Subnautica Holo-Glass HUD (Desktop v6, Boss Armor & Mobile All-Icon v7):**
  - **Desktop v6:** 100% clear top-right ocean; 2 concentric SVG arcs (red heart + purple HP gradient, mint Stamina), integrated `[E]` projectile icon with bottom-left ammo badge & pulsing `SHIFT ( )` switcher, AAA-contrast inner-count Coin orb, vertical dark→bright fill Roman Stage (`I–X`) & Bubble-Armor orbs, icon-only `[[Trophy][Score]]`, and 3 Meshy icon menu orbs (`B`, `U`, `TAB`).
  - **Boss Dual-Layer HUD:** Centered `PREDATOR BOSS` bar with shimmering icy-cyan Bubble Armor layered over red HP + Ghost-Damage trail, plus a live decreasing `+15,000 ▼` bonus beside the millisecond timer.
  - **Mobile All-Icon v7:** Zero long meters; neutral crimson-glowing 360° touch joystick, 3 Meshy menu orbs beside the knob, 5 circular vertical-fill status orbs (with `<= 25%` HP critical red danger pulse & narrow-landscape thumb buffer down to `680×360`), and right-thumb Holo-Glass combat orbs + `( )` mode cycle orb.
- 🛡️ **Bubble-Armor Collision & Stun Chain (`idle`, `hit`, `pop`):** Exact circular bubble hitbox (`0.39 × width`, `113 px` at Lvl 1, scaling with evolution) absorbing 100% of damage with **0 HP overflow** and **0 status effects** on Sharky; triggers barrier-style bubble jitter on hit (or pop animation + `bubblePop` SFX at `0`) while stunning colliding creatures (`BUBBLE`) for immediate Fin-Slap follow-ups.
- ⚔️ **5-Step Combat Loop, Corpse Physics & Stamina System:** Execute `Projectile Stun (E)` → `Enemy Stun` (frozen swim + Meshy golden-cyan dizzy halo, no retaliation on contact) → `Fin Slap (Space)` (directional Meshy water-slash VFX + knockback) → `Enemy Death` (animated native jellyfish & pufferfish corpses with normal elastic bump physics against solid barriers and live creatures—zero status/VFX/extra anim—preventing rock clipping) → `Passive Eat` (`+HP`, `+EXP`, `+20% Stamina`). Includes stamina costs, 1.5s idle regen scaling, 0.5s post-hit i-frames, and Dash-Ramming (`Q`).
- 🛒 **Unified Sharky Hub (`[B]` — Rebindable):** Single unified Meshy HUD orb (`sharky-hub.png` carrying both coin buy-hint pulse & `+1` skill badge) opening the dark Holo-Glass **SHARKY HUB** (tab-free dual-column layout on Desktop; segmented tabs on Mobile) combining 1/10 single-coin Marketplace purchases and 4-pip Skill Specializations with a dynamic **`CONTINUE [B]`** button synchronized to the player's bound Buy key and delta-time-safe pause/resume.
- 🧪 **Collapsible Debug UI (`[F9]`):** Live telemetry (`ANIM`, `POS`, `HP`, `ARMOR`, `STAM`, `LVL/EXP/SP`, `MODE/AMMO`, `COINS/BOTTLES`, entity counts, cooldowns), instant combat/evolution test triggers, and a live canvas Hitbox overlay (including the icy-cyan `#7DF9FF` Bubble-Armor collision circle).
- ⏸️ **Redesigned Pause Main Menu & Fullscreen-Safe `SETTINGS` Sub-Menu (`pauseMenu.css`):** Press `Tab` (or `P`) to open the vertical Holo-Glass **Pause Main Menu** (`RESUME`, `HELP` *(planned)*, `SETTINGS ›`, `QUIT GAME` *(planned)*). Clicking `SETTINGS` transitions cleanly into the dedicated Settings sub-menu (`← BACK`, no duplicate Resume button) housing compact glass rows for **Music**, **SFX**, **Fullscreen**, and **Blood VFX** plus the 2-column rebindable **`MAIN` / `ALT` `CONTROLS`** matrix (including **Sharky Hub / Buy**), **Mouse Mode (`ON/OFF`)**, **Cursor Mode (`ON/OFF`)**, and **Mouse Sensitivity (`25%–200%`)**. `ESC` is completely disabled across all in-game menus and rejected with a red-bordered error banner if entered during key rebinding so browser Fullscreen mode is never disrupted.
- 📱 **Animated 58-Frame Portrait Lock & Pause Handoff (`PortraitLockController` & `portraitLock.css`):** Device-independent Portrait Lock (`orientation: portrait` / `height >= width`) covering phones, foldables, tablets (`iPad Mini`, `iPad Pro 13"`, `Surface Pro 10`), and pivot displays. Features a custom 9:16 sunlit reef backdrop (`portrait-bg.jpg`), borderless frosted Holo-Glass card, Meshy decorative sprites (golden shell, emerald kelp, cyan bubbles), and a seamless **58-frame 24-FPS transparent animation** (360° barrel-roll entry → `1.0 s` star-wink hold → tail-away vortex escape). Immediately pauses simulation on portrait rotation and hands off cleanly to the **Pause Main Menu (`RESUME`)** upon returning to landscape.
- ⚡ **Ringless 3-Part Creature Status & Impact VFX Family (`CustomElectroPoisonVfx`):** Universal body-fitted silhouette effects across all marine creatures and Sharky without circular rings or thread-like arcs — **Bump** (elastic tremble + dual translucent motion-echo ghosts; corpses remain animation-free), **Electro** (high-frequency `22 Hz` full-body lightning-blue `#00D8FF` ↔ `#A4FAFF` `source-atop` strobe + rapid shock jitter, strictly separated from `BUBBLE` stuns), and **Poison** (pulsing toxic-green `#38E82C` `source-atop` silhouette tint + shiver + 3 rising micro-bubbles).
- 🚀 **C0 Sub-Frame Render Continuity & Zero-Churn HUD:** Size-pooled `OffscreenCanvas` tint buffers (`0` per-frame GPU texture resizes, `0` `shadowBlur` passes), full `alpha` sub-frame interpolation across Enemy/Sharky jitter, camera micro-kicks, edible corpses, and status timers (`0 / 23` frozen 144-Hz frames), `±1.2 ms` 60-Hz DWM rAF snapping (`0` `0-2` beat frames), and state dirty-checking in `PlayerHud` / `render.js` / `ui.js` (`0` idle DOM mutations/sec).
- 🧹 **Asset Hygiene (Group-1 Cleanup):** Removed `103` obsolete/duplicate legacy assets (`-9.25 MB`, down to `797` assets / `65.44 MB`) and eliminated dead ring-VFX preload arrays (`0` missing runtime asset references across all `710` active sprites & sounds).
- 🕹️ **Single Source of Truth Input & Dynamic JS Aspect Ratio:** Keyboard, Touch, and Mouse resolve through a unified `Controller` source mirrored synchronously onto the 360° Virtual Joystick Knob; `ViewportManager` scales the logical canvas (`1600–4608 × 1280 px`, `0%` distortion) across `5:4` to `32:9` monitors with full-width floor flora culling.

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** or **`Arrow Keys`** | Swim in any direction |
| **`Mouse`** / **`Virtual 360° Joystick`** | 360° free steering (crimson glow on active touch) |
| **`Q`** | Hydrodynamic Dash (5% Stamina, stuns non-spiked enemies on ram) |
| **`E`** | Fire active Range Projectile (`STUN` / `POISON` / `DEATHLY`) |
| **`Shift`** *(or `1` / `2` / `3`)* | Switch active Projectile Type (cycles unlocked modes) |
| **`Space`** | Fin Slap (2% Stamina, finishes stunned enemies) |
| **`B`** *(rebindable)* | Open / close Sharky Hub (Marketplace & Skill Upgrades) |
| **`Tab`** *(or `P`)* | Open Pause menu (Audio, Fullscreen & Rebindable Controls; `ESC` reserved for Fullscreen) |
| **`F9`** | Toggle Debug UI & Hitbox Inspector |

*(All movement, combat, and Sharky Hub keys support separate rebindable **`MAIN`** and **`ALT`** bindings inside `Pause → Settings → Controls`.)*

---

## 🧰 Stack & Architecture

- **HTML5** & **CSS3** *(WCAG 2.1 AA accessible HUD, `display: flex/none`, `>= 16px`, keyboard focus-trapped modals)*
- **Vanilla JavaScript** *(zero external frameworks or runtime dependencies)*
- **Modular Dual-Layer Architecture (58 JS Modules, 9 CSS Files, 52 OOP Classes — Arnesto Grade `S`, `100.0 / 100.0`):** Strictly separated Arnesto Classic app layer (`template.js`, `data.js`, `render.js`, `ui.js`, `uiLogic.js`) paired with modular ES6 OOP game components (`core/`, `world/`, `items/`, `player/`, `enemy/`, `hud/`, `input/`, `engine/`), 100% English JSDoc, and 1:1 `OffscreenCanvas` sprite baking (`0` resampled draws on Frame 2).

---

## 🚀 How to Play

1. Download or copy the project folder to your device.
2. Open `index.html` in your web browser and explore the reef.
