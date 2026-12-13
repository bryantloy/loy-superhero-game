// ============================================================
// B-SQUAD BRAWLERS — PHASER 3 2.5D BELT-SCROLLER ENGINE
// ============================================================

const WORLD_WIDTH = 2000;
const LANE_MIN_Y = 275;
const LANE_MAX_Y = 495;

class BrawlerScene extends Phaser.Scene {
  constructor() {
    super("BrawlerScene");
  }

  init(data) {
    this.levelIndex = data.levelIndex || 0;
    this.localConfig = data.localPlayer || {
      playerId: "local",
      fighterId: "bennett",
      powers: { slot1: "claws", slot2: "optic", slot3: null, slot4Ultimate: null }
    };
  }

  preload() {
    // Attempt to load optional custom family big-head PNGs if dropped into assets/heads/
    window.GAME_CONFIG.FIGHTERS.forEach((f) => {
      if (f.headImg) {
        this.load.image("head_" + f.id, f.headImg);
      }
    });
    // Ignore missing optional PNGs cleanly (procedural comic heads used as fallback)
    this.load.on("loaderror", () => {});
  }

  create() {
    this.levelCfg = window.GAME_CONFIG.LEVELS[this.levelIndex];
    this.waveIndex = 0;
    this.waveActive = false;
    this.waveLockedX = null;
    this.levelCleared = false;
    this.enemies = [];
    this.projectiles = [];
    this.activeBoss = null;

    this.drawStageBackground();

    // Camera bounds
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 540);

    // Spawn local player
    this.player = this.spawnFighter(180, 385, this.localConfig.fighterId, this.localConfig.powers);
    this.cameras.main.startFollow(this.player.container, true, 0.12, 0.12);

    // Keyboard controls for laptop testing
    this.keys = this.input.keyboard.addKeys({
      up: "W", down: "S", left: "A", right: "D",
      aUp: "UP", aDown: "DOWN", aLeft: "LEFT", aRight: "RIGHT",
      jump: "SPACE", p1: "J", p2: "K", p3: "L", ult: "U"
    });

    this.hudTimer = 0;
    this.syncTimer = 0;
  }

  drawStageBackground() {
    const g = this.add.graphics();
    // Sky / backdrop
    g.fillStyle(this.levelCfg.skyColor, 1);
    g.fillRect(0, 0, WORLD_WIDTH, LANE_MIN_Y - 15);

    // Stylized comic skyline / citadel silhouettes
    g.fillStyle(0x0b1020, 0.65);
    for (let x = 0; x < WORLD_WIDTH; x += 140) {
      const h = 80 + ((x * 37) % 120);
      g.fillRect(x + 8, LANE_MIN_Y - 15 - h, 110, h);
      // Glowing windows
      g.fillStyle(this.levelCfg.accentColor, 0.35);
      for (let wy = LANE_MIN_Y - h; wy < LANE_MIN_Y - 35; wy += 24) {
        g.fillRect(x + 24, wy, 14, 12);
        g.fillRect(x + 56, wy, 14, 12);
        g.fillRect(x + 88, wy, 14, 12);
      }
      g.fillStyle(0x0b1020, 0.65);
    }

    // Curb / wall trim
    g.fillStyle(this.levelCfg.accentColor, 1);
    g.fillRect(0, LANE_MIN_Y - 18, WORLD_WIDTH, 8);

    // Walkable 2.5D Street / Floor
    g.fillStyle(this.levelCfg.streetColor, 1);
    g.fillRect(0, LANE_MIN_Y - 10, WORLD_WIDTH, 540 - (LANE_MIN_Y - 10));

    // Lane dashes
    g.fillStyle(0xffffff, 0.16);
    for (let x = 30; x < WORLD_WIDTH; x += 110) {
      g.fillRect(x, (LANE_MIN_Y + LANE_MAX_Y) / 2, 56, 6);
    }
    g.setDepth(-100);
  }

  spawnFighter(x, y, fighterId, powers) {
    const cfg = window.GAME_CONFIG.FIGHTERS.find((f) => f.id === fighterId) || window.GAME_CONFIG.FIGHTERS[0];
    const container = this.add.container(x, y);

    // Ground shadow
    const shadow = this.add.ellipse(0, 26, 42, 14, 0x000000, 0.45);
    container.add(shadow);

    // Body group (moves up/down on jump)
    const bodyGroup = this.add.container(0, 0);

    // Comic hero torso & legs
    const body = this.add.graphics();
    body.lineStyle(3, 0x000000, 1);
    body.fillStyle(cfg.suitColor, 1);
    body.fillRoundedRect(-16, -14, 32, 34, 8);
    body.strokeRoundedRect(-16, -14, 32, 34, 8);
    // Chest emblem stripe
    body.fillStyle(cfg.accentColor, 1);
    body.fillRect(-10, -4, 20, 9);
    // Boots
    body.fillStyle(cfg.accentColor, 1);
    body.fillRoundedRect(-14, 16, 11, 10, 3);
    body.fillRoundedRect(3, 16, 11, 10, 3);
    bodyGroup.add(body);

    // Big-Head (uses uploaded portrait if present, else bold comic caricature head)
    const headKey = "head_" + cfg.id;
    if (this.textures.exists(headKey)) {
      const headSprite = this.add.image(0, -34, headKey).setDisplaySize(50, 50);
      bodyGroup.add(headSprite);
    } else {
      const head = this.add.graphics();
      head.lineStyle(3, 0x000000, 1);
      head.fillStyle(cfg.skinColor, 1);
      head.fillCircle(0, -32, 22);
      head.strokeCircle(0, -32, 22);
      // Hair / Helmet cap
      head.fillStyle(cfg.hairColor, 1);
      head.fillEllipse(0, -47, 36, 16);
      // Eyes
      head.fillStyle(0x000000, 1);
      head.fillCircle(-7, -33, 3);
      head.fillCircle(7, -33, 3);
      // Determined grin
      head.lineStyle(2.5, 0x000000, 1);
      head.beginPath();
      head.arc(0, -26, 7, 0.15, Math.PI - 0.15);
      head.strokePath();
      bodyGroup.add(head);
    }

    // Name tag above head
    const tag = this.add.text(0, -64, cfg.name.toUpperCase(), {
      fontFamily: "Impact, sans-serif",
      fontSize: "12px",
      color: "#ffd400",
      stroke: "#000000",
      strokeThickness: 3
    }).setOrigin(0.5);
    bodyGroup.add(tag);

    container.add(bodyGroup);

    return {
      cfg,
      name: cfg.name,
      container,
      bodyGroup,
      facing: 1,
      z: 0,
      vz: 0,
      hp: 120,
      maxHp: 120,
      ultCharge: 0,
      powers: { ...powers },
      cooldowns: { p1: 0, p2: 0, p3: 0 },
      invulnUntil: 0
    };
  }

  spawnEnemy(x, y, kind, bossCfg) {
    const isBoss = Boolean(bossCfg);
    const scale = isBoss ? 1.45 : 1.0;
    const container = this.add.container(x, y);

    const shadow = this.add.ellipse(0, 26 * scale, 40 * scale, 13 * scale, 0x000000, 0.45);
    container.add(shadow);

    const body = this.add.graphics();
    const mainColor = isBoss ? bossCfg.color : (kind === "doombot" ? 0x166534 : kind === "drone" ? 0x475569 : kind === "mutant" ? 0x7e22ce : 0x991b1b);
    const accent = isBoss ? bossCfg.accent : 0xfacc15;

    body.lineStyle(3, 0x000000, 1);
    body.fillStyle(mainColor, 1);
    body.fillRoundedRect(-17 * scale, -18 * scale, 34 * scale, 40 * scale, 7);
    body.strokeRoundedRect(-17 * scale, -18 * scale, 34 * scale, 40 * scale, 7);
    // Head / Helmet
    body.fillStyle(accent, 1);
    body.fillCircle(0, -30 * scale, 16 * scale);
    body.strokeCircle(0, -30 * scale, 16 * scale);
    // Angry glowing eyes
    body.fillStyle(0xff1e42, 1);
    body.fillRect(-8 * scale, -33 * scale, 6 * scale, 4 * scale);
    body.fillRect(2 * scale, -33 * scale, 6 * scale, 4 * scale);
    container.add(body);

    const maxHp = isBoss ? bossCfg.hp : (kind === "doombot" ? 85 : kind === "trooper" ? 70 : 55);
    const enemy = {
      container,
      body,
      kind,
      isBoss,
      bossCfg,
      name: isBoss ? bossCfg.name : kind.toUpperCase(),
      hp: maxHp,
      maxHp,
      speed: isBoss ? bossCfg.speed : 76 + Math.random() * 26,
      dmg: isBoss ? bossCfg.dmg : 10,
      attackCd: 0,
      stunUntil: 0,
      shootCd: 1400
    };

    this.enemies.push(enemy);
    if (isBoss) this.activeBoss = enemy;
    return enemy;
  }

  triggerWave(wave) {
    this.waveActive = true;
    this.waveLockedX = wave.lockX;
    const spawnBaseX = wave.lockX + 430;

    if (wave.enemies) {
      wave.enemies.forEach((group) => {
        for (let i = 0; i < group.count; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const sx = Phaser.Math.Clamp(
            side > 0 ? spawnBaseX + i * 35 : Math.max(60, wave.lockX - 420 - i * 30),
            60,
            WORLD_WIDTH - 60
          );
          const sy = Phaser.Math.Between(LANE_MIN_Y + 15, LANE_MAX_Y - 15);
          this.spawnEnemy(sx, sy, group.kind, null);
        }
      });
    }

    if (wave.boss) {
      this.spawnEnemy(Math.min(WORLD_WIDTH - 90, wave.lockX + 360), 385, "boss", wave.boss);
      this.cameras.main.shake(220, 0.008);
    }
  }

  firePower(slotKey, time) {
    const p = this.player;
    const isUlt = slotKey === "ult";
    const powerId = isUlt ? p.powers.slot4Ultimate : p.powers[slotKey];
    if (!powerId) return;

    if (isUlt) {
      if (p.ultCharge < 100) return;
      const ult = window.GAME_CONFIG.ULTIMATE_POWERS.find((u) => u.id === powerId);
      if (!ult) return;
      p.ultCharge = 0;
      this.executeUltimate(ult);
      return;
    }

    if (time < p.cooldowns[slotKey]) return;
    const pwr = window.GAME_CONFIG.EASY_POWERS.find((x) => x.id === powerId);
    if (!pwr) return;
    p.cooldowns[slotKey] = time + pwr.cd;

    // Punch lean animation
    this.tweens.add({
      targets: p.bodyGroup,
      x: p.facing * 12,
      duration: 70,
      yoyo: true
    });

    if (pwr.type === "melee" || pwr.type === "dash_melee") {
      if (pwr.type === "dash_melee") {
        p.container.x = Phaser.Math.Clamp(p.container.x + p.facing * 55, 40, WORLD_WIDTH - 40);
      }
      // Visual slash arc
      const fx = this.add.circle(p.container.x + p.facing * 42, p.container.y - 16, 26, pwr.color, 0.7);
      fx.setDepth(999);
      this.tweens.add({ targets: fx, scale: 1.5, alpha: 0, duration: 150, onComplete: () => fx.destroy() });

      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -20 && dx < pwr.range && dy < 44) {
          this.damageEnemy(e, pwr.dmg, pwr.knockback || 30, pwr.stun || 0);
        }
      });
    } else if (pwr.type === "projectile") {
      const proj = this.add.rectangle(p.container.x + p.facing * 28, p.container.y - 20, 28, 10, pwr.color);
      proj.setStrokeStyle(2, 0x000000);
      proj.setDepth(999);
      this.projectiles.push({
        sprite: proj,
        vx: p.facing * 520,
        startX: proj.x,
        range: pwr.range,
        dmg: pwr.dmg,
        stun: pwr.stun || 0,
        fromPlayer: true
      });
    }
  }

  executeUltimate(ult) {
    const p = this.player;
    this.cameras.main.shake(380, 0.015);
    this.cameras.main.flash(200, 255, 230, 120);

    if (ult.type === "beam") {
      const beam = this.add.rectangle(
        p.container.x + p.facing * 260,
        p.container.y - 24,
        520,
        46,
        ult.color,
        0.9
      );
      beam.setDepth(1000);
      this.tweens.add({ targets: beam, scaleY: 0.1, alpha: 0, duration: 420, onComplete: () => beam.destroy() });
      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -30 && dx < 540 && dy < 85) {
          this.damageEnemy(e, ult.dmg, 120, 600);
        }
      });
    } else {
      const ring = this.add.circle(p.container.x, p.container.y, 40, ult.color, 0.65);
      ring.setDepth(1000);
      this.tweens.add({ targets: ring, scale: 8, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
      this.enemies.forEach((e) => {
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, e.container.x, e.container.y) < 340) {
          this.damageEnemy(e, ult.dmg, 110, 700);
        }
      });
    }
  }

  damageEnemy(enemy, dmg, knockback, stunMs) {
    enemy.hp -= dmg;
    enemy.container.x = Phaser.Math.Clamp(enemy.container.x + this.player.facing * knockback * 0.4, 40, WORLD_WIDTH - 40);
    if (stunMs) enemy.stunUntil = this.time.now + stunMs;

    // Charge ultimate bar
    this.player.ultCharge = Math.min(100, this.player.ultCharge + 8);

    // Floating damage text
    const txt = this.add.text(enemy.container.x, enemy.container.y - 55, "-" + dmg, {
      fontFamily: "Impact, sans-serif",
      fontSize: "18px",
      color: "#ffd400",
      stroke: "#000000",
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(1200);
    this.tweens.add({ targets: txt, y: txt.y - 32, alpha: 0, duration: 420, onComplete: () => txt.destroy() });

    if (enemy.hp <= 0) {
      enemy.container.destroy();
      this.enemies = this.enemies.filter((e) => e !== enemy);
      if (enemy.isBoss) this.activeBoss = null;
    }
  }

  damagePlayer(amount, time) {
    const p = this.player;
    if (time < p.invulnUntil) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnUntil = time + 650;
    this.cameras.main.shake(120, 0.007);
    this.tweens.add({ targets: p.bodyGroup, alpha: 0.3, duration: 90, yoyo: true, repeat: 3 });

    if (p.hp <= 0) {
      this.scene.pause();
      window.GameUI.showEndScreen(false);
    }
  }

  update(time, delta) {
    const dt = delta / 1000;
    const p = this.player;
    const uiInput = window.GameUI.input;

    // Combine touch + keyboard input
    let dx = uiInput.dx;
    let dy = uiInput.dy;
    if (this.keys.left.isDown || this.keys.aLeft.isDown) dx = -1;
    if (this.keys.right.isDown || this.keys.aRight.isDown) dx = 1;
    if (this.keys.up.isDown || this.keys.aUp.isDown) dy = -1;
    if (this.keys.down.isDown || this.keys.aDown.isDown) dy = 1;

    const speed = 225;
    if (Math.abs(dx) > 0.1) p.facing = dx > 0 ? 1 : -1;
    p.bodyGroup.scaleX = p.facing;

    // Movement bounds (respect wave arena lock)
    const minX = this.waveActive ? Math.max(40, this.waveLockedX - 420) : 40;
    const maxX = this.waveActive ? Math.min(WORLD_WIDTH - 40, this.waveLockedX + 440) : WORLD_WIDTH - 40;
    p.container.x = Phaser.Math.Clamp(p.container.x + dx * speed * dt, minX, maxX);
    p.container.y = Phaser.Math.Clamp(p.container.y + dy * speed * 0.75 * dt, LANE_MIN_Y, LANE_MAX_Y);
    p.container.setDepth(p.container.y);

    // Jump physics (fake Z-axis for 2.5D)
    if ((uiInput.jump || Phaser.Input.Keyboard.JustDown(this.keys.jump)) && p.z === 0) {
      p.vz = 420;
    }
    if (p.z > 0 || p.vz > 0) {
      p.z += p.vz * dt;
      p.vz -= 1200 * dt;
      if (p.z <= 0) { p.z = 0; p.vz = 0; }
      p.bodyGroup.y = -p.z;
    }

    // Power triggers
    if (uiInput.p1 || this.keys.p1.isDown) this.firePower("slot1", time);
    if (uiInput.p2 || this.keys.p2.isDown) this.firePower("slot2", time);
    if (uiInput.p3 || this.keys.p3.isDown) this.firePower("slot3", time);
    if (uiInput.ult || this.keys.ult.isDown) this.firePower("ult", time);

    // Trigger next wave when walking right
    const currentWave = this.levelCfg.waves[this.waveIndex];
    if (!this.waveActive && currentWave && p.container.x >= currentWave.lockX - 60) {
      this.triggerWave(currentWave);
    }

    // Wave clear check
    if (this.waveActive && this.enemies.length === 0) {
      this.waveActive = false;
      this.waveIndex++;
      if (this.waveIndex >= this.levelCfg.waves.length && !this.levelCleared) {
        this.handleLevelCleared();
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.sprite.x += pr.vx * dt;
      let hit = false;

      if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (Math.abs(pr.sprite.x - e.container.x) < 28 && Math.abs(pr.sprite.y - (e.container.y - 20)) < 36) {
            this.damageEnemy(e, pr.dmg, 24, pr.stun);
            hit = true;
            break;
          }
        }
      } else {
        if (Math.abs(pr.sprite.x - p.container.x) < 24 && Math.abs(pr.sprite.y - (p.container.y - 20)) < 32 && p.z < 28) {
          this.damagePlayer(pr.dmg, time);
          hit = true;
        }
      }

      if (hit || Math.abs(pr.sprite.x - pr.startX) > pr.range) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }

    // Update enemies
    this.enemies.forEach((e) => {
      e.container.setDepth(e.container.y);
      if (time < e.stunUntil) return;

      const distX = p.container.x - e.container.x;
      const distY = p.container.y - e.container.y;
      const dist = Math.hypot(distX, distY);

      if (dist > 48) {
        e.container.x += (distX / dist) * e.speed * dt;
        e.container.y += (distY / dist) * e.speed * 0.7 * dt;
      } else if (time > e.attackCd) {
        e.attackCd = time + 1100;
        this.damagePlayer(e.dmg, time);
      }

      // Doctor Doom & Boss mystic energy blasts
      if (e.isBoss && time > e.shootCd && dist > 110) {
        e.shootCd = time + (e.bossCfg.isDoom ? 1600 : 2400);
        const bolt = this.add.circle(e.container.x, e.container.y - 24, 10, e.bossCfg.isDoom ? 0x22c55e : 0xf97316);
        bolt.setDepth(999);
        this.projectiles.push({
          sprite: bolt,
          vx: (distX >= 0 ? 1 : -1) * 320,
          startX: bolt.x,
          range: 460,
          dmg: Math.round(e.dmg * 0.8),
          fromPlayer: false
        });
      }
    });

    // Update HUD ~10x/sec
    this.hudTimer += delta;
    if (this.hudTimer > 100) {
      this.hudTimer = 0;
      window.GameUI.updateHUD({
        levelName: this.levelCfg.name,
        waveNum: Math.min(this.waveIndex + 1, this.levelCfg.waves.length),
        totalWaves: this.levelCfg.waves.length,
        players: [{ name: p.name, hp: p.hp, maxHp: p.maxHp, ultCharge: p.ultCharge }],
        boss: this.activeBoss ? { name: this.activeBoss.name, hp: this.activeBoss.hp, maxHp: this.activeBoss.maxHp } : null,
        showGo: !this.waveActive && !this.levelCleared
      });
    }
  }

  handleLevelCleared() {
    this.levelCleared = true;
    const unlock = this.levelCfg.unlocksAfter;

    if (unlock === "victory") {
      this.scene.pause();
      window.GameUI.showEndScreen(true);
      return;
    }

    const goNext = (updatedPowers) => {
      this.scene.restart({
        levelIndex: this.levelIndex + 1,
        localPlayer: {
          ...this.localConfig,
          powers: updatedPowers
        }
      });
    };

    if (unlock === "slot3" || unlock === "slot4Ultimate") {
      this.scene.pause();
      window.GameUI.showUpgradeModal(unlock, (updatedPowers) => {
        this.scene.resume();
        goNext(updatedPowers);
      });
    } else {
      this.time.delayedCall(900, () => goNext(this.player.powers));
    }
  }
}

let phaserGame = null;

window.startBrawlerRun = function (launchPayload) {
  if (phaserGame) {
    phaserGame.destroy(true);
  }
  phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game-container",
    width: 960,
    height: 540,
    backgroundColor: "#0d1021",
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [BrawlerScene]
  });
  phaserGame.scene.start("BrawlerScene", launchPayload);
};
