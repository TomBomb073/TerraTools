# TerraTools

TerraTools is a Windows desktop hub of independent Terraria tools. Open the app, pick a tool, and work on that one thing. Fishing, housing, tracking, crafting plans, and combat math each keep their own screen and their own saved progress on your computer.

Version 1 stays on your machine. There is no account, no shared session, and no connection between two copies of the app. Friends install `TerraTools-Setup.exe` from GitHub Releases. They do not need Python, Node, or Rust.

The window uses the Premium theme, with Dark as the default and Light as the daytime version of the same look. Interface scale is in Settings. Super secret settings stay off until you turn them on, and they only reveal beta and dev features.

## Download

[Download the installer](https://github.com/TomBomb073/TerraTools/releases/download/v1.0.3/TerraTools_1.0.3_x64-setup.exe)

## What's available

These tools are in the current app.

**Auto Fish.** Watches a stretch of water, follows the hook, and reels when it dips. Screen capture and clicks run in the desktop app.

**NPC Housing.** Place town NPCs in biome houses and see who is happy together.

**Hook Stats.** Search and sort grappling hooks by reach, speed, rarity, and progression.

**Consumables.** Track Life Crystals, mana, and the other permanent boosts for each character.

**Ore Progression.** Follow the ore ladder and see what each tier crafts and unlocks.

**Potion Crafter.** Browse recipes, batch a brew, and see which ingredients you still need.

**DPS Calculator.** Pick a weapon and a target, then read expected damage, attack rate, and time to kill. Modifiers, bonuses, banners, defense, and damage variance update the result as you change them.

## Roadmap

### Version 1

The offline desktop hub. Every tool above is part of this version. Each one runs on its own, and your progress stays in the local TerraTools save folder.

### Version 2

Online shared apps. This is the version where TerraTools can connect people, so a tool can be used together instead of only on one computer. Shared play is not part of version 1.

## Develop

The app is a Tauri shell with a React interface. Tool logic lives in TypeScript. Screen capture and mouse clicks for Auto Fish live in the Rust shell.

Install [Node.js](https://nodejs.org/) and [Rust](https://rustup.rs/), then:

```
npm install
npm run desktop
```

`npm test` runs the tool tests. `npm run dev` opens the interface in a browser. Screen capture only works in the desktop window.

## Release and updates

Installed TerraTools builds update from **Settings → Updates**. Releases use Tauri's signed updater and GitHub Releases (`latest.json`).

See [docs/UPDATES.md](docs/UPDATES.md) for version bumps, signing secrets, the release checklist, and update testing.

Tag a version, such as `v1.0.1`, and push it. The release workflow builds the Windows installer, signs updater artifacts, uploads `latest.json`, and publishes the GitHub release.
