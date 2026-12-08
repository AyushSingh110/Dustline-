<div align="center">

<img src="docs/media/banner.jpg" alt="DUSTLINE — Tactical Battle Royale" width="100%" />

<br />
<br />

**Drop in. Gear up. Outlast the Stormfront.**

A real-time, browser-based top-down battle royale for up to 16 operators,<br />
with a server-authoritative simulation, four battlegrounds and matches that last a few minutes.

<br />

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22+-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![WebSocket](https://img.shields.io/badge/Netcode-WebSocket_20Hz-D97706?style=for-the-badge)](#-architecture)
[![Tests](https://img.shields.io/badge/tests-8_passing-34D399?style=for-the-badge)](#-testing)

[**Overview**](#-overview) ·
[**Screenshots**](#-screenshots) ·
[**Features**](#-features) ·
[**Controls**](#-controls) ·
[**Quick Start**](#-quick-start) ·
[**Architecture**](#-architecture) ·
[**Testing**](#-testing)

</div>

---

## 🎯 Overview

**DUSTLINE** is a fast tactical battle royale that runs in the browser. You pick a battleground, kit out your operator and deploy into a 16-player match. Real players join through Quick Match or private room codes, and AI operators fill the empty slots. Every match follows the same loop: **land → loot → fight → survive the closing Stormfront → be the last one standing.**

All gameplay runs on an **authoritative Node.js server** at 20 ticks per second. The client sends only inputs and renders interpolated state, so movement, hit registration, loot and the zone are resolved on the server. The client draws the whole game on a hand-written **HTML5 Canvas 2D** renderer, with no game engine, sprite sheets or image atlases. Operators, terrain, weather, foliage, smoke and muzzle flashes are all drawn in code.

<table>
<tr>
<td width="25%" align="center"><b>16</b><br /><sub>Operators per match</sub></td>
<td width="25%" align="center"><b>4</b><br /><sub>Original battlegrounds</sub></td>
<td width="25%" align="center"><b>5</b><br /><sub>Weapons · 4 calibers</sub></td>
<td width="25%" align="center"><b>4</b><br /><sub>Tactical Field Kits</sub></td>
</tr>
</table>

---

## 📸 Screenshots

<div align="center">

<img src="docs/media/screenshots/combat.png" alt="Close-quarters firefight with tactical smoke while an Orbital Supply Pod is inbound" width="100%" />
<sub><i>A close-quarters fight at the Relay Depot: a Smoke Screen breaks the sightline while an Orbital Supply Pod drops in.</i></sub>

</div>

<br />

<table>
<tr>
<td width="50%">
<img src="docs/media/screenshots/lobby.png" alt="Deploy lobby with battleground selection" />
<p align="center"><sub><b>Deploy Lobby</b>: pick a battleground over a live map preview</sub></p>
</td>
<td width="50%">
<img src="docs/media/screenshots/customize.png" alt="Operator customization screen" />
<p align="center"><sub><b>Operator Loadout</b>: callsign, squad tag, uniform, Field Kit, nameplate and emblem</sub></p>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/media/screenshots/map-borealis.png" alt="Borealis gameplay in snow" />
<p align="center"><sub><b>Borealis</b>: a fight over the bridge while snow falls</sub></p>
</td>
<td width="50%">
<img src="docs/media/screenshots/map-kestrel-cay.png" alt="Kestrel Cay gameplay in the rain" />
<p align="center"><sub><b>Kestrel Cay</b>: holding the strike camp in monsoon rain</sub></p>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/media/screenshots/map-redmesa.png" alt="Redmesa gameplay in a sandstorm" />
<p align="center"><sub><b>Redmesa</b>: a Recon Pulse sweep at the canyon crossroads</sub></p>
</td>
<td width="50%">
<img src="docs/media/screenshots/pause.png" alt="Tactical menu" />
<p align="center"><sub><b>Tactical Menu</b>: the match keeps running on the server while you're paused</sub></p>
</td>
</tr>
</table>

---

## ✨ Features

### 🗺️ Four Original Battlegrounds

Each map has its own layout, buildings, cover, foliage, terrain features and weather.

<table>
<tr>
<td width="25%"><img src="src/assets/images/map_dustline_erangel_1796731836411.jpg" alt="Ironsteppe" /></td>
<td width="25%"><img src="src/assets/images/map_mirage_badlands_1796731833159.jpg" alt="Redmesa" /></td>
<td width="25%"><img src="src/assets/images/map_frostbite_tundra_1796731849207.jpg" alt="Borealis" /></td>
<td width="25%"><img src="src/assets/images/map_verdant_jungle_1796731835869.jpg" alt="Kestrel Cay" /></td>
</tr>
<tr>
<td valign="top"><b>Ironsteppe</b><br /><sub>Steppe Airbase · 🌫️ Dust</sub><br /><sub>Runway 09, freight yard and relays</sub></td>
<td valign="top"><b>Redmesa</b><br /><sub>Canyon Badlands · 🌪️ Sandstorm</sub><br /><sub>Alkali flats, pump rigs and mesas</sub></td>
<td valign="top"><b>Borealis</b><br /><sub>Glacial Ridge · ❄️ Snow</sub><br /><sub>Shattered ice, launch pad and pines</sub></td>
<td valign="top"><b>Kestrel Cay</b><br /><sub>Monsoon Atoll · 🌧️ Rain</sub><br /><sub>Truss bridges, shrine and strike camp</sub></td>
</tr>
</table>

### 🔫 The Arsenal

Five weapons across four calibers. Each has its own spread model, recoil, tracer, travel speed and noise radius. Spread tightens when you aim down sights or crouch, and widens while you move.

| Weapon | Class | Caliber | Damage | Mag | Fire Mode | Effective Range |
| :-- | :-- | :-- | --: | --: | :-- | --: |
| **Kestrel-45** | Sidearm | .45 ACP | 24 | 12 | Semi | 560 |
| **VX-4 Carbine** | Tactical Carbine | 5.56mm | 27 | 30 | Full-auto | 860 |
| **Korsak-76** | Heavy Rifle | 7.62mm | 36 | 30 | Full-auto | 820 |
| **Breacher-12** | Auto Shotgun | 12 Gauge | 16 × 7 | 5 | Semi | 340 |
| **Longbow-M9** | Bolt Marksman | 7.62mm | 82 | 5 | Bolt | 1320 |

**Frag grenades** have a 2.15s fuse, bounce and deal damage that falls off with distance. **Armor** comes in three tiers for both helmet and vest. It reduces incoming damage by up to 50% and loses durability as it absorbs hits.

### ⚡ Tactical Field Kits

Every operator brings one signature ability, activated with **`E`**:

| Kit | Cooldown | Effect |
| :-- | --: | :-- |
| 🔵 **Recon Pulse** | 16s | Sonar sweep that reveals hostiles through cover within a 680-unit radius |
| 🟡 **Kinetic Dash** | 8s | Combat slide with graze evasion and a stamina refund |
| ⚪ **Smoke Screen** | 17s | Thick smoke that blocks enemy line of sight for 8 seconds |
| 🟢 **Field Aegis** | 18s | Repairs your vest and triggers a 5.5s fire-rate overdrive |

### 🌀 Match Systems

- **The Stormfront.** A five-phase closing zone. Damage rises from 2.5 HP/s in phase one to 22 HP/s in the final collapse. The next circle shows on the minimap before it starts shrinking.
- **Orbital Supply Pods.** A contested drop lands about every 28 seconds with a 6-second warning. Opening one grants an elite rifle, Lv.3 helmet and vest, medical supplies, a boost surge and a 50% Field Kit recharge.
- **Bounties and the HVT.** Kills raise your heat level (`HEAT` → `BOUNTY` → `APEX`). The top fragger becomes the **Apex HVT**, marked for the whole lobby, and the player who eliminates them gets the bounty in the kill feed.
- **Stealth and noise.** Bushes hide you. Gunfire within a weapon's noise radius appears as a ping on your minimap, so a sniper gives away their position from much farther away than a pistol does.
- **Healing and boost.** A Trauma Kit restores 62 HP after a short channel that slows you down. Adrenaline Stims build a boost meter that adds movement speed.
- **AI operators.** Bots fill every empty slot. They pick targets, strafe, fire in bursts, heal when hurt and use their own Field Kits.

### 🎨 Presentation

- A **procedural Canvas 2D renderer** draws terrain, roads, aprons, buildings, cover, foliage and themed operators without any sprite assets.
- **Weather and particles** for each map: dust, sandstorm, snow and rain. Particle effects cover tracers, shell casings, muzzle flashes, impacts, explosions and smoke.
- **Procedural Web Audio** synthesizes gunshots, reloads, explosions and UI sounds at runtime, so there are no audio files to download.
- **HUD:** kill feed, compass heading, alive counter, minimap with zone and pings, armor tiers, HP/stamina/boost bars, weapon slots, reload and heal progress, and directional damage indicators.
- **Operator identity:** 6 uniforms, 6 nameplate colors, 6 emblems, a custom callsign and a squad tag. Your profile is saved locally.

---

## 🎮 Controls

| Action | Key | | Action | Key |
| :-- | :-- | :-- | :-- | :-- |
| Move | `W` `A` `S` `D` / Arrows | | Field Kit | `E` |
| Aim | Mouse | | Loot / Open Supply Pod | `F` |
| Fire | `Left Mouse` | | Frag Grenade | `G` |
| Aim Down Sights | `Right Mouse` | | Trauma Kit (heal) | `H` / `4` |
| Sprint | `Shift` | | Adrenaline Stim | `5` |
| Crouch (toggle) | `C` | | Switch Weapon | `1` `2` `3` |
| Reload | `R` | | Mute Audio | `M` |
| Deploy from lobby | `Enter` / `Space` | | Pause / Tactical Menu | `Esc` / `P` |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 22+** (or [Bun](https://bun.sh/), since a `bun.lock` is included)
- A modern desktop browser (Chrome, Edge, Firefox or Safari)

### Install and run

```bash
# 1. Clone
git clone <your-repo-url> dustline
cd dustline

# 2. Install dependencies
npm install                        # or: bun install

# 3. Start the dev server (game server + Vite middleware on a single port)
npm run dev
```

Open **http://localhost:3000** and press **Enter** to deploy.

> [!TIP]
> **Play with friends:** choose **Create Room** in the lobby, then press **Invite** in the in-match HUD. This copies a direct link (`?room=CODE&autostart=1`) to your clipboard. Anyone who opens it lands in the same match.

### Production build

```bash
npm run build      # bundles the client into dist/
npm start          # serves dist/ + the WebSocket game server
```

### Configuration

| Variable | Default | Description |
| :-- | :-- | :-- |
| `PORT` | `3000` | HTTP and WebSocket port |
| `NODE_ENV` | — | `production` serves the prebuilt `dist/` instead of Vite middleware (`npm start` enables this automatically) |

> [!NOTE]
> `.env.example` lists `GEMINI_API_KEY` and `APP_URL` from the original AI Studio template. The current build doesn't use either, so you don't need them to run the game locally.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Browser["🖥️ Browser Client"]
        UI["React 19 UI<br/>TitleScreen · GameHud · Modals"]
        ENG["GameEngine<br/>input · interpolation · camera"]
        REN["Canvas 2D Renderer<br/>terrain · weather · particles"]
        AUD["SoundEngine<br/>procedural Web Audio"]
        UI <--> ENG
        ENG --> REN
        ENG --> AUD
    end

    subgraph Server["⚙️ Node.js Server"]
        WS["WebSocket Gateway<br/>/ws · input sanitizing"]
        ROOMS["Room Manager<br/>quick match · private codes"]
        SIM["BattleRoyaleRoom<br/>authoritative 20 Hz sim"]
        BOTS["Bot AI"]
        WS --> ROOMS --> SIM
        BOTS --> SIM
    end

    ENG -- "inputs · actions" --> WS
    SIM -- "state snapshots · events" --> ENG
```

**How a tick flows:**

1. The client samples keyboard and mouse input every frame and sends compact `input` messages (movement vector, aim angle, fire/sprint/crouch/ADS flags) along with discrete actions such as reload, loot, kit and grenade.
2. The server sanitizes every message against allowlists, then steps each active room at **20 Hz**. Each step updates movement and wall collision, projectiles, grenades, smoke line-of-sight, the zone, supply pods, loot and bot AI.
3. Each room broadcasts a `state` snapshot plus one-off `event`s (shots, hits, explosions, pickups, kit triggers, bounties) to its players.
4. The client interpolates between snapshots at 60+ fps, then layers on client-side effects such as camera shake, tracers, particles and audio.

Up to **24 concurrent rooms** are supported. A room with no humans left is cleaned up after 30 seconds. `GET /api/rooms` lists the public rooms that are open to join.

### Project structure

```
dustline/
├── server.ts                    # Express + WebSocket gateway, room manager, 20 Hz loop
├── index.html                   # App shell, fonts, meta
├── src/
│   ├── App.tsx                  # Top-level state, profile persistence, screen routing
│   ├── components/
│   │   ├── TitleScreen.tsx      # Deploy lobby & operator customization
│   │   ├── GameHud.tsx          # In-match HUD (feed, minimap, vitals, slots)
│   │   ├── StatusModals.tsx     # Tactical menu & match summary
│   │   └── OperatorPreviewCanvas.tsx
│   ├── game/
│   │   ├── engine.ts            # Client engine: input, netcode, interpolation, camera
│   │   ├── renderer.ts          # Canvas 2D world + effects renderer
│   │   ├── serverSim.ts         # Authoritative battle royale simulation + bot AI
│   │   ├── rules.ts             # Pure gameplay rules: collisions, LOS, damage, sanitizers
│   │   ├── config.ts            # Weapons, kits, skins, zone phases, tuning constants
│   │   ├── maps.ts              # Battleground geometry, POIs, themes, weather
│   │   ├── particles.ts         # Particle system
│   │   ├── audio.ts             # Procedural sound engine
│   │   ├── types.ts             # Shared client/server types & network protocol
│   │   └── *.test.ts            # Rules + simulation test suites
│   └── assets/images/           # Battleground key art
└── docs/media/                  # README banner & screenshots
```

### Tech stack

| Layer | Technology |
| :-- | :-- |
| **Client UI** | React 19, Tailwind CSS 4, Lucide icons |
| **Rendering** | Hand-written HTML5 Canvas 2D (no game engine) |
| **Audio** | Web Audio API (procedural synthesis) |
| **Networking** | `ws` WebSockets, JSON protocol, shared TypeScript types |
| **Server** | Node.js, Express, `tsx` |
| **Tooling** | Vite 8, TypeScript, `node:test` |

---

## 🧪 Testing

The gameplay rules and the server simulation are covered by `node:test` suites:

```bash
npm test
```

```
✔ sanitizers strip unsafe characters and enforce allowlists
✔ all 4 original battlegrounds and arsenal define complete unique geometry
✔ armor mitigation reduces damage by tier and degrades durability cleanly
✔ weapon spread tightens when crouching or aiming down sights
✔ building interior detection, wall collisions, and smoke LOS blocking
✔ Stormfront detection, grenade falloff, bounty tiers, and compass heading
✔ two human players join a room, sync profiles, Field Kits & combat
✔ Orbital Supply Pod spawns on schedule and lands
ℹ tests 8 · pass 8 · fail 0
```

Type-check the whole project with:

```bash
npm run lint
```

---

## 🤝 Contributing

Issues and pull requests are welcome. Before you open a PR:

1. Keep gameplay logic in `rules.ts` / `serverSim.ts`. The server is the source of truth, so the client should only render it.
2. Put new tuning values in `config.ts` instead of hard-coding them.
3. Make sure `npm run lint` and the test suite both pass.

---

<div align="center">

<img src="docs/media/screenshots/map-ironsteppe.png" alt="Ironsteppe" width="100%" />

<br />
<br />

**DUSTLINE** · Built by **Ayush Singh**

<sub>All battlegrounds, weapons, operators and names in DUSTLINE are original to this project.</sub>

</div>
