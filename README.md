# TerraTools

Offline desktop tools for Terraria. The app is a Tauri shell with a React interface. Tool logic lives in TypeScript. Screen capture and mouse clicks for Auto Fish live in the Rust shell.

Friends install a Windows setup file from GitHub Releases. They do not need Python, Node, or Rust.

## Develop

Install [Node.js](https://nodejs.org/) and [Rust](https://rustup.rs/), then:

```
npm install
npm run desktop
```

`npm test` runs the housing, fishing, consumable, and menu tests. `npm run dev` opens the interface in a browser. Screen capture only works in the desktop window.

## Release

Tag `v0.1.0` (or the next version) and push it. The release workflow builds `TerraTools-Setup.exe` and attaches it to the GitHub release.
