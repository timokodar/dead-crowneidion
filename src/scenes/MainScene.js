import Phaser from "phaser";
import {
  bindMonsterCombat,
  spawnMonsters,
  tryKnifeSlash,
  updateMonsterChase,
} from "../game/monsterLogic.js";

const WORLD = {
  width: 2200,
  height: 900,
  groundY: 820,
};

const PLAYER = {
  moveAccelX: 2200,
  jumpVelocityY: -645,
  airJumpVelocityY: -420,
  jumpCutMultiplier: 0.45,
  jumpCutVelocityThreshold: -120,
};

export class MainScene extends Phaser.Scene {
  constructor() {
    super({ key: "MainScene" });
  }
  /** @type {Phaser.Types.Input.Keyboard.CursorKeys} */
  cursors;

  /** @type {Phaser.Physics.Arcade.Sprite} */
  player;

  /** @type {Phaser.Physics.Arcade.StaticGroup} */
  platforms;

  /** @type {Phaser.GameObjects.Sprite} */
  portal;

  /** @type {Phaser.GameObjects.Sprite} */
  exitPortal;

  /** @type {Phaser.Physics.Arcade.Body} */
  playerBody;

  exited = false;
  airJumpAvailable = true;

  /** @type {Phaser.Physics.Arcade.Sprite | null} */
  knifePickup = null;

  /** @type {Phaser.GameObjects.Sprite | null} */
  knifeGlow = null;

  /** @type {Phaser.Input.Keyboard.Key} */
  keyM;

  hasKnife = false;

  /** @type {Phaser.GameObjects.Text} */
  knifeHudText;

  /** @type {Phaser.GameObjects.Text | null} */
  knifePromptText = null;

  /** @type {Phaser.Physics.Arcade.Group} */
  monsters;

  knifeSlashReadyAt = 0;

  /** @type {{ playerIFrameUntil: number }} */
  combatState = { playerIFrameUntil: 0 };

  preload() {
    this.load.image('portal-1', 'sprites/portaler/portal-1.png');
    this.load.image('portal-2', 'sprites/portaler/portal-2.png');
    this.load.image('portal-3', 'sprites/portaler/portal-3.png');
    this.load.image('player-right', 'sprites/deadcrowneidion/deadcrowneidion-right.png');
    this.load.image('player-left', 'sprites/deadcrowneidion/deadcrowneidion-left.png');
    this.load.image('bakgrund-1', 'sprites/bakgrunder/bakgrund-1.png');
    this.load.image('knife', 'sprites/knife/knife.png');
  }

  create() {
    this.cameras.main.setBackgroundColor("#0b1020");

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);

    this.addWorldBackdrop();
    this.createPlatforms();
    this.createPortal();
    this.createPlayer();
    this.createKnifePickup();
    this.createMonsters();
    this.setupCollisions();
    this.setupCamera();
    this.addHudText();
  }

  addWorldBackdrop() {
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, 'bakgrund-1').setOrigin(0).setScrollFactor(0);
  }

  createPlatforms() {
    this.platforms = this.physics.add.staticGroup();

    // Ground
    this.addPlatform(0, WORLD.groundY, WORLD.width, 80);

    // Floating platforms (Mario-ish)
    this.addPlatform(360, 680, 220, 24);
    this.addPlatform(650, 600, 220, 24);
    this.addPlatform(980, 520, 260, 24);
    this.addPlatform(1280, 630, 220, 24);
    this.addPlatform(1600, 560, 260, 24);
    this.addPlatform(1900, 470, 220, 24);
  }

  addPlatform(x, y, w, h) {
    const rect = this.add.rectangle(x, y, w, h, 0x2a335e).setOrigin(0);
    rect.setStrokeStyle(2, 0x3d4a86, 1);

    // Arcade Physics behöver en riktig body på Rectangle-objekt.
    this.physics.add.existing(rect, true);
    const body = /** @type {Phaser.Physics.Arcade.StaticBody} */ (rect.body);
    body.setSize(w, h);
    body.updateFromGameObject();
    this.platforms.add(rect);
    return rect;
  }

  createPortal() {
    // Portal längst ned till vänster.
    const startPortal = 'portal-1';
    this.portal = this.add.sprite(80, WORLD.groundY - 40, startPortal);
    this.portal.setDisplaySize(60, 80);
    this.physics.add.existing(this.portal, true);
    const startBody = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.portal.body);
    startBody.setSize(60, 80);
    startBody.updateFromGameObject();

    // Enkel "glow"-effekt som animeras via alpha.
    this.tweens.add({
      targets: this.portal,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    // Portal i slutet av sista plattformen.
    // Sista plattformen: x=1900, y=470, w=220 (origin 0)
    const lastPlatformEndX = 1900 + 220;
    const endPortal = 'portal-2';
    this.exitPortal = this.add.sprite(lastPlatformEndX - 40, 470 - 40, endPortal);
    this.exitPortal.setDisplaySize(60, 80);
    this.physics.add.existing(this.exitPortal, true);
    const exitBody = /** @type {Phaser.Physics.Arcade.StaticBody} */ (this.exitPortal.body);
    exitBody.setSize(60, 80);
    exitBody.updateFromGameObject();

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

  createPlayer() {
    const spawnX = this.portal.x + 70;
    const spawnY = this.portal.y - 10;

    this.player = this.physics.add.sprite(spawnX, spawnY, "player-right");
    this.player.setDisplaySize(this.player.frame.width, this.player.frame.height);
    this.player.setCollideWorldBounds(true);
    this.player.setBounce(0);
    this.player.setDragX(1400);
    this.player.setMaxVelocity(420, 900);

    // Lite bättre känsla i kontrollerna.
    this.playerBody = /** @type {Phaser.Physics.Arcade.Body} */ (this.player.body);
    this.playerBody.setSize(this.player.frame.width, this.player.frame.height, true);
    this.playerBody.setOffset(0, 0);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
  }

  createKnifePickup() {
    const kx = 248;
    const ky = WORLD.groundY - 22;

    // Create glow effect
    const glowGraphics = this.add.graphics();
    glowGraphics.fillStyle(0x87ceeb, 0.3); // Light blue with low opacity
    glowGraphics.fillCircle(kx, ky, 25); // Circle larger than knife
    glowGraphics.setDepth(2); // Behind knife
    this.knifeGlow = glowGraphics;

    this.knifePickup = this.physics.add.staticSprite(kx, ky, "knife");
    this.knifePickup.setDepth(3);

    const kb = this.knifePickup.body;
    if (kb) {
      kb.setSize(36, 40);
    }

    this.knifePromptText = this.add
      .text(kx, ky - 52, "[M] Plocka upp kniven", {
        fontSize: "12px",
        color: "#c8d8ff",
      })
      .setOrigin(0.5)
      .setDepth(4);
  }

  createMonsters() {
    this.monsters = spawnMonsters(this, WORLD.groundY, [720, 1020, 1350, 1720]);
  }

  setupCollisions() {
    this.physics.add.collider(this.player, this.platforms);
    bindMonsterCombat(this, this.player, this.platforms, this.monsters, this.combatState);
    this.physics.add.overlap(this.player, this.exitPortal, () => this.enterLevel2(), undefined, this);
  }

  enterLevel2() {
    if (this.exited) return;
    this.exited = true;
    this.registry.set('nextPortal', 'portal-2');
    this.cameras.main.flash(200, 255, 255, 255);
    this.time.delayedCall(140, () => {
      this.scene.start("Level2");
    });
  }

  setupCamera() {
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(160, 90);
  }

  addHudText() {
    const help = this.add
      .text(16, 16, "Pilar: gå/hoppa | Ner: kniv (har du den) | M: plocka kniv", {
        fontSize: "16px",
        color: "#e9efff",
      })
      .setScrollFactor(0)
      .setShadow(0, 2, "#000000", 4, true, true);

    const title = this.add
      .text(16, 38, "Dead Crownedion: The King of Warriors (prototype)", {
        fontSize: "12px",
        color: "#9fb0ff",
      })
      .setScrollFactor(0);

    this.knifeHudText = this.add
      .text(16, 58, "Kniv: nej (stå nära + M)", {
        fontSize: "12px",
        color: "#8ae4d9",
      })
      .setScrollFactor(0);

    // Lite luft för att inte krocka med canvas-kanten.
    help.setPadding(6, 4);
    title.setPadding(6, 2);
    this.knifeHudText.setPadding(6, 2);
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
      // Litet hopp i luften för att kunna justera landningar.
      this.airJumpAvailable = false;
      this.player.setVelocityY(PLAYER.airJumpVelocityY);
    }

    // Variabel hopphöjd: släpp knappen tidigt för lägre hopp.
    if (jumpReleased && this.playerBody.velocity.y < PLAYER.jumpCutVelocityThreshold) {
      this.playerBody.setVelocityY(this.playerBody.velocity.y * PLAYER.jumpCutMultiplier);
    }

    this.tryPickupKnife();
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

  tryPickupKnife() {
    if (this.hasKnife || !this.knifePickup || !this.knifePickup.active) return;

    const d = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.knifePickup.x,
      this.knifePickup.y,
    );
    const inRange = d < 72;

    if (this.knifePromptText) {
      this.knifePromptText.setVisible(inRange);
    }

    if (inRange && Phaser.Input.Keyboard.JustDown(this.keyM)) {
      this.hasKnife = true;
      this.registry.set("hasKnife", true);
      this.knifePickup.destroy();
      this.knifePickup = null;
      if (this.knifeGlow) {
        this.knifeGlow.destroy();
        this.knifeGlow = null;
      }
      if (this.knifePromptText) {
        this.knifePromptText.destroy();
        this.knifePromptText = null;
      }
      if (this.knifeHudText) {
        this.knifeHudText.setText("Kniv: ja");
        this.knifeHudText.setColor("#7cffa8");
      }
      this.cameras.main.flash(80, 160, 255, 200);
    }
  }
}

