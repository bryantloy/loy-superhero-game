// ============================================================
// B-SQUAD BRAWLERS — PHASER 3 2.5D COMIC BRAWLER ENGINE (v6)
// ============================================================

const WORLD_WIDTH = 2800;
const LANE_MIN_Y = 215;
const LANE_MAX_Y = 515;
const COMIC_WORDS = ["POW!", "BAM!", "WHAM!", "ZAP!", "KRAKOOM!", "SMASH!"];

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
    window.GAME_CONFIG.FIGHTERS.forEach((f) => {
      if (f.headImg) {
        this.load.image("head_" + f.id, f.headImg);
      }
    });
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
    this.props = [];
    this.pickups = [];
    this.activeBoss = null;

    this.drawComicStageBackground();
    this.spawnStageProps();
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 540);

    this.player = this.spawnFighter(160, 375, this.localConfig.fighterId, this.localConfig.powers);
    this.cameras.main.startFollow(this.player.container, true, 0.12, 0.12);

    this.keys = this.input.keyboard.addKeys({
      up: "W", down: "S", left: "A", right: "D",
      aUp: "UP", aDown: "DOWN", aLeft: "LEFT", aRight: "RIGHT",
      jump: "SPACE", p1: "J", p2: "K", p3: "L", ult: "U"
    });

    this.hudTimer = 0;
  }

  drawComicStageBackground() {
    const g = this.add.graphics();
    const lvl = this.levelCfg.id;

    // 1. Layered Comic Sky Gradient (compact top band so the street/floor has tons of room!)
    const skyBands = lvl === 1
      ? [0x0f172a, 0x1e293b, 0x312e81, 0x4c1d95]
      : lvl === 2
      ? [0x020617, 0x0f172a, 0x1e293b, 0x1e3a5f]
      : lvl === 3
      ? [0x0369a1, 0x0284c7, 0x38bdf8, 0x7dd3fc]
      : [0x052e16, 0x14532d, 0x166534, 0x1e293b];

    const bandH = (LANE_MIN_Y - 12) / skyBands.length;
    skyBands.forEach((col, idx) => {
      g.fillStyle(col, 1);
      g.fillRect(0, idx * bandH, WORLD_WIDTH, bandH + 2);
    });

    // Moon / Sun / Doom Green Moon
    const orbColor = lvl === 4 ? 0x4ade80 : lvl === 3 ? 0xfef08a : 0xfde68a;
    g.fillStyle(orbColor, 0.2);
    g.fillCircle(320, 62, 52);
    g.fillStyle(orbColor, 0.9);
    g.fillCircle(320, 62, 30);

    // Clouds / Storm streaks
    g.fillStyle(lvl === 4 ? 0x22c55e : 0xffffff, lvl === 3 ? 0.45 : 0.12);
    for (let cx = 80; cx < WORLD_WIDTH; cx += 280) {
      g.fillEllipse(cx, 50 + (cx % 32), 120, 22);
      g.fillEllipse(cx + 45, 44 + (cx % 32), 85, 18);
    }

    // 2. Far Background Silhouettes
    g.fillStyle(0x090d1a, 0.55);
    for (let x = 0; x < WORLD_WIDTH; x += 110) {
      const h = 75 + ((x * 53) % 85);
      g.fillRect(x, LANE_MIN_Y - 14 - h, 96, h);
    }

    // 3. Stage-Specific Midground Details
    if (lvl === 1) {
      for (let x = 20; x < WORLD_WIDTH; x += 170) {
        const h = 85 + ((x * 31) % 75);
        g.fillStyle(0x162038, 1);
        g.lineStyle(3, 0x000000, 1);
        g.fillRect(x, LANE_MIN_Y - 14 - h, 130, h);
        g.strokeRect(x, LANE_MIN_Y - 14 - h, 130, h);
        for (let wy = LANE_MIN_Y - h; wy < LANE_MIN_Y - 26; wy += 20) {
          for (let wx = x + 14; wx < x + 112; wx += 26) {
            const lit = ((wx + wy) % 3) !== 0;
            g.fillStyle(lit ? 0xfef08a : 0x0f172a, lit ? 0.85 : 0.7);
            g.fillRect(wx, wy, 14, 10);
          }
        }
        g.fillStyle(0x475569, 1);
        g.fillRect(x + 145, LANE_MIN_Y - 72, 6, 60);
        g.fillStyle(0xfef08a, 0.9);
        g.fillCircle(x + 148, LANE_MIN_Y - 72, 7);
        g.fillStyle(0xfef08a, 0.16);
        g.fillCircle(x + 148, LANE_MIN_Y - 72, 22);
      }
    } else if (lvl === 2) {
      for (let x = 40; x < WORLD_WIDTH; x += 180) {
        g.fillStyle(0x1e293b, 1);
        g.lineStyle(3, 0x000000, 1);
        g.fillRect(x, 30, 26, LANE_MIN_Y - 44);
        g.strokeRect(x, 30, 26, LANE_MIN_Y - 44);
        g.fillStyle(0x0ea5e9, 0.38);
        g.fillRoundedRect(x + 55, LANE_MIN_Y - 105, 68, 90, 14);
        g.lineStyle(3, 0x38bdf8, 1);
        g.strokeRoundedRect(x + 55, LANE_MIN_Y - 105, 68, 90, 14);
        g.fillStyle(0xe0f2fe, 0.7);
        g.fillCircle(x + 78, LANE_MIN_Y - 50, 5);
        g.fillCircle(x + 98, LANE_MIN_Y - 75, 6);
      }
    } else if (lvl === 3) {
      for (let x = 60; x < WORLD_WIDTH; x += 260) {
        g.fillStyle(0x334155, 1);
        g.lineStyle(3, 0x000000, 1);
        g.fillRect(x, LANE_MIN_Y - 118, 90, 104);
        g.strokeRect(x, LANE_MIN_Y - 118, 90, 104);
        g.fillStyle(0x38bdf8, 0.8);
        g.fillRect(x + 12, LANE_MIN_Y - 102, 66, 18);
        g.fillStyle(0xef4444, 1);
        g.fillCircle(x + 45, LANE_MIN_Y - 126, 7);
      }
    } else {
      for (let x = 20; x < WORLD_WIDTH; x += 190) {
        g.fillStyle(0x1f2937, 1);
        g.lineStyle(3, 0x000000, 1);
        g.fillRect(x, LANE_MIN_Y - 125, 120, 112);
        g.strokeRect(x, LANE_MIN_Y - 125, 120, 112);
        for (let b = 0; b < 4; b++) {
          g.fillRect(x + b * 32, LANE_MIN_Y - 143, 22, 18);
          g.strokeRect(x + b * 32, LANE_MIN_Y - 143, 22, 18);
        }
        g.fillStyle(0x166534, 1);
        g.fillRect(x + 42, LANE_MIN_Y - 105, 36, 62);
        g.strokeRect(x + 42, LANE_MIN_Y - 105, 36, 62);
        g.fillStyle(0xfacc15, 1);
        g.fillCircle(x + 60, LANE_MIN_Y - 76, 9);
        g.fillStyle(0x4ade80, 0.9);
        g.fillCircle(x + 150, LANE_MIN_Y - 58, 8);
        g.fillStyle(0x22c55e, 0.22);
        g.fillCircle(x + 150, LANE_MIN_Y - 58, 22);
      }
    }

    // 4. Curb / Deck Wall with Comic Black Outline
    g.fillStyle(this.levelCfg.accentColor, 1);
    g.fillRect(0, LANE_MIN_Y - 18, WORLD_WIDTH, 10);
    g.lineStyle(3, 0x000000, 1);
    g.lineBetween(0, LANE_MIN_Y - 18, WORLD_WIDTH, LANE_MIN_Y - 18);
    g.lineBetween(0, LANE_MIN_Y - 8, WORLD_WIDTH, LANE_MIN_Y - 8);

    // 5. Extra-Wide Walkable 2.5D Floor with Perspective Depth Shading
    g.fillStyle(this.levelCfg.streetColor, 1);
    g.fillRect(0, LANE_MIN_Y - 8, WORLD_WIDTH, 548 - LANE_MIN_Y);
    g.fillStyle(0x000000, 0.14);
    g.fillRect(0, LANE_MAX_Y - 22, WORLD_WIDTH, 60);

    // Road dashes / deck stripes
    g.fillStyle(lvl === 3 ? 0xfacc15 : 0xffffff, lvl === 3 ? 0.45 : 0.2);
    for (let x = 25; x < WORLD_WIDTH; x += 120) {
      g.fillRoundedRect(x, (LANE_MIN_Y + LANE_MAX_Y) / 2 - 4, 62, 8, 3);
    }

    // Subtle ground tiles/cracks
    g.lineStyle(2, 0x000000, 0.16);
    for (let x = 0; x < WORLD_WIDTH; x += 160) {
      g.lineBetween(x, LANE_MIN_Y - 8, x - 45, 540);
    }

    g.setDepth(-100);
  }

  // ============================================================
  // DESTRUCTIBLE PROPS (Crates, Explosive Barrels, Supply Pods)
  // ============================================================
  spawnStageProps() {
    const spots = [
      { x: 380,  y: 260, kind: "crate",  drop: "health" },
      { x: 640,  y: 465, kind: "barrel", drop: "boom" },
      { x: 960,  y: 255, kind: "crate",  drop: "ult" },
      { x: 1220, y: 475, kind: "crate",  drop: "health" },
      { x: 1480, y: 270, kind: "barrel", drop: "boom" },
      { x: 1760, y: 460, kind: "crate",  drop: "health" },
      { x: 2020, y: 260, kind: "crate",  drop: "ult" },
      { x: 2340, y: 470, kind: "barrel", drop: "boom" },
      { x: 2480, y: 275, kind: "crate",  drop: "health" }
    ];

    spots.forEach((s) => {
      const container = this.add.container(s.x, s.y);
      const shadow = this.add.ellipse(0, 20, 44, 14, 0x000000, 0.42);
      container.add(shadow);

      const gfx = this.add.graphics();
      gfx.lineStyle(3, 0x000000, 1);

      if (s.kind === "barrel") {
        // Red Explosive Hazard Barrel
        gfx.fillStyle(0xdc2626, 1);
        gfx.fillRoundedRect(-18, -28, 36, 46, 8);
        gfx.strokeRoundedRect(-18, -28, 36, 46, 8);
        gfx.fillStyle(0xfacc15, 1);
        gfx.fillRect(-18, -10, 36, 10);
        gfx.strokeRect(-18, -10, 36, 10);
        // Warning symbol
        gfx.fillStyle(0x000000, 1);
        gfx.fillTriangle(0, -18, -7, -6, 7, -6);
      } else {
        // Stage-Themed Breakable Crate / Supply Pod
        const lvl = this.levelCfg.id;
        const fillCol = lvl === 1 ? 0xb45309 : lvl === 2 ? 0x0284c7 : lvl === 3 ? 0x475569 : 0x166534;
        const trimCol = lvl === 1 ? 0xd97706 : lvl === 2 ? 0x38bdf8 : lvl === 3 ? 0xfacc15 : 0x4ade80;

        gfx.fillStyle(fillCol, 1);
        gfx.fillRoundedRect(-20, -24, 40, 40, 5);
        gfx.strokeRoundedRect(-20, -24, 40, 40, 5);
        // Cross braces
        gfx.lineStyle(3, trimCol, 1);
        gfx.strokeRect(-15, -19, 30, 30);
        gfx.lineBetween(-15, -19, 15, 11);
        gfx.lineBetween(15, -19, -15, 11);
        // Hint badge if health inside
        if (s.drop === "health") {
          gfx.fillStyle(0xffffff, 0.9);
          gfx.fillRect(-6, -7, 12, 4);
          gfx.fillRect(-2, -11, 4, 12);
        }
      }

      container.add(gfx);
      container.setDepth(s.y);

      this.props.push({
        container,
        gfx,
        kind: s.kind,
        drop: s.drop,
        hp: s.kind === "barrel" ? 20 : 35,
        maxHp: s.kind === "barrel" ? 20 : 35
      });
    });
  }

  damageProp(prop, dmg) {
    prop.hp -= dmg;
    this.tweens.add({ targets: prop.container, x: prop.container.x + 5, duration: 45, yoyo: true, repeat: 1 });

    if (prop.hp <= 0) {
      const px = prop.container.x;
      const py = prop.container.y;

      // Shatter debris particles
      const debrisCol = prop.kind === "barrel" ? 0xf97316 : 0xd97706;
      for (let i = 0; i < 7; i++) {
        const piece = this.add.rectangle(px, py - 10, 9, 9, debrisCol).setStrokeStyle(2, 0x000000).setDepth(1100);
        this.tweens.add({
          targets: piece,
          x: px + Phaser.Math.Between(-55, 55),
          y: py + Phaser.Math.Between(-55, 25),
          angle: Phaser.Math.Between(-180, 180),
          alpha: 0,
          duration: 360,
          onComplete: () => piece.destroy()
        });
      }

      if (prop.drop === "boom") {
        // EXPLOSIVE BARREL — damages & knocks back nearby enemies!
        this.cameras.main.shake(260, 0.014);
        this.spawnComicCallout(px, py - 50, "BOOM!", "#f97316");
        const blast = this.add.circle(px, py - 10, 26, 0xf97316, 0.85).setDepth(1050);
        blast.setStrokeStyle(5, 0xfef08a);
        this.tweens.add({ targets: blast, scale: 4.2, alpha: 0, duration: 320, onComplete: () => blast.destroy() });

        this.enemies.forEach((e) => {
          if (Phaser.Math.Distance.Between(px, py, e.container.x, e.container.y) < 165) {
            this.damageEnemy(e, 45, 110, 500);
          }
        });
      } else {
        this.spawnComicCallout(px, py - 42, "SMASH!", "#ffd400");
        this.spawnPickup(px, py, prop.drop);
      }

      prop.container.destroy();
      this.props = this.props.filter((p) => p !== prop);
    }
  }

  spawnPickup(x, y, kind) {
    const container = this.add.container(x, y);
    const gfx = this.add.graphics();
    gfx.lineStyle(2.5, 0x000000, 1);

    if (kind === "health") {
      // Classic Arcade Medkit / Health Pack
      gfx.fillStyle(0xffffff, 1);
      gfx.fillRoundedRect(-14, -12, 28, 22, 5);
      gfx.strokeRoundedRect(-14, -12, 28, 22, 5);
      gfx.fillStyle(0x22c55e, 1);
      gfx.fillRect(-8, -3, 16, 5);
      gfx.fillRect(-2.5, -8, 5, 15);
    } else {
      // Golden Ultimate Power Core
      gfx.fillStyle(0xfacc15, 1);
      gfx.fillCircle(0, -2, 13);
      gfx.strokeCircle(0, -2, 13);
      gfx.fillStyle(0xffffff, 0.9);
      gfx.fillTriangle(-2, -10, 5, -2, -1, -2);
      gfx.fillTriangle(2, 7, -5, -1, 1, -1);
    }

    container.add(gfx);
    container.setDepth(y);

    // Gentle floating bob animation
    this.tweens.add({
      targets: gfx,
      y: -7,
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut"
    });

    this.pickups.push({ container, kind });
  }

  spawnFighter(x, y, fighterId, powers) {
    const cfg = window.GAME_CONFIG.FIGHTERS.find((f) => f.id === fighterId) || window.GAME_CONFIG.FIGHTERS[0];
    const isHulk = cfg.id === "hulk";
    const hasCape = ["superman", "thor", "batman"].includes(cfg.id);
    const scale = isHulk ? 1.18 : 1.0;

    const container = this.add.container(x, y);

    const shadow = this.add.ellipse(0, 28, 48 * scale, 15, 0x000000, 0.48);
    container.add(shadow);

    const bodyGroup = this.add.container(0, 0);
    bodyGroup.setScale(scale);

    let cape = null;
    if (hasCape) {
      cape = this.add.graphics();
      const capeCol = cfg.id === "batman" ? 0x111827 : 0xdc2626;
      cape.lineStyle(3, 0x000000, 1);
      cape.fillStyle(capeCol, 1);
      cape.beginPath();
      cape.moveTo(-10, -14);
      cape.lineTo(-28, 22);
      cape.lineTo(4, 20);
      cape.lineTo(10, -14);
      cape.closePath();
      cape.fillPath();
      cape.strokePath();
      bodyGroup.add(cape);
    }

    const legL = this.add.graphics();
    legL.lineStyle(3, 0x000000, 1);
    legL.fillStyle(cfg.suitColor, 1);
    legL.fillRoundedRect(-6, 0, 12, 16, 4);
    legL.strokeRoundedRect(-6, 0, 12, 16, 4);
    legL.fillStyle(cfg.accentColor, 1);
    legL.fillRoundedRect(-6, 10, 13, 10, 3);
    legL.strokeRoundedRect(-6, 10, 13, 10, 3);
    legL.setPosition(-7, 10);
    bodyGroup.add(legL);

    const legR = this.add.graphics();
    legR.lineStyle(3, 0x000000, 1);
    legR.fillStyle(cfg.suitColor, 1);
    legR.fillRoundedRect(-6, 0, 12, 16, 4);
    legR.strokeRoundedRect(-6, 0, 12, 16, 4);
    legR.fillStyle(cfg.accentColor, 1);
    legR.fillRoundedRect(-6, 10, 13, 10, 3);
    legR.strokeRoundedRect(-6, 10, 13, 10, 3);
    legR.setPosition(7, 10);
    bodyGroup.add(legR);

    const torso = this.add.graphics();
    torso.lineStyle(3, 0x000000, 1);
    torso.fillStyle(cfg.suitColor, 1);
    torso.fillRoundedRect(-17, -16, 34, 30, 8);
    torso.strokeRoundedRect(-17, -16, 34, 30, 8);
    torso.fillStyle(0xffffff, 0.16);
    torso.fillRoundedRect(-13, -13, 14, 10, 4);
    torso.fillStyle(cfg.accentColor, 1);
    torso.fillRect(-16, 6, 32, 6);
    torso.strokeRect(-16, 6, 32, 6);

    if (cfg.id === "ironman") {
      torso.fillStyle(0x38bdf8, 1);
      torso.fillCircle(0, -4, 6);
      torso.strokeCircle(0, -4, 6);
    } else if (cfg.id === "superman") {
      torso.fillStyle(0xfacc15, 1);
      torso.fillTriangle(-9, -9, 9, -9, 0, 3);
      torso.lineStyle(2, 0xdc2626, 1);
      torso.strokeTriangle(-9, -9, 9, -9, 0, 3);
    } else if (cfg.id === "batman") {
      torso.fillStyle(0xfacc15, 1);
      torso.fillEllipse(0, -4, 18, 10);
      torso.fillStyle(0x111827, 1);
      torso.fillEllipse(0, -4, 12, 5);
    } else if (cfg.id === "cap") {
      torso.fillStyle(0xffffff, 1);
      torso.fillCircle(0, -5, 5);
    } else {
      torso.fillStyle(cfg.accentColor, 1);
      torso.fillRoundedRect(-9, -8, 18, 8, 3);
    }
    bodyGroup.add(torso);

    const arm = this.add.graphics();
    arm.lineStyle(3, 0x000000, 1);
    arm.fillStyle(cfg.suitColor, 1);
    arm.fillRoundedRect(-5, -4, 16, 10, 4);
    arm.strokeRoundedRect(-5, -4, 16, 10, 4);
    arm.fillStyle(cfg.accentColor, 1);
    arm.fillCircle(12, 1, 6);
    arm.strokeCircle(12, 1, 6);
    if (cfg.id === "wolverine") {
      arm.lineStyle(2, 0xe2e8f0, 1);
      arm.lineBetween(16, -2, 26, -3);
      arm.lineBetween(16, 1, 27, 1);
      arm.lineBetween(16, 4, 26, 5);
    } else if (cfg.id === "cap") {
      arm.fillStyle(0xdc2626, 1);
      arm.fillCircle(13, 2, 11);
      arm.strokeCircle(13, 2, 11);
      arm.fillStyle(0xffffff, 1);
      arm.fillCircle(13, 2, 7);
      arm.fillStyle(0x1d4ed8, 1);
      arm.fillCircle(13, 2, 4);
    } else if (cfg.id === "thor") {
      arm.fillStyle(0x94a3b8, 1);
      arm.fillRoundedRect(12, -10, 14, 10, 2);
      arm.strokeRoundedRect(12, -10, 14, 10, 2);
    }
    arm.setPosition(8, -4);
    bodyGroup.add(arm);

    const headKey = "head_" + cfg.id;
    let headObj;
    if (this.textures.exists(headKey)) {
      headObj = this.add.image(0, -37, headKey).setDisplaySize(58, 58);
      bodyGroup.add(headObj);
    } else {
      headObj = this.add.graphics();
      headObj.lineStyle(3, 0x000000, 1);
      headObj.fillStyle(cfg.skinColor, 1);
      headObj.fillCircle(0, -34, 21);
      headObj.strokeCircle(0, -34, 21);

      if (cfg.id === "cyclops") {
        headObj.fillStyle(0x1e40af, 1);
        headObj.fillCircle(0, -34, 21);
        headObj.strokeCircle(0, -34, 21);
        headObj.fillStyle(cfg.skinColor, 1);
        headObj.fillEllipse(0, -24, 22, 12);
        headObj.fillStyle(0xfacc15, 1);
        headObj.fillRoundedRect(-17, -41, 34, 10, 3);
        headObj.fillStyle(0xff0033, 1);
        headObj.fillRect(-14, -38, 28, 4);
      } else if (cfg.id === "wolverine") {
        headObj.fillStyle(0xfacc15, 1);
        headObj.fillCircle(0, -34, 21);
        headObj.strokeCircle(0, -34, 21);
        headObj.fillStyle(0x111827, 1);
        headObj.fillTriangle(-20, -38, -28, -56, -8, -44);
        headObj.fillTriangle(20, -38, 28, -56, 8, -44);
        headObj.fillStyle(0xffffff, 1);
        headObj.fillTriangle(-11, -36, -3, -34, -8, -32);
        headObj.fillTriangle(11, -36, 3, -34, 8, -32);
      } else if (cfg.id === "ironman") {
        headObj.fillStyle(0xdc2626, 1);
        headObj.fillCircle(0, -34, 21);
        headObj.strokeCircle(0, -34, 21);
        headObj.fillStyle(0xfacc15, 1);
        headObj.fillRoundedRect(-13, -44, 26, 22, 6);
        headObj.fillStyle(0x38bdf8, 1);
        headObj.fillRect(-9, -37, 7, 3);
        headObj.fillRect(2, -37, 7, 3);
      } else if (cfg.id === "spiderman") {
        headObj.fillStyle(0xdc2626, 1);
        headObj.fillCircle(0, -34, 21);
        headObj.strokeCircle(0, -34, 21);
        headObj.fillStyle(0xffffff, 1);
        headObj.fillEllipse(-7, -35, 11, 8);
        headObj.fillEllipse(7, -35, 11, 8);
        headObj.strokeEllipse(-7, -35, 11, 8);
        headObj.strokeEllipse(7, -35, 11, 8);
      } else if (cfg.id === "batman") {
        headObj.fillStyle(0x1f2937, 1);
        headObj.fillCircle(0, -34, 21);
        headObj.fillTriangle(-16, -46, -18, -62, -6, -50);
        headObj.fillTriangle(16, -46, 18, -62, 6, -50);
        headObj.strokeCircle(0, -34, 21);
        headObj.fillStyle(cfg.skinColor, 1);
        headObj.fillEllipse(0, -23, 22, 12);
        headObj.fillStyle(0xffffff, 1);
        headObj.fillRect(-10, -37, 7, 3);
        headObj.fillRect(3, -37, 7, 3);
      } else {
        headObj.fillStyle(cfg.hairColor, 1);
        headObj.fillEllipse(0, -49, 36, 16);
        headObj.fillStyle(0x000000, 1);
        headObj.fillCircle(-7, -35, 3);
        headObj.fillCircle(7, -35, 3);
        headObj.lineStyle(2.5, 0x000000, 1);
        headObj.beginPath();
        headObj.arc(0, -28, 7, 0.15, Math.PI - 0.15);
        headObj.strokePath();
      }
      bodyGroup.add(headObj);
    }

    const tag = this.add.text(0, -72, cfg.name.toUpperCase(), {
      fontFamily: "Impact, sans-serif",
      fontSize: "13px",
      color: "#ffd400",
      stroke: "#000000",
      strokeThickness: 4
    }).setOrigin(0.5);
    bodyGroup.add(tag);

    container.add(bodyGroup);

    return {
      cfg,
      name: cfg.name,
      container,
      bodyGroup,
      legL,
      legR,
      arm,
      cape,
      walkPhase: 0,
      facing: 1,
      z: 0,
      vz: 0,
      hp: 130,
      maxHp: 130,
      ultCharge: 0,
      powers: { ...powers },
      cooldowns: { slot1: 0, slot2: 0, slot3: 0 },
      invulnUntil: 0
    };
  }

  spawnEnemy(x, y, kind, bossCfg) {
    const isBoss = Boolean(bossCfg);
    const scale = isBoss ? 1.48 : (kind === "mutant" ? 1.15 : 1.0);
    const container = this.add.container(x, y);

    const shadow = this.add.ellipse(0, 28 * scale, 42 * scale, 13 * scale, 0x000000, 0.48);
    container.add(shadow);

    const body = this.add.graphics();
    body.lineStyle(3, 0x000000, 1);

    if (isBoss && bossCfg.isDoom) {
      body.fillStyle(0x14532d, 1);
      body.fillTriangle(-28, -22, 28, -22, 0, 38);
      body.strokeTriangle(-28, -22, 28, -22, 0, 38);
      body.fillStyle(0x166534, 1);
      body.fillRoundedRect(-22, -24, 44, 52, 10);
      body.strokeRoundedRect(-22, -24, 44, 52, 10);
      body.fillStyle(0x15803d, 1);
      body.fillCircle(0, -42, 24);
      body.strokeCircle(0, -42, 24);
      body.fillStyle(0xcbd5e1, 1);
      body.fillRoundedRect(-14, -52, 28, 22, 6);
      body.strokeRoundedRect(-14, -52, 28, 22, 6);
      body.fillStyle(0x4ade80, 1);
      body.fillRect(-10, -45, 7, 4);
      body.fillRect(3, -45, 7, 4);
      body.fillStyle(0xfacc15, 1);
      body.fillCircle(-12, -16, 5);
      body.fillCircle(12, -16, 5);
    } else if (kind === "drone") {
      body.fillStyle(0x64748b, 1);
      body.fillCircle(0, -18, 20);
      body.strokeCircle(0, -18, 20);
      body.fillStyle(0x0f172a, 1);
      body.fillCircle(0, -18, 10);
      body.fillStyle(0xff1e42, 1);
      body.fillCircle(0, -18, 5);
    } else {
      const mainColor = isBoss ? bossCfg.color : (kind === "doombot" ? 0x166534 : kind === "mutant" ? 0x7e22ce : kind === "trooper" ? 0x0369a1 : 0x991b1b);
      const accent = isBoss ? bossCfg.accent : (kind === "doombot" ? 0xcbd5e1 : 0xfacc15);

      body.fillStyle(mainColor, 1);
      body.fillRoundedRect(-18 * scale, -18 * scale, 36 * scale, 42 * scale, 8);
      body.strokeRoundedRect(-18 * scale, -18 * scale, 36 * scale, 42 * scale, 8);
      body.fillStyle(accent, 0.85);
      body.fillRoundedRect(-12 * scale, -10 * scale, 24 * scale, 12 * scale, 4);
      body.fillStyle(accent, 1);
      body.fillCircle(0, -32 * scale, 16 * scale);
      body.strokeCircle(0, -32 * scale, 16 * scale);
      if (isBoss && bossCfg.name.includes("RHINO")) {
        body.fillStyle(0xe2e8f0, 1);
        body.fillTriangle(8 * scale, -32 * scale, 26 * scale, -44 * scale, 12 * scale, -22 * scale);
        body.strokeTriangle(8 * scale, -32 * scale, 26 * scale, -44 * scale, 12 * scale, -22 * scale);
      }
      body.fillStyle(0xff1e42, 1);
      body.fillRect(-9 * scale, -35 * scale, 7 * scale, 4 * scale);
      body.fillRect(2 * scale, -35 * scale, 7 * scale, 4 * scale);
    }

    container.add(body);

    const maxHp = isBoss ? bossCfg.hp : (kind === "doombot" ? 85 : kind === "trooper" ? 70 : kind === "mutant" ? 75 : 55);
    const enemy = {
      container,
      body,
      kind,
      isBoss,
      bossCfg,
      name: isBoss ? bossCfg.name : kind.toUpperCase(),
      hp: maxHp,
      maxHp,
      speed: isBoss ? bossCfg.speed : 78 + Math.random() * 24,
      dmg: isBoss ? bossCfg.dmg : 10,
      attackCd: 0,
      stunUntil: 0,
      shootCd: 1400,
      hoverPhase: Math.random() * 6
    };

    this.enemies.push(enemy);
    if (isBoss) this.activeBoss = enemy;
    return enemy;
  }

  triggerWave(wave) {
    this.waveActive = true;
    this.waveLockedX = wave.lockX;
    const spawnBaseX = wave.lockX + 460;

    if (wave.enemies) {
      wave.enemies.forEach((group) => {
        for (let i = 0; i < group.count; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const sx = Phaser.Math.Clamp(
            side > 0 ? spawnBaseX + i * 38 : Math.max(60, wave.lockX - 460 - i * 32),
            60,
            WORLD_WIDTH - 60
          );
          const sy = Phaser.Math.Between(LANE_MIN_Y + 20, LANE_MAX_Y - 20);
          this.spawnEnemy(sx, sy, group.kind, null);
        }
      });
    }

    if (wave.boss) {
      this.spawnEnemy(Math.min(WORLD_WIDTH - 90, wave.lockX + 400), 370, "boss", wave.boss);
      this.cameras.main.shake(260, 0.01);
      this.spawnComicCallout(wave.lockX + 180, 230, wave.boss.name + "!", "#ff4d6d");
    }
  }

  spawnComicCallout(x, y, text, color) {
    const txt = this.add.text(x, y, text, {
      fontFamily: "Impact, sans-serif",
      fontSize: "24px",
      color: color || "#ffd400",
      stroke: "#000000",
      strokeThickness: 5
    }).setOrigin(0.5).setDepth(1300).setAngle(Phaser.Math.Between(-12, 12));

    this.tweens.add({
      targets: txt,
      y: y - 42,
      scale: 1.25,
      alpha: 0,
      duration: 520,
      onComplete: () => txt.destroy()
    });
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

    if (time < (p.cooldowns[slotKey] || 0)) return;
    const pwr = window.GAME_CONFIG.EASY_POWERS.find((x) => x.id === powerId);
    if (!pwr) return;
    p.cooldowns[slotKey] = time + pwr.cd;

    this.tweens.add({ targets: p.bodyGroup, x: p.facing * 12, duration: 75, yoyo: true });
    this.tweens.add({ targets: p.arm, x: 20, duration: 75, yoyo: true });

    if (pwr.type === "melee" || pwr.type === "dash_melee") {
      if (pwr.type === "dash_melee") {
        p.container.x = Phaser.Math.Clamp(p.container.x + p.facing * 60, 40, WORLD_WIDTH - 40);
      }
      const slash = this.add.graphics();
      slash.lineStyle(5, pwr.color, 1);
      slash.beginPath();
      slash.arc(0, 0, 32, -0.9, 0.9);
      slash.strokePath();
      slash.setPosition(p.container.x + p.facing * 38, p.container.y - 16);
      slash.scaleX = p.facing;
      slash.setDepth(999);
      this.tweens.add({ targets: slash, scaleX: p.facing * 1.4, scaleY: 1.4, alpha: 0, duration: 160, onComplete: () => slash.destroy() });

      // Hit enemies
      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -22 && dx < pwr.range && dy < 48) {
          this.damageEnemy(e, pwr.dmg, pwr.knockback || 34, pwr.stun || 0);
        }
      });

      // Hit breakable crates & barrels!
      [...this.props].forEach((pr) => {
        const dx = (pr.container.x - p.container.x) * p.facing;
        const dy = Math.abs(pr.container.y - p.container.y);
        if (dx > -22 && dx < pwr.range + 10 && dy < 48) {
          this.damageProp(pr, pwr.dmg);
        }
      });
    } else if (pwr.type === "projectile") {
      const proj = this.add.graphics();
      if (pwr.id === "shield") {
        proj.lineStyle(2, 0x000000, 1);
        proj.fillStyle(0xdc2626, 1); proj.fillCircle(0, 0, 12); proj.strokeCircle(0, 0, 12);
        proj.fillStyle(0xffffff, 1); proj.fillCircle(0, 0, 7);
        proj.fillStyle(0x1d4ed8, 1); proj.fillCircle(0, 0, 4);
      } else if (pwr.id === "cards") {
        proj.lineStyle(2, 0x000000, 1);
        proj.fillStyle(0xf472b6, 1); proj.fillRoundedRect(-9, -6, 18, 12, 2); proj.strokeRoundedRect(-9, -6, 18, 12, 2);
      } else if (pwr.id === "batarang") {
        proj.lineStyle(2, 0x000000, 1);
        proj.fillStyle(0xfacc15, 1); proj.fillTriangle(-12, -5, 12, -5, 0, 7); proj.strokeTriangle(-12, -5, 12, -5, 0, 7);
      } else if (pwr.id === "optic") {
        proj.fillStyle(0xff0033, 0.45); proj.fillRoundedRect(-22, -7, 44, 14, 5);
        proj.fillStyle(0xffffff, 0.95); proj.fillRoundedRect(-18, -3, 36, 6, 3);
      } else {
        proj.lineStyle(2, 0x000000, 1);
        proj.fillStyle(pwr.color, 1); proj.fillCircle(0, 0, 10); proj.strokeCircle(0, 0, 10);
        proj.fillStyle(0xffffff, 0.8); proj.fillCircle(0, 0, 4);
      }
      proj.setPosition(p.container.x + p.facing * 28, p.container.y - 22);
      proj.setDepth(999);
      this.projectiles.push({
        sprite: proj,
        vx: p.facing * (pwr.id === "optic" ? 640 : 540),
        startX: proj.x,
        range: pwr.range,
        dmg: pwr.dmg,
        stun: pwr.stun || 0,
        spin: ["shield", "batarang", "cards"].includes(pwr.id),
        pierce: Boolean(pwr.pierce),
        hitTargets: new Set(),
        fromPlayer: true
      });
    }
  }

  executeUltimate(ult) {
    const p = this.player;
    this.cameras.main.shake(420, 0.018);
    this.cameras.main.flash(220, 255, 235, 140);
    this.spawnComicCallout(p.container.x, p.container.y - 95, ult.name + "!", "#ffd400");

    if (ult.type === "beam") {
      const outer = this.add.rectangle(p.container.x + p.facing * 270, p.container.y - 24, 540, 54, ult.color, 0.85).setDepth(1000);
      const core = this.add.rectangle(p.container.x + p.facing * 270, p.container.y - 24, 540, 20, 0xffffff, 0.95).setDepth(1001);
      this.tweens.add({ targets: [outer, core], scaleY: 0.05, alpha: 0, duration: 460, onComplete: () => { outer.destroy(); core.destroy(); } });
      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -30 && dx < 560 && dy < 90) this.damageEnemy(e, ult.dmg, 130, 650);
      });
      [...this.props].forEach((pr) => {
        const dx = (pr.container.x - p.container.x) * p.facing;
        const dy = Math.abs(pr.container.y - p.container.y);
        if (dx > -30 && dx < 560 && dy < 90) this.damageProp(pr, ult.dmg);
      });
    } else {
      const ring = this.add.circle(p.container.x, p.container.y, 40, ult.color, 0.7).setDepth(1000);
      ring.setStrokeStyle(6, 0xffffff);
      this.tweens.add({ targets: ring, scale: 8.5, alpha: 0, duration: 480, onComplete: () => ring.destroy() });
      this.enemies.forEach((e) => {
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, e.container.x, e.container.y) < 360) {
          this.damageEnemy(e, ult.dmg, 120, 750);
        }
      });
      [...this.props].forEach((pr) => {
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, pr.container.x, pr.container.y) < 360) {
          this.damageProp(pr, ult.dmg);
        }
      });
    }
  }

  damageEnemy(enemy, dmg, knockback, stunMs) {
    enemy.hp -= dmg;
    enemy.container.x = Phaser.Math.Clamp(enemy.container.x + this.player.facing * knockback * 0.4, 40, WORLD_WIDTH - 40);
    if (stunMs) enemy.stunUntil = this.time.now + stunMs;

    this.player.ultCharge = Math.min(100, this.player.ultCharge + 9);
    this.tweens.add({ targets: enemy.container, alpha: 0.35, duration: 60, yoyo: true });

    const spark = this.add.star(enemy.container.x, enemy.container.y - 20, 5, 8, 22, 0xfef08a).setDepth(1150);
    this.tweens.add({ targets: spark, scale: 1.4, alpha: 0, duration: 180, onComplete: () => spark.destroy() });

    const label = dmg >= 30 ? COMIC_WORDS[Math.floor(Math.random() * COMIC_WORDS.length)] : "-" + dmg;
    this.spawnComicCallout(enemy.container.x, enemy.container.y - 56, label, dmg >= 30 ? "#ff3b5c" : "#ffd400");

    if (enemy.hp <= 0) {
      for (let i = 0; i < 6; i++) {
        const dot = this.add.circle(enemy.container.x, enemy.container.y - 20, 6, 0xfacc15).setDepth(1100);
        this.tweens.add({
          targets: dot,
          x: dot.x + Phaser.Math.Between(-50, 50),
          y: dot.y + Phaser.Math.Between(-50, 30),
          alpha: 0,
          duration: 320,
          onComplete: () => dot.destroy()
        });
      }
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
    this.cameras.main.shake(120, 0.008);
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

    let dx = uiInput.dx;
    let dy = uiInput.dy;
    if (this.keys.left.isDown || this.keys.aLeft.isDown) dx = -1;
    if (this.keys.right.isDown || this.keys.aRight.isDown) dx = 1;
    if (this.keys.up.isDown || this.keys.aUp.isDown) dy = -1;
    if (this.keys.down.isDown || this.keys.aDown.isDown) dy = 1;

    const speed = 240;
    const moving = Math.hypot(dx, dy) > 0.12;
    if (Math.abs(dx) > 0.1) p.facing = dx > 0 ? 1 : -1;
    p.bodyGroup.scaleX = p.facing * (p.cfg.id === "hulk" ? 1.18 : 1.0);

    if (moving && p.z === 0) {
      p.walkPhase += dt * 14;
      p.legL.y = 10 + Math.sin(p.walkPhase) * 4;
      p.legR.y = 10 - Math.sin(p.walkPhase) * 4;
      p.bodyGroup.y = -Math.abs(Math.sin(p.walkPhase)) * 3;
    } else if (p.z === 0) {
      p.legL.y = 10;
      p.legR.y = 10;
      p.bodyGroup.y = 0;
    }

    // Roomier wave arena bounds!
    const minX = this.waveActive ? Math.max(40, this.waveLockedX - 500) : 40;
    const maxX = this.waveActive ? Math.min(WORLD_WIDTH - 40, this.waveLockedX + 520) : WORLD_WIDTH - 40;
    p.container.x = Phaser.Math.Clamp(p.container.x + dx * speed * dt, minX, maxX);
    p.container.y = Phaser.Math.Clamp(p.container.y + dy * speed * 0.8 * dt, LANE_MIN_Y, LANE_MAX_Y);
    p.container.setDepth(p.container.y);

    // Collect Health & Ultimate Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (Phaser.Math.Distance.Between(p.container.x, p.container.y, pk.container.x, pk.container.y) < 42) {
        if (pk.kind === "health") {
          p.hp = Math.min(p.maxHp, p.hp + 40);
          this.spawnComicCallout(p.container.x, p.container.y - 75, "+40 HP!", "#4ade80");
        } else {
          p.ultCharge = Math.min(100, p.ultCharge + 35);
          this.spawnComicCallout(p.container.x, p.container.y - 75, "+35% ULT!", "#facc15");
        }
        pk.container.destroy();
        this.pickups.splice(i, 1);
      }
    }

    // Jump physics
    if ((uiInput.jump || Phaser.Input.Keyboard.JustDown(this.keys.jump)) && p.z === 0) {
      p.vz = 430;
    }
    if (p.z > 0 || p.vz > 0) {
      p.z += p.vz * dt;
      p.vz -= 1220 * dt;
      if (p.z <= 0) { p.z = 0; p.vz = 0; }
      p.bodyGroup.y = -p.z;
    }

    // Power triggers
    if (uiInput.p1 || this.keys.p1.isDown) this.firePower("slot1", time);
    if (uiInput.p2 || this.keys.p2.isDown) this.firePower("slot2", time);
    if (uiInput.p3 || this.keys.p3.isDown) this.firePower("slot3", time);
    if (uiInput.ult || this.keys.ult.isDown) this.firePower("ult", time);

    // Trigger wave
    const currentWave = this.levelCfg.waves[this.waveIndex];
    if (!this.waveActive && currentWave && p.container.x >= currentWave.lockX - 60) {
      this.triggerWave(currentWave);
    }

    // Wave clear
    if (this.waveActive && this.enemies.length === 0) {
      this.waveActive = false;
      this.waveIndex++;
      if (this.waveIndex >= this.levelCfg.waves.length && !this.levelCleared) {
        this.handleLevelCleared();
      }
    }

    // Projectiles (now also hit crates & explosive barrels!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.sprite.x += pr.vx * dt;
      if (pr.spin) pr.sprite.rotation += dt * 16;
      let hit = false;

      if (pr.fromPlayer) {
        for (const e of [...this.enemies]) {
          if (pr.hitTargets && pr.hitTargets.has(e)) continue;
          if (Math.abs(pr.sprite.x - e.container.x) < 30 && Math.abs(pr.sprite.y - (e.container.y - 20)) < 38) {
            if (pr.hitTargets) pr.hitTargets.add(e);
            this.damageEnemy(e, pr.dmg, 24, pr.stun);
            if (!pr.pierce) {
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const prop of [...this.props]) {
            if (pr.hitTargets && pr.hitTargets.has(prop)) continue;
            if (Math.abs(pr.sprite.x - prop.container.x) < 28 && Math.abs(pr.sprite.y - (prop.container.y - 12)) < 34) {
              if (pr.hitTargets) pr.hitTargets.add(prop);
              this.damageProp(prop, pr.dmg);
              if (!pr.pierce) {
                hit = true;
                break;
              }
            }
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

    // Enemies
    this.enemies.forEach((e) => {
      e.container.setDepth(e.container.y);
      if (e.kind === "drone") {
        e.hoverPhase += dt * 5;
        e.body.y = Math.sin(e.hoverPhase) * 6;
      }
      if (time < e.stunUntil) return;

      const distX = p.container.x - e.container.x;
      const distY = p.container.y - e.container.y;
      const dist = Math.hypot(distX, distY);

      if (dist > 48) {
        e.container.x += (distX / dist) * e.speed * dt;
        e.container.y += (distY / dist) * e.speed * 0.72 * dt;
      } else if (time > e.attackCd) {
        e.attackCd = time + 1100;
        this.damagePlayer(e.dmg, time);
      }

      if (e.isBoss && time > e.shootCd && dist > 110) {
        e.shootCd = time + (e.bossCfg.isDoom ? 1550 : 2300);
        const bolt = this.add.circle(e.container.x, e.container.y - 24, 11, e.bossCfg.isDoom ? 0x22c55e : 0xf97316).setDepth(999);
        bolt.setStrokeStyle(3, 0xffffff);
        this.projectiles.push({
          sprite: bolt,
          vx: (distX >= 0 ? 1 : -1) * 330,
          startX: bolt.x,
          range: 480,
          dmg: Math.round(e.dmg * 0.8),
          fromPlayer: false
        });
      }
    });

    // HUD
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
