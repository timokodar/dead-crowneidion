# AGENTS.md - Dead Crownedion Development Guide

## Project Overview
This is a 2D side-scrolling platformer game called "Dead Crownedion: The King of Warriors" built with Phaser 3. It's a simple prototype featuring jumping, platforms, monsters, knives, and portals.

- **Framework**: Phaser 3.90.0
- **Build Tool**: Vite 5.4.0
- **Physics**: Arcade physics with gravity y=1400
- **Resolution**: 960x540, pixel art style
- **Scenes**: MainScene, Level2Scene, Level3Scene

## Project Structure
```
src/
├── main.js              # Game entry point, Phaser config
├── scenes/              # Phaser scene classes
│   ├── MainScene.js     # Main level with player, monsters, platforms
│   ├── Level2Scene.js   # Second level
│   └── Level3Scene.js   # Third level
└── game/
    └── monsterLogic.js  # Monster AI, combat, spawning logic
public/
└── sprites/             # Sprite assets organized by type
    ├── bakgrunder/      # Background images
    ├── deadcrowneidion/ # Player character sprites
    ├── knife/           # Knife weapon sprites
    ├── monster/         # Monster sprites
    ├── plattform/       # Platform sprites
    └── portaler/        # Portal sprites
```

## Coding Conventions
- **Modules**: ES6 imports/exports
- **Classes**: Phaser.Scene subclasses for levels
- **Constants**: Uppercase objects for config (WORLD, PLAYER)
- **Types**: JSDoc annotations for Phaser objects
- **Physics**: Arcade physics with custom gravity
- **Assets**: Sprites organized in subfolders by category
- **Scenes**: Separate files for each level, imported in main.js

## Finding Files and Folders
- **Scenes**: Look in `src/scenes/` for level-specific logic
- **Game Logic**: `src/game/monsterLogic.js` for AI and combat
- **Assets**: `public/sprites/` with subfolders for different sprite types
- **Config**: `src/main.js` for Phaser setup and scene registration
- **Build**: `package.json` for scripts, `vite.config.js` for build config

## Development Workflow
1. Run `npm run dev` to start Vite dev server
2. Edit scene files in `src/scenes/` for level changes
3. Modify `monsterLogic.js` for enemy behavior
4. Add sprites to appropriate `public/sprites/` subfolders
5. Update `main.js` if adding new scenes

## Common Patterns
- Player movement: Acceleration-based with jump cutting
- Monster AI: Chase player, combat on collision
- Portals: Level transitions via rectangle overlaps
- Pickups: Knife collection for combat ability
- Physics: Ground collision at y=820, air jumps available

Use this guide to quickly locate code, understand structure, and maintain consistency in future development.