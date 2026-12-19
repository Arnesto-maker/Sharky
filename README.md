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
> **Current Stage (Playable Combat & Progression Preview):** **Sharky** now features the complete core underwater combat, stamina, Bubble Armor, leveling (Levels 1–10), Market (`[B]`), and Skill Upgrade (`[U]`) systems—paired with a 5-step combat loop (`Projectile Stun` → `Enemy Stun` → `Fin Slap [Space]` → `Enemy Death` → `Passive Eat`), animated Bubble Armor shield effects, an icon-only bottom skill bar with dark-to-bright cooldown loading and a live `SHIFT` projectile changer, and a collapsible top Debug UI (`[F9]`) for live parameter & hitbox inspection. Boss encounters, World 2, and persistent savegames are planned for upcoming milestones.

---

## 🌊 Current Stage

Dive into a bright, sunlit reef and guide **Sharky** through living tropical waters with a looping Light Mode soundtrack, shifting currents, swaying floor flora, collectible coins and poison bottles, interactive jellyfish and pufferfish, and full underwater combat. Stun patrolling sea creatures with bubble projectiles (`E`) or hydrodynamic dashes (`Q`), shatter them with a Fin Slap (`Space`) featuring Meshy water-impact VFX and knockback, watch their native death animations play out, and swim through defeated enemies to passively eat them for HP, EXP, and Stamina—leveling up with golden shockwaves, unlocking `POISON` and `DEATHLY` projectiles, buying upgrades in the Market (`B`), and specializing Sharky's abilities in the Skill Upgrade menu (`U`).

---

## ✨ What's Currently in the World

- ⚔️ **5-Step Combat Loop & Stamina System:** Execute `Projectile Stun (E)` → `Enemy Stun` (frozen swim + Meshy golden-cyan dizzy halo, no retaliation on contact) → `Fin Slap (Space)` (directional Meshy water-slash VFX + knockback) → `Enemy Death` (animated native jellyfish & pufferfish death sprites) → `Passive Eat` (`+HP`, `+EXP`, `+20% Stamina` after death phase). Includes stamina costs, 1.5s idle regen scaling, 0.5s post-hit i-frames, and Dash-Ramming (`Q`) against non-spiked enemies.
- 🛡️ **Animated Bubble Armor (`idle`, `hit`, `pop`):** 100% damage absorption shield rendered directly around Sharky using 1:1 hardware-baked sprites (`815×1000` aligned) with damped collision jitter on hit and a pop animation + synthesized `bubblePop` SFX at `0`.
- 📈 **Leveling (1–10), Market (`[B]`) & Skill Upgrades (`[U]`):** Earn EXP from defeated enemies to level up with an enemy-repelling `"LEVEL UP!"` shockwave, unlock `POISON` (Lvl 5, `+3` ammo) and `DEATHLY` (Lvl 8) projectiles, spend coins & poison bottles in the Market (`[B]`), and invest 4 earned Skill Points (Lvl 3/5/7/9) into Dash Range, Stun Duration, or Fin Slap Boss Damage (`[U]`).
- 🎯 **Icon-Only Action Bar & `SHIFT` Projectile Changer:** Bottom HUD cluster with proximity fade (`0.75 → 0.30`), square skill tiles (`Q`, `E`, `SHIFT`, `SPACE`), smooth dark-to-bright cooldown fill sweeps (zero cluttering countdown text), and a live projectile icon switcher (`STUN` cyan bubble → `POISON` green bubble → `DEATHLY` golden bubble) on desktop and touch.
- 🧪 **Collapsible Top Debug UI (`[F9]`):** Compact `DEBUG [F9]` toggle at top-center expanding into live telemetry (`ANIM`, `POS`, `HP`, `ARMOR`, `STAM`, `LVL/EXP/SP`, `MODE/AMMO`, `COINS/BOTTLES`, entity counts, cooldowns), instant parameter/combat-chain controls (`ARMOR`, `HIT -20`, `GOD MODE`, `ALL MODES`, `STUN NEAR`, `SLAP KILL`), and a live canvas Hitbox/Radius overlay.
- 🦈 **Fluid Swimming, 16 Animation States & Creature Collision Matrix:** 129 cached Sharky sprites (including `eat`, `finSlap`, `bubbleTrap`, `hurtNormal`, `hurtElectricShock`, `hurtPoisoned`, `longIdle`, and terminal deaths), elastic 2D creature-vs-creature & barrier collisions, and deterministic Web-Audio synth + pooled underwater SFX.
- ⏸️ **In-Game Pause Menu, Audio & Fullscreen:** Press `Tab` to pause and adjust persistent **Music** and **SFX** volume faders, animated pill switches, and **Fullscreen** mode.
- 🌿 **Sunlit Reef Atmosphere & Mobile Landscape Support:** Swaying reef flora, shimmering sunbeams, underwater flow currents, wave-patterned collectibles, custom Sharky favicon, and responsive desktop/touch controls.

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** or **`Arrow Keys`** | Swim in any direction |
| **`Mouse`** / **`Touch`** *(hold & drag)* | 360° free steering |
| **`Q`** | Hydrodynamic Dash (5% Stamina, stuns non-spiked enemies on ram) |
| **`E`** | Fire active Range Projectile (`STUN` / `POISON` / `DEATHLY`) |
| **`Shift`** *(or `1` / `2` / `3`)* | Switch active Projectile Type (cycles unlocked modes) |
| **`Space`** | Fin Slap (2% Stamina, finishes stunned enemies) |
| **`B`** | Open / close Market modal |
| **`U`** | Open / close Skill Upgrade modal |
| **`Tab`** | Open Pause menu (Music, SFX & Fullscreen) |
| **`F9`** | Toggle Top Debug UI & Hitbox Inspector |

---

## 🧰 Stack & Architecture

- **HTML5** & **CSS3** *(WCAG 2.1 AA accessible HUD, `display: flex/none`, `>= 16px`, keyboard focus-trapped modals)*
- **Vanilla JavaScript** *(zero external frameworks or runtime dependencies)*
- **Modular Dual-Layer Architecture (48 JS Modules, 4 CSS Files, 42 OOP Classes — Arnesto Grade `S`, `100.0 / 100.0`):** Strictly separated Arnesto Classic app layer (`template.js`, `data.js`, `render.js`, `ui.js`, `uiLogic.js`) paired with modular ES6 OOP game components (`core/`, `world/`, `items/`, `player/`, `enemy/`, `hud/`, `input/`, `engine/`) and 1:1 `OffscreenCanvas` sprite baking (`0` resampled draws on Frame 2).

---

## 🚀 How to Play

1. Download or copy the project folder to your device.
2. Open `index.html` in your web browser and explore the reef.
