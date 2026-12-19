<div align="center">

# 🦈 Sharky

### A Sunlit Underwater World

<img src="assets/sharkie/idle/1.png" alt="Sharky" width="170" />

<br />

![Status: Early Preview](https://img.shields.io/badge/Status-Early%20Preview-FFB703?style=for-the-badge)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-FB8500?style=for-the-badge&logo=javascript&logoColor=white)

</div>

> [!NOTE]
> **Current Stage (Work in Progress):** **Sharky** is currently an early playable preview. Right now, you can swim freely through a living coral reef with a looping tropical Light Mode soundtrack, collect wave-patterned coins and poison bottles with live HUD updates, hear and feel distinct reef-rock bounce and sandy seabed brush effects, watch marine creatures physically collide with one another and bounce off reef barriers with animated electric shock/poison splash VFX and spatial collision SFX, and use the in-game pause menu with Music, SFX, and Fullscreen controls. Player combat encounters, shop purchasing, and scoring progression are coming in upcoming updates.

---

## 🌊 Current Stage

Dive into a bright, sunlit reef and guide **Sharky** through clear tropical waters accompanied by a looping tropical soundtrack. Even at this stage, the ocean feels alive—sunbeams shimmer from above, ocean currents drift across the reef, sea plants sway along the sandy floor, collectible coins and glowing poison bottles drift through the water, reef bounces and sand puffs respond with tactile audio and motion feedback, Sharky dozes off when resting, and patrolling jellyfish and pufferfish physically bounce off one another and reef barriers with animated electric/poison effects and matching underwater collision SFX.

---

## ✨ What's Currently in the World

- 🦈 **Fluid Swimming, Dashing & Full Animations:** Glide freely in every direction, dart forward with a quick dash, weave through rock tunnels and reef boulders with directional collision feedback, and watch Sharky drift into a sleepy snoring idle when resting, with all attack, hurt, and defeat animations prepared for upcoming actions.
- 🎵 **Tropical Reef Soundtrack & Material SFX:** Looping sunlit coral-reef background music paired with pooled underwater sound effects for coin and poison-bottle pickups, elastic reef-rock barrier bounces, soft sandy seabed brushes, and viewport-gated creature collision SFX (elastic bump, electric spark, and toxic poison splash).
- 🪙 **Collectible Coins & Poison Bottles:** Spinning golden coins arranged in smooth waves through open water and glowing poison bottles resting in the sand or bobbing gently in the currents—collect them on contact with instant HUD updates and pickup chimes.
- 📊 **Live Player HUD:** Top-left status display featuring Health, Stamina, and EXP bars, live Coin and Poison counters, the Bubble Armor icon, the `Press Tab to pause` hint, and a blinking `Press B to buy.` hint once enough coins are collected *(shop purchasing coming soon)*.
- ⏸️ **In-Game Pause Menu, Audio & Fullscreen:** Press `Tab` to pause the simulation and adjust persistent **Music** and **SFX** volume faders live, toggle **Music** and **SFX** via smooth animated pill switches, or switch **Fullscreen** mode on and off.
- 🪼 **Interactive Jellyfish & Pufferfish (Creature Collision Matrix):** Regular and electric jellyfish plus solo toxic pufferfish and a swimming pufferfish school share the reef with elastic 2D momentum collisions, elastic Circle-vs-AABB barrier bounces with patrol reversal, and symmetric `NORMAL` / `ELECTRO` / `POISON` interactions—triggering `ELECTRO_STUN` shock-jitter with animated cyan lightning sprites, `POISON_DOT` with animated green toxic bubble-splash sprites, and viewport-gated collision SFX *(player combat interactions coming soon)*.
- 🌿 **Swaying Sea Floor & Reef Flora:** Vibrant kelp, seagrass, sea fans, and anemones sway naturally with the water along the sandy seabed.
- ☀️ **Sunlit Reef Atmosphere & Ocean Currents:** Warm rays of sunlight, shifting currents, calmer pockets behind rocks, floating sea particles, rising bubbles, sand puffs, and surface ripples.
- 📱 **Desktop & Touch Friendly:** Playable on desktop screens as well as tablets and phones in landscape view, complete with a custom Sharky browser favicon.

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** or **`Arrow Keys`** | Swim in any direction |
| **`Space`** or **`Shift`** | Quick forward dash |
| **`Mouse`** / **`Touch`** *(hold & drag)* | Steer freely in any direction |
| **`Tab`** | Open pause menu (Music, SFX & Fullscreen) |
| **`Enter`** / **`Esc`** | Resume game from pause menu |

---

## 🧰 Stack & Architecture

- **HTML5** & **CSS3** *(WCAG 2.1 AA accessible HUD & keyboard focus-trapped Pause dialog)*
- **Vanilla JavaScript** *(no external frameworks or dependencies)*
- **Modular Dual-Layer Architecture:** Strictly separated Arnesto Classic app layer (`template.js`, `data.js`, `render.js`, `ui.js`) paired with modular ES6 OOP game components (`core/`, `world/`, `items/`, `player/`, `enemy/`, `hud/`, `input/`, `engine/`)

---

## 🚀 How to Play

1. Download or copy the project folder to your device.
2. Open `index.html` in your web browser and explore the reef.
