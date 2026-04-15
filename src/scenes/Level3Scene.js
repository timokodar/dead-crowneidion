import Phaser from "phaser";
import {
  bindMonsterCombat,
  spawnMonsters,
  tryKnifeSlash,
  updateMonsterChase,
} from "../game/monsterLogic.js";

const WORLD = {
  width: 6800,
  height: 1100,
  groundY: 1010,
};

const PLAYER = {
  moveAccelX: 2450,
  jumpVelocityY: -665,
  airJumpVelocityY: -420,
  jumpCutMultiplier: 0.45,
  jumpCutVelocityThreshold: -120,
};

export class Level3Scene extends Phaser.Scene {
  /** @type {Phaser.Types.Input.Keyboard.CursorKeys} */
  cursors;

  /** @type {Phaser.Physics.Arcade.Sprite} */
  player;

  /** @type {Phaser.Physics.Arcade.StaticGroup} */
  platforms;

  /** @type {Phaser.Physics.Arcade.Body} */
  playerBody;

  /** @type {Phaser.GameObjects.Sprite} */
  exitPortal;

  /** @type {Phaser.GameObjects.Sprite} */
  startPortal;

  /** @type {{ x: number; y: number; w: number }} */
  lastPlatform;

  /** @type {Phaser.Physics.Arcade.Group} */
  monsters;

  hasKnife = false;
  knifeSlashReadyAt = 0;

  /** @type {{ playerIFrameUntil: number }} */
  combatState = { playerIFrameUntil: 0 };

  airJumpAvailable = true;
  exited = false;
  teleporting = false;

  constructor() {
    super({ key: "Level3" });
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
    this.cameras.main.setBackgroundColor("#050913");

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

    // Längre bana: plattformar nära varandra i X, svårighet genom att banan sakta går uppåt (lägre y).
    let x = 280;
    let y = 890;
    const gapX = 88;
    const stepUp = 26;
    const count = 30;

    /** @type {{ x: number; y: number; w: number }} */
    let last = { x, y, w: 0 };

    for (let i = 0; i < count; i++) {
      const w = 168 + (i % 4) * 8;
      if (x + w > WORLD.width - 120) break;

      this.addPlatform(x, y, w, 22);
      last = { x, y, w };

      x += w + gapX;
      y -= stepUp;
      if (y < 320) y = 320;
    }

    this.lastPlatform = last;
  }

  createStartPortal() {
    const startPortal = this.registry.get('nextPortal') || 'portal-3';
    this.startPortal = this.add.sprite(80, WORLD.groundY - 40, startPortal);
    this.startPortal.setDisplaySize(64, 84);
    this.physics.add.existing(this.startPortal, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.startPortal.body);
    body.setSize(64, 84);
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

  createMonsters() {
    this.monsters = spawnMonsters(this, WORLD.groundY, [620, 1600, 3000, 4600, 6200]);
  }

  createExitPortal() {
    const { x, y, w } = this.lastPlatform;
    if (!w) return;

    const endX = x + w;
    const endPortal = 'portal-1';
    this.exitPortal = this.add.sprite(endX - 38, y - 42, endPortal);
    this.exitPortal.setDisplaySize(64, 84);
    this.exitPortal.setDepth(5);

    this.physics.add.existing(this.exitPortal, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.exitPortal.body);
    body.setSize(64, 84);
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
    const rect = this.add.rectangle(x, y, w, h, 0x1a254e).setOrigin(0);
    rect.setStrokeStyle(2, 0x2f3e78, 1);

    this.physics.add.existing(rect, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (rect.body);
    body.setSize(w, h);
    body.updateFromGameObject();
    this.platforms.add(rect);

    return rect;
  }

  createPlayer() {
    const spawnX = this.startPortal.x + 70;
    const spawnY = this.startPortal.y - 10;

    this.player = this.physics.add.sprite(spawnX, spawnY, "player-right");
    this.player.setDisplaySize(this.player.frame.width, this.player.frame.height);
    this.player.setCollideWorldBounds(true);
    this.player.setBounce(0);
    this.player.setDragX(1550);
    this.player.setMaxVelocity(450, 980);

    this.playerBody = /** @type {Phaser.Physics.Arcade.Body} */ (this.player.body);
    this.playerBody.setSize(this.player.frame.width, this.player.frame.height, true);
    this.playerBody.setOffset(0, 0);

    this.cursors = this.input.keyboard.createCursorKeys();
  }

  setupCollisions() {
    this.physics.add.collider(this.player, this.platforms);
    bindMonsterCombat(this, this.player, this.platforms, this.monsters, this.combatState);
    if (this.exitPortal) {
      this.physics.add.overlap(this.player, this.exitPortal, () => this.reachGoal(), undefined, this);
    }
  }

  reachGoal() {
    if (this.teleporting) return;
    this.teleporting = true;

    this.cameras.main.flash(250, 255, 255, 255);
    this.cameras.main.shake(180, 0.005);

    const msg = this.add
      .text(480, 250, "Portalen aktiveras...", {
        fontSize: "22px",
        color: "#a8f2ff",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100);

    this.player.setVelocity(0, 0);

    this.time.delayedCall(260, () => {
      const destinationX = this.startPortal.x + 70;
      const destinationY = this.startPortal.y - 10;
      this.player.setPosition(destinationX, destinationY);
      this.player.setFlipX(false);
      this.player.setTexture("player-right");

      msg.setText("Du teleporteras av den gröna portalen!");
      this.time.delayedCall(1200, () => {
        msg.destroy();
        this.teleporting = false;
      });
    });
  }

  setupCamera() {
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(200, 110);
  }

  addHud() {
    const text = this.add
      .text(16, 16, "LEVEL 3 – lång uppåtgående bana | Ner: kniv (om du har från L1)", {
        fontSize: "14px",
        color: "#e9efff",
      })
      .setScrollFactor(0)
      .setShadow(0, 2, "#000000", 4, true, true);
    text.setPadding(6, 4);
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
