import Phaser from "phaser";
import {
  bindMonsterCombat,
  spawnMonsters,
  tryKnifeSlash,
  updateMonsterChase,
} from "../game/monsterLogic.js";

const WORLD = {
  width: 3600,
  height: 1000,
  groundY: 920,
};

const PLAYER = {
  moveAccelX: 2350,
  jumpVelocityY: -655,
  airJumpVelocityY: -420,
  jumpCutMultiplier: 0.45,
  jumpCutVelocityThreshold: -120,
};

export class Level2Scene extends Phaser.Scene {
  /** @type {Phaser.Types.Input.Keyboard.CursorKeys} */
  cursors;

  /** @type {Phaser.Physics.Arcade.Sprite} */
  player;

  /** @type {Phaser.Physics.Arcade.StaticGroup} */
  platforms;

  /** @type {Phaser.Physics.Arcade.Body} */
  playerBody;

  /** @type {Phaser.GameObjects.Text} */
  banner;

  /** @type {Phaser.GameObjects.Sprite} */
  startPortal;

  /** @type {Phaser.Physics.Arcade.Group} */
  monsters;

  hasKnife = false;
  knifeSlashReadyAt = 0;

  /** @type {{ playerIFrameUntil: number }} */
  combatState = { playerIFrameUntil: 0 };

  airJumpAvailable = true;
  exited = false;

  constructor() {
    super({ key: "Level2" });
  }

  preload() {
    this.load.image('portal-1', 'sprites/portaler/portal-1.png');
    this.load.image('portal-2', 'sprites/portaler/portal-2.png');
    this.load.image('portal-3', 'sprites/portaler/portal-3.png');
    this.load.image('player-right', 'sprites/deadcrowneidion/deadcrowneidion-right.png');
    this.load.image('player-left', 'sprites/deadcrowneidion/deadcrowneidion-left.png');
    this.load.image('bakgrund-1', 'sprites/bakgrunder/bakgrund-1.png');
  }

  create() {
    this.cameras.main.setBackgroundColor("#070b16");

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);

    this.addBackdrop();
    this.createPlatforms();
    this.createStartPortal();
    this.createExitPortal();
    this.createPlayer();
    this.hasKnife = this.registry.get("hasKnife") === true;
    this.createMonsters();
    this.setupCollisions();
    this.setupCamera();
    this.addHud();
  }

  addBackdrop() {
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, 'bakgrund-1').setOrigin(0).setScrollFactor(0);
  }

  createPlatforms() {
    this.platforms = this.physics.add.staticGroup();

    // Ground
    this.addPlatform(0, WORLD.groundY, WORLD.width, 90);

    // Längre och svårare: fler hopp + större gaps + högre variation.
    this.addPlatform(320, 760, 180, 24);
    this.addPlatform(620, 690, 160, 24);
    this.addPlatform(940, 610, 150, 24);

    this.addPlatform(1260, 720, 160, 24);
    this.addPlatform(1540, 640, 140, 24);
    this.addPlatform(1840, 560, 140, 24);

    // "Stair" uppåt
    this.addPlatform(2140, 700, 160, 24);
    this.addPlatform(2400, 620, 160, 24);
    this.addPlatform(2680, 540, 160, 24);

    // Lång sektion med tightare landningar
    this.addPlatform(2980, 660, 120, 24);
    this.addPlatform(3200, 600, 120, 24);
    this.addPlatform(3420, 540, 140, 24);
  }

  createStartPortal() {
    const startPortal = this.registry.get('nextPortal') || 'portal-2';
    this.startPortal = this.add.sprite(80, WORLD.groundY - 40, startPortal);
    this.startPortal.setDisplaySize(60, 80);
    this.physics.add.existing(this.startPortal, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.startPortal.body);
    body.setSize(60, 80);
    body.updateFromGameObject();

    this.tweens.add({
      targets: this.startPortal,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  createExitPortal() {
    // Sista plattformen i Level 2: x=3420, y=540, w=140 (origin 0)
    const lastPlatformEndX = 3420 + 140;
    const endPortal = 'portal-3';
    this.exitPortal = this.add.sprite(lastPlatformEndX - 38, 540 - 40, endPortal);
    this.exitPortal.setDisplaySize(60, 80);

    this.physics.add.existing(this.exitPortal, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.exitPortal.body);
    body.setSize(60, 80);
    body.updateFromGameObject();

    this.tweens.add({
      targets: this.exitPortal,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  addPlatform(x, y, w, h) {
    const rect = this.add.rectangle(x, y, w, h, 0x1f2a55).setOrigin(0);
    rect.setStrokeStyle(2, 0x34427c, 1);

    this.physics.add.existing(rect, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (rect.body);
    body.setSize(w, h);
    body.updateFromGameObject();
    this.platforms.add(rect);

    return rect;
  }

  createMonsters() {
    this.monsters = spawnMonsters(this, WORLD.groundY, [680, 1120, 1480, 1880, 2320, 2780, 3280]);
  }

  createPlayer() {
    const spawnX = this.startPortal.x + 70;
    const spawnY = this.startPortal.y - 10;

    this.player = this.physics.add.sprite(spawnX, spawnY, "player-right");
    this.player.setDisplaySize(this.player.frame.width, this.player.frame.height);
    this.player.setCollideWorldBounds(true);
    this.player.setBounce(0);
    this.player.setDragX(1500);
    this.player.setMaxVelocity(440, 950);

    this.playerBody = /** @type {Phaser.Physics.Arcade.Body} */ (this.player.body);
    this.playerBody.setSize(this.player.frame.width, this.player.frame.height, true);
    this.playerBody.setOffset(0, 0);

    this.cursors = this.input.keyboard.createCursorKeys();
  }

  setupCollisions() {
    this.physics.add.collider(this.player, this.platforms);
    bindMonsterCombat(this, this.player, this.platforms, this.monsters, this.combatState);
    this.physics.add.overlap(this.player, this.exitPortal, () => this.enterLevel3(), undefined, this);
  }

  enterLevel3() {
    if (this.exited) return;
    this.exited = true;
    this.registry.set('nextPortal', 'portal-3');
    this.cameras.main.flash(200, 255, 255, 255);
    this.time.delayedCall(140, () => {
      this.scene.start("Level3");
    });
  }

  setupCamera() {
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(180, 100);
  }

  addHud() {
    this.banner = this.add
      .text(16, 16, "LEVEL 2 – längre & svårare bana | Ner: kniv (om du har från L1)", {
        fontSize: "14px",
        color: "#e9efff",
      })
      .setScrollFactor(0)
      .setShadow(0, 2, "#000000", 4, true, true);
    this.banner.setPadding(6, 4);
  }

  update() {
    if (!this.player || !this.playerBody) return;

    const onFloor = this.playerBody.blocked.down || this.playerBody.touching.down;
    if (onFloor) this.airJumpAvailable = true;
    const left = this.cursors.left?.isDown;
    const right = this.cursors.right?.isDown;
    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.space);
    const jumpReleased =
      Phaser.Input.Keyboard.JustUp(this.cursors.up) ||
      Phaser.Input.Keyboard.JustUp(this.cursors.space);

    if (left) {
      this.player.setAccelerationX(-PLAYER.moveAccelX);
      this.player.setFlipX(true);
      this.player.setTexture('player-left');
    } else if (right) {
      this.player.setAccelerationX(PLAYER.moveAccelX);
      this.player.setFlipX(false);
      this.player.setTexture('player-right');
    } else {
      this.player.setAccelerationX(0);
    }

    if (jumpPressed && onFloor) {
      this.player.setVelocityY(PLAYER.jumpVelocityY);
    } else if (jumpPressed && this.airJumpAvailable) {
      this.airJumpAvailable = false;
      this.player.setVelocityY(PLAYER.airJumpVelocityY);
    }

    // Variabel hopphöjd: släpp knappen tidigt för lägre hopp.
    if (jumpReleased && this.playerBody.velocity.y < PLAYER.jumpCutVelocityThreshold) {
      this.playerBody.setVelocityY(this.playerBody.velocity.y * PLAYER.jumpCutMultiplier);
    }

    updateMonsterChase(this.monsters, this.player);
    this.knifeSlashReadyAt = tryKnifeSlash(
      this,
      this.player,
      this.cursors,
      this.hasKnife,
      this.monsters,
      this.knifeSlashReadyAt,
    );
  }
}

