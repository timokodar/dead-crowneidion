import Phaser from "phaser";

/** Tidigare 95; sänkt 6 % i alla levels. */
export const MONSTER = {
  chaseSpeed: 89.3,
  knifeReachX: 78,
  knifeReachY: 52,
};

export const KNIFE = {
  slashCooldownMs: 420,
};

/**
 * @param {Phaser.Scene} scene
 */
export function ensureMonsterTexture(scene) {
  if (scene.textures.exists("monster_rect")) return;
  const g = scene.add.graphics();
  g.fillStyle(0x7b2cbf, 1);
  g.fillRoundedRect(0, 0, 38, 48, 6);
  g.fillStyle(0xff4d6d, 1);
  g.fillCircle(12, 18, 5);
  g.fillCircle(26, 18, 5);
  g.fillStyle(0x1b0f2e, 1);
  g.fillCircle(12, 18, 2);
  g.fillCircle(26, 18, 2);
  g.lineStyle(2, 0x3d1f5c, 1);
  g.strokeRoundedRect(0, 0, 38, 48, 6);
  g.generateTexture("monster_rect", 38, 48);
  g.destroy();
}

/**
 * @param {Phaser.Scene} scene
 * @param {number} groundY
 * @param {number[]} spawnXs
 */
export function spawnMonsters(scene, groundY, spawnXs) {
  ensureMonsterTexture(scene);
  const group = scene.physics.add.group();
  const spawnY = groundY - 26;
  for (const x of spawnXs) {
    const m = scene.physics.add.sprite(x, spawnY, "monster_rect");
    m.setCollideWorldBounds(true);
    m.setBounce(0);
    m.setDragX(600);
    m.setMaxVelocity(200, 700);
    m.setDepth(2);
    m.setData("dead", false);
    const mb = /** @type {Phaser.Physics.Arcade.Body} */ (m.body);
    mb.setSize(32, 44, true);
    group.add(m);
  }
  return group;
}

/**
 * @param {Phaser.Physics.Arcade.Group} monsters
 * @param {Phaser.Physics.Arcade.Sprite} player
 * @param {number} [chaseSpeed]
 */
export function updateMonsterChase(monsters, player, chaseSpeed = MONSTER.chaseSpeed) {
  monsters.getChildren().forEach((obj) => {
    const m = /** @type {Phaser.Physics.Arcade.Sprite} */ (obj);
    if (!m.active || m.getData("dead")) return;
    const toward = Math.sign(player.x - m.x);
    m.setVelocityX(toward * chaseSpeed);
    m.setFlipX(toward < 0);
  });
}

/**
 * @param {{ playerIFrameUntil: number }} state
 * @param {Phaser.Physics.Arcade.Sprite} player
 * @param {Phaser.Physics.Arcade.Sprite} monster
 */
export function playerHitByMonster(scene, state, player, monster) {
  if (!monster.active || monster.getData("dead")) return;
  if (scene.time.now < state.playerIFrameUntil) return;

  const away = Phaser.Math.Clamp(player.x - monster.x, -1, 1) || Phaser.Math.RND.pick([-1, 1]);
  player.setVelocityX(away * 340);
  player.setVelocityY(-200);
  state.playerIFrameUntil = scene.time.now + 900;
  scene.cameras.main.shake(120, 0.012);
  scene.cameras.main.flash(120, 255, 80, 80, false);
}

/**
 * @param {Phaser.Physics.Arcade.Sprite} player
 * @param {Phaser.Physics.Arcade.Sprite} monster
 */
export function monsterInKnifeArc(player, monster) {
  const dx = monster.x - player.x;
  const dy = Math.abs(monster.y - player.y);
  if (dy > MONSTER.knifeReachY) return false;
  if (Math.abs(dx) > MONSTER.knifeReachX) return false;
  const facingLeft = player.flipX;
  if (facingLeft) return dx <= -8;
  return dx >= 8;
}

/**
 * @param {Phaser.Physics.Arcade.Sprite} monster
 */
export function killMonster(monster) {
  monster.setData("dead", true);
  monster.setVelocity(0, 0);
  monster.setAcceleration(0, 0);
  monster.setAngularVelocity(0);
  monster.setTint(0x555566);
  monster.setRotation(Math.PI / 2);
  const b = /** @type {Phaser.Physics.Arcade.Body} */ (monster.body);
  b.setAllowGravity(false);
  b.setImmovable(true);
  b.setVelocity(0, 0);
  monster.setY(monster.y + 6);
}

/**
 * @param {Phaser.Scene} scene
 * @param {Phaser.Physics.Arcade.Sprite} player
 * @param {Phaser.Types.Input.Keyboard.CursorKeys} cursors
 * @param {boolean} hasKnife
 * @param {Phaser.Physics.Arcade.Group} monsters
 * @param {number} knifeSlashReadyAt
 * @returns {number}
 */
export function tryKnifeSlash(scene, player, cursors, hasKnife, monsters, knifeSlashReadyAt) {
  if (!hasKnife) return knifeSlashReadyAt;
  if (!cursors.down || !Phaser.Input.Keyboard.JustDown(cursors.down)) return knifeSlashReadyAt;
  if (scene.time.now < knifeSlashReadyAt) return knifeSlashReadyAt;

  scene.cameras.main.flash(40, 255, 255, 255, true);
  
  // Show knife striking out
  const knifeOffset = 40;
  const knifeX = player.x + (player.flipX ? -knifeOffset : knifeOffset);
  const knifeSlash = scene.add.sprite(knifeX, player.y - 10, "knife");
  knifeSlash.setDepth(5);
  knifeSlash.setScale(1.2);
  if (player.flipX) knifeSlash.setFlipX(true);
  
  // Remove slash effect after 100ms
  scene.time.delayedCall(100, () => {
    knifeSlash.destroy();
  });
  
  monsters.getChildren().forEach((obj) => {
    const m = /** @type {Phaser.Physics.Arcade.Sprite} */ (obj);
    if (!m.active || m.getData("dead")) return;
    if (monsterInKnifeArc(player, m)) killMonster(m);
  });
  return scene.time.now + KNIFE.slashCooldownMs;
}

/**
 * @param {Phaser.Scene} scene
 * @param {Phaser.Physics.Arcade.Sprite} player
 * @param {Phaser.Physics.Arcade.StaticGroup} platforms
 * @param {Phaser.Physics.Arcade.Group} monsters
 * @param {{ playerIFrameUntil: number }} combatState
 */
export function bindMonsterCombat(scene, player, platforms, monsters, combatState) {
  scene.physics.add.collider(monsters, platforms);
  scene.physics.add.collider(
    player,
    monsters,
    undefined,
    (_p, m) => {
      const mon = /** @type {Phaser.Physics.Arcade.Sprite} */ (m);
      return mon.active && !mon.getData("dead");
    },
  );
  scene.physics.add.overlap(
    player,
    monsters,
    (_p, m) =>
      playerHitByMonster(scene, combatState, player, /** @type {Phaser.Physics.Arcade.Sprite} */ (m)),
    (_p, m) => {
      const mon = /** @type {Phaser.Physics.Arcade.Sprite} */ (m);
      return mon.active && !mon.getData("dead");
    },
  );
}
