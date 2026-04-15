import Phaser from "phaser";

export class LoadingScene extends Phaser.Scene {
  constructor() {
    super({ key: "Loading" });
  }

  preload() {
    // Load the loading image from public/info-images
    this.load.image('loading', 'info-images/waiting.png');
  }

  create() {
    // Display the loading image centered
    const loadingImage = this.add.image(this.cameras.main.centerX, this.cameras.main.centerY, 'loading');
    loadingImage.setOrigin(0.5);

    // Start game on any key press
    this.input.keyboard.on('keydown', () => {
      this.scene.start("MainScene");
    });

    // Also allow clicking to start
    this.input.on('pointerdown', () => {
      this.scene.start("MainScene");
    });
  }
}