import Phaser from "phaser";
import { LoadingScene } from "./scenes/LoadingScene.js";
import { MainScene } from "./scenes/MainScene.js";
import { Level2Scene } from "./scenes/Level2Scene.js";
import { Level3Scene } from "./scenes/Level3Scene.js";
import { Level4Scene } from "./scenes/Level4Scene.js";
import { Level5Scene } from "./scenes/Level5Scene.js";
import { Level6Scene } from "./scenes/Level6Scene.js";
import { Level7Scene } from "./scenes/Level7Scene.js";
import { Level8Scene } from "./scenes/Level8Scene.js";
import { Level9Scene } from "./scenes/Level9Scene.js";
import { Level10Scene } from "./scenes/Level10Scene.js";

// Dynamically load all available scenes with fallback error handling
const loadScene = (module, defaultFallback = null) => {
  if (module && typeof module === "object") {
    // Get the first exported class from the module
    const sceneClass = Object.values(module).find(
      (exp) => typeof exp === "function" && exp.prototype instanceof Phaser.Scene
    );
    return sceneClass || defaultFallback;
  }
  return defaultFallback;
};

const scenes = [
  loadScene({ LoadingScene }, LoadingScene),
  loadScene({ MainScene }, MainScene),
  loadScene({ Level2Scene }, Level2Scene),
  loadScene({ Level3Scene }, Level3Scene),
  loadScene({ Level4Scene }, Level4Scene),
  loadScene({ Level5Scene }, Level5Scene),
  loadScene({ Level6Scene }, Level6Scene),
  loadScene({ Level7Scene }, Level7Scene),
  loadScene({ Level8Scene }, Level8Scene),
  loadScene({ Level9Scene }, Level9Scene),
  loadScene({ Level10Scene }, Level10Scene),
].filter((scene) => scene !== null && scene !== undefined);

const config = {
  type: Phaser.AUTO,
  parent: "app",
  width: 960,
  height: 540,
  backgroundColor: "#10182b",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 1400 },
      debug: false,
    },
  },
  scene: scenes,
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};

new Phaser.Game(config);

