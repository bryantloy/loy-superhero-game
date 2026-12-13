// ============================================================
// B-SQUAD BRAWLERS — PHASER 3 2.5D 4-PLAYER CO-OP ENGINE (v8)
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
    this.localPlayerId = data.localPlayerId || window.NetworkManager.state.playerId;
    this.roster = (data.roster && data.roster.length)
      ? data.roster
      : [{
          playerId: this.localPlayerId,
          isHost: true,
          fighterId: window.GameUI.selection.fighterId || "bennett",
          powers: { ...window.GameUI.selection }
        }];

    this.isOnline = window.NetworkManager.state.mode === "online";
    this.isHost = !this.isOnline || window.NetworkManager.state.isHost;
  }

  preload() {
    window.GAME_CONFIG.FIGHTERS.forEach((f) => {
      if (f.headImg) {
        this.load.image("head_" + f.id, f.headImg);
      }
      if (f.spriteImg) {
        this.load.image("sprite_" + f.id, f.spriteImg);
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
    this.gameEnded = false;
    this.nextEntityId = 1;

    this.players = [];
    this.playerMap = {};
    this.peerInputs = {};
    this.enemies = [];
    this.enemyMap = {};
    this.projectiles = [];
    this.projMap = {};
    this.props = [];
    this.propMap = {};
    this.pickups = [];
    this.pickupMap = {};
    this.activeBoss = null;

    this.drawComicStageBackground();
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 540);

    // Spawn all players in the squad (1 to 4)
    const startYs = [310, 365, 420, 470];
    this.roster.forEach((entry, idx) => {
      const p = this.spawnFighter(
        entry.playerId,
        140 + (idx % 2) * 45,
        startYs[idx % startYs.length],
        entry.fighterId,
        entry.powers
      );
      this.players.push(p);
      this.playerMap[entry.playerId] = p;
    });

    this.localPlayer = this.playerMap[this.localPlayerId] || this.players[0];
    this.cameras.main.startFollow(this.localPlayer.container, true, 0.12, 0.12);

    // Host spawns stage props; Guests sync them from world_state
    if (this.isHost) {
      this.spawnStageProps();
    }

    // Keyboard controls
    this.keys = this.input.keyboard.addKeys({
      up: "W", down: "S", left: "A", right: "D",
      aUp: "UP", aDown: "DOWN", aLeft: "LEFT", aRight: "RIGHT",
      jump: "SPACE", p1: "J", p2: "K", p3: "L", ult: "U"
    });

    this.hudTimer = 0;
    this.syncTimer = 0;
    this.inputTimer = 0;
    this.lastSentButtons = "";

    this.bindNetworkHandlers();
  }

  bindNetworkHandlers() {
    const nm = window.NetworkManager.state;

    // Host receives Guest inputs
    nm.onPeerInput = (payload) => {
      if (!this.isHost || !payload || !payload.playerId) return;
      this.peerInputs[payload.playerId] = payload;
    };

    // Host receives Guest upgrade picks
    nm.onPeerUpgrade = (payload) => {
      if (!this.isHost || !payload || !payload.playerId || !payload.powers) return;
      const p = this.playerMap[payload.playerId];
      if (p) p.powers = { ...payload.powers };
      const rEntry = this.roster.find((r) => r.playerId === payload.playerId);
      if (rEntry) rEntry.powers = { ...payload.powers };
    };

    // Guest receives world state snapshot from Host
    nm.onWorldState = (snap) => {
      if (this.isHost || !snap) return;
      this.applyWorldSnapshot(snap);
    };

    // Guest receives discrete VFX & stage events from Host
    nm.onFxEvent = (fx) => {
      if (this.isHost || !fx) return;
      this.handleFxEvent(fx);
    };
  }

  drawComicStageBackground() {
    const g = this.add.graphics();
    const lvl = this.levelCfg.id;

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

    const orbColor = lvl === 4 ? 0x4ade80 : lvl === 3 ? 0xfef08a : 0xfde68a;
    g.fillStyle(orbColor, 0.2);
    g.fillCircle(320, 62, 52);
    g.fillStyle(orbColor, 0.9);
    g.fillCircle(320, 62, 30);

    g.fillStyle(lvl === 4 ? 0x22c55e : 0xffffff, lvl === 3 ? 0.45 : 0.12);
    for (let cx = 80; cx < WORLD_WIDTH; cx += 280) {
      g.fillEllipse(cx, 50 + (cx % 32), 120, 22);
      g.fillEllipse(cx + 45, 44 + (cx % 32), 85, 18);
    }

    g.fillStyle(0x090d1a, 0.55);
    for (let x = 0; x < WORLD_WIDTH; x += 110) {
      const h = 75 + ((x * 53) % 85);
      g.fillRect(x, LANE_MIN_Y - 14 - h, 96, h);
    }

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

    g.fillStyle(this.levelCfg.accentColor, 1);
    g.fillRect(0, LANE_MIN_Y - 18, WORLD_WIDTH, 10);
    g.lineStyle(3, 0x000000, 1);
    g.lineBetween(0, LANE_MIN_Y - 18, WORLD_WIDTH, LANE_MIN_Y - 18);
    g.lineBetween(0, LANE_MIN_Y - 8, WORLD_WIDTH, LANE_MIN_Y - 8);

    g.fillStyle(this.levelCfg.streetColor, 1);
    g.fillRect(0, LANE_MIN_Y - 8, WORLD_WIDTH, 548 - LANE_MIN_Y);
    g.fillStyle(0x000000, 0.14);
    g.fillRect(0, LANE_MAX_Y - 22, WORLD_WIDTH, 60);

    g.fillStyle(lvl === 3 ? 0xfacc15 : 0xffffff, lvl === 3 ? 0.45 : 0.2);
    for (let x = 25; x < WORLD_WIDTH; x += 120) {
      g.fillRoundedRect(x, (LANE_MIN_Y + LANE_MAX_Y) / 2 - 4, 62, 8, 3);
    }

    g.lineStyle(2, 0x000000, 0.16);
    for (let x = 0; x < WORLD_WIDTH; x += 160) {
      g.lineBetween(x, LANE_MIN_Y - 8, x - 45, 540);
    }

    g.setDepth(-100);
  }

  // ============================================================
  // PROPS & PICKUPS
  // ============================================================
  createPropEntity(id, x, y, kind, drop) {
    const container = this.add.container(x, y);
    const shadow = this.add.ellipse(0, 20, 44, 14, 0x000000, 0.42);
    container.add(shadow);

    const gfx = this.add.graphics();
    gfx.lineStyle(3, 0x000000, 1);

    if (kind === "barrel") {
      gfx.fillStyle(0xdc2626, 1);
      gfx.fillRoundedRect(-18, -28, 36, 46, 8);
      gfx.strokeRoundedRect(-18, -28, 36, 46, 8);
      gfx.fillStyle(0xfacc15, 1);
      gfx.fillRect(-18, -10, 36, 10);
      gfx.strokeRect(-18, -10, 36, 10);
      gfx.fillStyle(0x000000, 1);
      gfx.fillTriangle(0, -18, -7, -6, 7, -6);
    } else {
      const lvl = this.levelCfg.id;
      const fillCol = lvl === 1 ? 0xb45309 : lvl === 2 ? 0x0284c7 : lvl === 3 ? 0x475569 : 0x166534;
      const trimCol = lvl === 1 ? 0xd97706 : lvl === 2 ? 0x38bdf8 : lvl === 3 ? 0xfacc15 : 0x4ade80;

      gfx.fillStyle(fillCol, 1);
      gfx.fillRoundedRect(-20, -24, 40, 40, 5);
      gfx.strokeRoundedRect(-20, -24, 40, 40, 5);
      gfx.lineStyle(3, trimCol, 1);
      gfx.strokeRect(-15, -19, 30, 30);
      gfx.lineBetween(-15, -19, 15, 11);
      gfx.lineBetween(15, -19, -15, 11);
      if (drop === "health") {
        gfx.fillStyle(0xffffff, 0.9);
        gfx.fillRect(-6, -7, 12, 4);
        gfx.fillRect(-2, -11, 4, 12);
      }
    }

    container.add(gfx);
    container.setDepth(y);

    const prop = {
      id,
      container,
      gfx,
      kind,
      drop,
      hp: kind === "barrel" ? 20 : 35,
      maxHp: kind === "barrel" ? 20 : 35
    };
    this.props.push(prop);
    this.propMap[id] = prop;
    return prop;
  }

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
      this.createPropEntity("prop_" + (this.nextEntityId++), s.x, s.y, s.kind, s.drop);
    });
  }

  damageProp(prop, dmg, attacker) {
    prop.hp -= dmg;
    this.tweens.add({ targets: prop.container, x: prop.container.x + 5, duration: 45, yoyo: true, repeat: 1 });

    if (prop.hp <= 0) {
      const px = prop.container.x;
      const py = prop.container.y;
      this.playPropBreakFx(px, py, prop.kind, prop.drop);

      if (this.isOnline && this.isHost) {
        window.NetworkManager.broadcastFx({ type: "prop_break", x: px, y: py, kind: prop.kind, drop: prop.drop });
      }

      if (prop.drop === "boom") {
        this.enemies.forEach((e) => {
          if (Phaser.Math.Distance.Between(px, py, e.container.x, e.container.y) < 165) {
            this.damageEnemy(e, 45, 110, 500, attacker || this.localPlayer);
          }
        });
      } else {
        this.createPickupEntity("pk_" + (this.nextEntityId++), px, py, prop.drop);
      }

      prop.container.destroy();
      delete this.propMap[prop.id];
      this.props = this.props.filter((p) => p !== prop);
    }
  }

  playPropBreakFx(px, py, kind, drop) {
    const debrisCol = kind === "barrel" ? 0xf97316 : 0xd97706;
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
    if (drop === "boom") {
      this.cameras.main.shake(260, 0.014);
      this.spawnComicCallout(px, py - 50, "BOOM!", "#f97316");
      const blast = this.add.circle(px, py - 10, 26, 0xf97316, 0.85).setDepth(1050);
      blast.setStrokeStyle(5, 0xfef08a);
      this.tweens.add({ targets: blast, scale: 4.2, alpha: 0, duration: 320, onComplete: () => blast.destroy() });
    } else {
      this.spawnComicCallout(px, py - 42, "SMASH!", "#ffd400");
    }
  }

  createPickupEntity(id, x, y, kind) {
    const container = this.add.container(x, y);
    const gfx = this.add.graphics();
    gfx.lineStyle(2.5, 0x000000, 1);

    if (kind === "health") {
      gfx.fillStyle(0xffffff, 1);
      gfx.fillRoundedRect(-14, -12, 28, 22, 5);
      gfx.strokeRoundedRect(-14, -12, 28, 22, 5);
      gfx.fillStyle(0x22c55e, 1);
      gfx.fillRect(-8, -3, 16, 5);
      gfx.fillRect(-2.5, -8, 5, 15);
    } else {
      gfx.fillStyle(0xfacc15, 1);
      gfx.fillCircle(0, -2, 13);
      gfx.strokeCircle(0, -2, 13);
      gfx.fillStyle(0xffffff, 0.9);
      gfx.fillTriangle(-2, -10, 5, -2, -1, -2);
      gfx.fillTriangle(2, 7, -5, -1, 1, -1);
    }

    container.add(gfx);
    container.setDepth(y);
    this.tweens.add({ targets: gfx, y: -7, duration: 550, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    const pk = { id, container, kind };
    this.pickups.push(pk);
    this.pickupMap[id] = pk;
    return pk;
  }

  // ============================================================
  // FIGHTERS & ENEMIES
  // ============================================================
  spawnFighter(playerId, x, y, fighterId, powers) {
    const cfg = window.GAME_CONFIG.FIGHTERS.find((f) => f.id === fighterId) || window.GAME_CONFIG.FIGHTERS[0];
    const isHulk = cfg.id === "hulk";
    const hasCape = ["superman", "thor", "batman"].includes(cfg.id);
    const scale = isHulk ? 1.18 : 1.0;

    const container = this.add.container(x, y);

    const shadow = this.add.ellipse(0, 28, 48 * scale, 15, 0x000000, 0.48);
    container.add(shadow);

    // Revive ring (only visible when downed in co-op)
    const reviveRing = this.add.circle(0, 12, 34, 0x22c55e, 0.25).setStrokeStyle(3, 0x4ade80);
    reviveRing.setVisible(false);
    container.add(reviveRing);

    const bodyGroup = this.add.container(0, 0);
    bodyGroup.setScale(scale);

    const spriteKey = "sprite_" + cfg.id;
    let heroSprite = null;
    let cape = null;
    let legL = null;
    let legR = null;
    let arm = null;

    if (this.textures.exists(spriteKey)) {
      heroSprite = this.add.image(0, 26, spriteKey).setOrigin(0.5, 0.96);
      const desiredH = cfg.id === "bryant" ? 124 : (cfg.id === "brooks" ? 108 : 116);
      const ratio = heroSprite.width / heroSprite.height;
      heroSprite.setDisplaySize(Math.round(desiredH * ratio), desiredH);
      bodyGroup.add(heroSprite);
    } else {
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

    legL = this.add.graphics();
    legL.lineStyle(3, 0x000000, 1);
    legL.fillStyle(cfg.suitColor, 1);
    legL.fillRoundedRect(-6, 0, 12, 16, 4);
    legL.strokeRoundedRect(-6, 0, 12, 16, 4);
    legL.fillStyle(cfg.accentColor, 1);
    legL.fillRoundedRect(-6, 10, 13, 10, 3);
    legL.strokeRoundedRect(-6, 10, 13, 10, 3);
    legL.setPosition(-7, 10);
    bodyGroup.add(legL);

    legR = this.add.graphics();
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

    arm = this.add.graphics();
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

    }

    const isMe = playerId === this.localPlayerId;
    const tagY = heroSprite ? -104 : -72;
    const tag = this.add.text(0, tagY, cfg.name.toUpperCase(), {
      fontFamily: "Impact, sans-serif",
      fontSize: "13px",
      color: isMe ? "#ffd400" : "#7dd3fc",
      stroke: "#000000",
      strokeThickness: 4
    }).setOrigin(0.5);
    bodyGroup.add(tag);

    container.add(bodyGroup);

    return {
      playerId,
      cfg,
      name: cfg.name,
      container,
      bodyGroup,
      heroSprite,
      reviveRing,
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
      downed: false,
      revProg: 0,
      powers: { ...powers },
      cooldowns: { slot1: 0, slot2: 0, slot3: 0 },
      invulnUntil: 0,
      targetX: x,
      targetY: y
    };
  }

  createEnemyEntity(id, x, y, kind, bossCfg) {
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
      if (isBoss && bossCfg.name && bossCfg.name.includes("RHINO")) {
        body.fillStyle(0xe2e8f0, 1);
        body.fillTriangle(8 * scale, -32 * scale, 26 * scale, -44 * scale, 12 * scale, -22 * scale);
        body.strokeTriangle(8 * scale, -32 * scale, 26 * scale, -44 * scale, 12 * scale, -22 * scale);
      }
      body.fillStyle(0xff1e42, 1);
      body.fillRect(-9 * scale, -35 * scale, 7 * scale, 4 * scale);
      body.fillRect(2 * scale, -35 * scale, 7 * scale, 4 * scale);
    }

    container.add(body);

    const hpMult = 1 + (this.players.length - 1) * 0.45;
    const baseHp = isBoss ? bossCfg.hp : (kind === "doombot" ? 85 : kind === "trooper" ? 70 : kind === "mutant" ? 75 : 55);
    const maxHp = Math.round(baseHp * hpMult);

    const enemy = {
      id,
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
      hoverPhase: Math.random() * 6,
      targetX: x,
      targetY: y
    };

    this.enemies.push(enemy);
    this.enemyMap[id] = enemy;
    if (isBoss) this.activeBoss = enemy;
    return enemy;
  }

  triggerWave(wave) {
    this.waveActive = true;
    this.waveLockedX = wave.lockX;
    const spawnBaseX = wave.lockX + 460;

    if (wave.enemies) {
      wave.enemies.forEach((group) => {
        const extra = this.players.length >= 3 ? 1 : 0;
        for (let i = 0; i < group.count + extra; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const sx = Phaser.Math.Clamp(
            side > 0 ? spawnBaseX + i * 38 : Math.max(60, wave.lockX - 460 - i * 32),
            60,
            WORLD_WIDTH - 60
          );
          const sy = Phaser.Math.Between(LANE_MIN_Y + 20, LANE_MAX_Y - 20);
          this.createEnemyEntity("en_" + (this.nextEntityId++), sx, sy, group.kind, null);
        }
      });
    }

    if (wave.boss) {
      this.createEnemyEntity("boss_" + (this.nextEntityId++), Math.min(WORLD_WIDTH - 90, wave.lockX + 400), 370, "boss", wave.boss);
      this.cameras.main.shake(260, 0.01);
      this.emitCallout(wave.lockX + 180, 230, wave.boss.name + "!", "#ff4d6d");
    }
  }

  emitCallout(x, y, text, color) {
    this.spawnComicCallout(x, y, text, color);
    if (this.isOnline && this.isHost) {
      window.NetworkManager.broadcastFx({ type: "callout", x: Math.round(x), y: Math.round(y), text, color });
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

  createProjectileVisual(pwrId, color, fromPlayer) {
    const proj = this.add.graphics();
    if (!fromPlayer) {
      proj.lineStyle(3, 0xffffff, 1);
      proj.fillStyle(color, 1);
      proj.fillCircle(0, 0, 11);
      proj.strokeCircle(0, 0, 11);
      return proj;
    }
    if (pwrId === "shield") {
      proj.lineStyle(2, 0x000000, 1);
      proj.fillStyle(0xdc2626, 1); proj.fillCircle(0, 0, 12); proj.strokeCircle(0, 0, 12);
      proj.fillStyle(0xffffff, 1); proj.fillCircle(0, 0, 7);
      proj.fillStyle(0x1d4ed8, 1); proj.fillCircle(0, 0, 4);
    } else if (pwrId === "cards") {
      proj.lineStyle(2, 0x000000, 1);
      proj.fillStyle(0xf472b6, 1); proj.fillRoundedRect(-9, -6, 18, 12, 2); proj.strokeRoundedRect(-9, -6, 18, 12, 2);
    } else if (pwrId === "batarang") {
      proj.lineStyle(2, 0x000000, 1);
      proj.fillStyle(0xfacc15, 1); proj.fillTriangle(-12, -5, 12, -5, 0, 7); proj.strokeTriangle(-12, -5, 12, -5, 0, 7);
    } else if (pwrId === "optic") {
      proj.fillStyle(0xff0033, 0.45); proj.fillRoundedRect(-22, -7, 44, 14, 5);
      proj.fillStyle(0xffffff, 0.95); proj.fillRoundedRect(-18, -3, 36, 6, 3);
    } else {
      proj.lineStyle(2, 0x000000, 1);
      proj.fillStyle(color, 1); proj.fillCircle(0, 0, 10); proj.strokeCircle(0, 0, 10);
      proj.fillStyle(0xffffff, 0.8); proj.fillCircle(0, 0, 4);
    }
    return proj;
  }

  firePower(p, slotKey, time) {
    if (p.downed) return;
    const isUlt = slotKey === "ult";
    const powerId = isUlt ? p.powers.slot4Ultimate : p.powers[slotKey];
    if (!powerId) return;

    if (isUlt) {
      if (p.ultCharge < 100) return;
      const ult = window.GAME_CONFIG.ULTIMATE_POWERS.find((u) => u.id === powerId);
      if (!ult) return;
      p.ultCharge = 0;
      this.executeUltimate(p, ult);
      return;
    }

    if (time < (p.cooldowns[slotKey] || 0)) return;
    const pwr = window.GAME_CONFIG.EASY_POWERS.find((x) => x.id === powerId);
    if (!pwr) return;
    p.cooldowns[slotKey] = time + pwr.cd;

    this.tweens.add({ targets: p.bodyGroup, x: p.facing * 14, duration: 75, yoyo: true });
    if (p.arm) {
      this.tweens.add({ targets: p.arm, x: 20, duration: 75, yoyo: true });
    } else if (p.heroSprite) {
      this.tweens.add({ targets: p.heroSprite, angle: p.facing * 7, duration: 75, yoyo: true });
    }

    if (pwr.type === "melee" || pwr.type === "dash_melee") {
      if (pwr.type === "dash_melee") {
        p.container.x = Phaser.Math.Clamp(p.container.x + p.facing * 60, 40, WORLD_WIDTH - 40);
      }
      this.playSlashFx(p.container.x + p.facing * 38, p.container.y - 16, p.facing, pwr.color);
      if (this.isOnline && this.isHost) {
        window.NetworkManager.broadcastFx({
          type: "slash", x: Math.round(p.container.x + p.facing * 38), y: Math.round(p.container.y - 16), facing: p.facing, color: pwr.color
        });
      }

      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -22 && dx < pwr.range && dy < 48) {
          this.damageEnemy(e, pwr.dmg, pwr.knockback || 34, pwr.stun || 0, p);
        }
      });

      [...this.props].forEach((pr) => {
        const dx = (pr.container.x - p.container.x) * p.facing;
        const dy = Math.abs(pr.container.y - p.container.y);
        if (dx > -22 && dx < pwr.range + 10 && dy < 48) {
          this.damageProp(pr, pwr.dmg, p);
        }
      });
    } else if (pwr.type === "projectile") {
      const proj = this.createProjectileVisual(pwr.id, pwr.color, true);
      proj.setPosition(p.container.x + p.facing * 28, p.container.y - 22);
      proj.setDepth(999);
      const pid = "pr_" + (this.nextEntityId++);
      const prObj = {
        id: pid,
        sprite: proj,
        owner: p,
        pwrId: pwr.id,
        color: pwr.color,
        vx: p.facing * (pwr.id === "optic" ? 640 : 540),
        startX: proj.x,
        range: pwr.range,
        dmg: pwr.dmg,
        stun: pwr.stun || 0,
        spin: ["shield", "batarang", "cards"].includes(pwr.id),
        pierce: Boolean(pwr.pierce),
        hitTargets: new Set(),
        fromPlayer: true
      };
      this.projectiles.push(prObj);
      this.projMap[pid] = prObj;
    }
  }

  playSlashFx(x, y, facing, color) {
    const slash = this.add.graphics();
    slash.lineStyle(5, color, 1);
    slash.beginPath();
    slash.arc(0, 0, 32, -0.9, 0.9);
    slash.strokePath();
    slash.setPosition(x, y);
    slash.scaleX = facing;
    slash.setDepth(999);
    this.tweens.add({ targets: slash, scaleX: facing * 1.4, scaleY: 1.4, alpha: 0, duration: 160, onComplete: () => slash.destroy() });
  }

  playUltFx(x, y, facing, ultType, color, name) {
    this.cameras.main.shake(420, 0.018);
    this.cameras.main.flash(220, 255, 235, 140);
    this.spawnComicCallout(x, y - 95, name + "!", "#ffd400");

    if (ultType === "beam") {
      const outer = this.add.rectangle(x + facing * 270, y - 24, 540, 54, color, 0.85).setDepth(1000);
      const core = this.add.rectangle(x + facing * 270, y - 24, 540, 20, 0xffffff, 0.95).setDepth(1001);
      this.tweens.add({ targets: [outer, core], scaleY: 0.05, alpha: 0, duration: 460, onComplete: () => { outer.destroy(); core.destroy(); } });
    } else {
      const ring = this.add.circle(x, y, 40, color, 0.7).setDepth(1000);
      ring.setStrokeStyle(6, 0xffffff);
      this.tweens.add({ targets: ring, scale: 8.5, alpha: 0, duration: 480, onComplete: () => ring.destroy() });
    }
  }

  executeUltimate(p, ult) {
    this.playUltFx(p.container.x, p.container.y, p.facing, ult.type, ult.color, ult.name);
    if (this.isOnline && this.isHost) {
      window.NetworkManager.broadcastFx({
        type: "ult", x: Math.round(p.container.x), y: Math.round(p.container.y), facing: p.facing, ultType: ult.type, color: ult.color, name: ult.name
      });
    }

    if (ult.type === "beam") {
      this.enemies.forEach((e) => {
        const dx = (e.container.x - p.container.x) * p.facing;
        const dy = Math.abs(e.container.y - p.container.y);
        if (dx > -30 && dx < 560 && dy < 90) this.damageEnemy(e, ult.dmg, 130, 650, p);
      });
      [...this.props].forEach((pr) => {
        const dx = (pr.container.x - p.container.x) * p.facing;
        const dy = Math.abs(pr.container.y - p.container.y);
        if (dx > -30 && dx < 560 && dy < 90) this.damageProp(pr, ult.dmg, p);
      });
    } else {
      this.enemies.forEach((e) => {
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, e.container.x, e.container.y) < 360) {
          this.damageEnemy(e, ult.dmg, 120, 750, p);
        }
      });
      [...this.props].forEach((pr) => {
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, pr.container.x, pr.container.y) < 360) {
          this.damageProp(pr, ult.dmg, p);
        }
      });
    }
  }

  damageEnemy(enemy, dmg, knockback, stunMs, attacker) {
    enemy.hp -= dmg;
    const dir = attacker ? attacker.facing : 1;
    enemy.container.x = Phaser.Math.Clamp(enemy.container.x + dir * knockback * 0.4, 40, WORLD_WIDTH - 40);
    if (stunMs) enemy.stunUntil = this.time.now + stunMs;

    if (attacker) {
      attacker.ultCharge = Math.min(100, attacker.ultCharge + 9);
    }

    this.tweens.add({ targets: enemy.container, alpha: 0.35, duration: 60, yoyo: true });

    const spark = this.add.star(enemy.container.x, enemy.container.y - 20, 5, 8, 22, 0xfef08a).setDepth(1150);
    this.tweens.add({ targets: spark, scale: 1.4, alpha: 0, duration: 180, onComplete: () => spark.destroy() });

    const label = dmg >= 30 ? COMIC_WORDS[Math.floor(Math.random() * COMIC_WORDS.length)] : "-" + dmg;
    this.emitCallout(enemy.container.x, enemy.container.y - 56, label, dmg >= 30 ? "#ff3b5c" : "#ffd400");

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
      delete this.enemyMap[enemy.id];
      this.enemies = this.enemies.filter((e) => e !== enemy);
      if (enemy.isBoss) this.activeBoss = null;
    }
  }

  damagePlayer(p, amount, time) {
    if (p.downed || time < p.invulnUntil) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnUntil = time + 650;
    if (p === this.localPlayer) this.cameras.main.shake(120, 0.008);
    this.tweens.add({ targets: p.bodyGroup, alpha: 0.3, duration: 90, yoyo: true, repeat: 3 });

    if (p.hp <= 0) {
      if (this.players.length > 1) {
        // Co-op Downed state (teammates can revive!)
        p.downed = true;
        p.revProg = 0;
        p.bodyGroup.setAngle(-90);
        p.bodyGroup.setAlpha(0.65);
        p.reviveRing.setVisible(true);
        this.emitCallout(p.container.x, p.container.y - 60, "HELP!", "#ff4d6d");

        // Check if entire squad is down
        if (this.players.every((pl) => pl.downed)) {
          this.triggerGameEnd(false);
        }
      } else {
        this.triggerGameEnd(false);
      }
    }
  }

  triggerGameEnd(victory) {
    if (this.gameEnded) return;
    this.gameEnded = true;
    if (this.isOnline && this.isHost) {
      window.NetworkManager.broadcastFx({ type: "game_over", victory });
    }
    this.scene.pause();
    window.GameUI.showEndScreen(victory);
  }

  // ============================================================
  // MAIN GAME LOOP (HOST SIMULATES, GUEST INTERPOLATES)
  // ============================================================
  getLocalInputPacket() {
    const uiInput = window.GameUI.input;
    let dx = uiInput.dx;
    let dy = uiInput.dy;
    if (this.keys.left.isDown || this.keys.aLeft.isDown) dx = -1;
    if (this.keys.right.isDown || this.keys.aRight.isDown) dx = 1;
    if (this.keys.up.isDown || this.keys.aUp.isDown) dy = -1;
    if (this.keys.down.isDown || this.keys.aDown.isDown) dy = 1;
    return {
      dx: Math.round(dx * 100) / 100,
      dy: Math.round(dy * 100) / 100,
      jump: Boolean(uiInput.jump || this.keys.jump.isDown),
      p1: Boolean(uiInput.p1 || this.keys.p1.isDown),
      p2: Boolean(uiInput.p2 || this.keys.p2.isDown),
      p3: Boolean(uiInput.p3 || this.keys.p3.isDown),
      ult: Boolean(uiInput.ult || this.keys.ult.isDown)
    };
  }

  update(time, delta) {
    const dt = delta / 1000;
    const localInp = this.getLocalInputPacket();

    if (!this.isHost) {
      this.updateGuest(localInp, delta, dt);
      return;
    }

    // ---- HOST AUTHORITATIVE SIMULATION ----
    const minX = this.waveActive ? Math.max(40, this.waveLockedX - 500) : 40;
    const maxX = this.waveActive ? Math.min(WORLD_WIDTH - 40, this.waveLockedX + 520) : WORLD_WIDTH - 40;

    let maxAliveX = 0;

    this.players.forEach((p) => {
      const inp = (p.playerId === this.localPlayerId)
        ? localInp
        : (this.peerInputs[p.playerId] || { dx: 0, dy: 0, jump: false, p1: false, p2: false, p3: false, ult: false });

      if (p.downed) {
        p.container.setDepth(p.container.y);
        // Check if any alive teammate is standing near to revive
        const helper = this.players.find(
          (other) => !other.downed && other !== p &&
          Phaser.Math.Distance.Between(other.container.x, other.container.y, p.container.x, p.container.y) < 62
        );
        if (helper) {
          p.revProg += dt * 68;
          p.reviveRing.setScale(1 + Math.sin(time * 0.02) * 0.12);
          if (p.revProg >= 100) {
            p.downed = false;
            p.revProg = 0;
            p.hp = Math.round(p.maxHp * 0.55);
            p.invulnUntil = time + 1200;
            p.bodyGroup.setAngle(0);
            p.bodyGroup.setAlpha(1);
            p.reviveRing.setVisible(false);
            this.emitCallout(p.container.x, p.container.y - 70, "REVIVED!", "#4ade80");
          }
        } else {
          p.revProg = Math.max(0, p.revProg - dt * 25);
        }
        return;
      }

      const speed = 240;
      const moving = Math.hypot(inp.dx, inp.dy) > 0.12;
      if (Math.abs(inp.dx) > 0.1) p.facing = inp.dx > 0 ? 1 : -1;
      p.bodyGroup.scaleX = p.facing * (p.cfg.id === "hulk" ? 1.18 : 1.0);

      if (moving && p.z === 0) {
        p.walkPhase += dt * 14;
        if (p.legL && p.legR) {
          p.legL.y = 10 + Math.sin(p.walkPhase) * 4;
          p.legR.y = 10 - Math.sin(p.walkPhase) * 4;
          p.bodyGroup.y = -Math.abs(Math.sin(p.walkPhase)) * 3;
        } else if (p.heroSprite) {
          p.bodyGroup.y = -Math.abs(Math.sin(p.walkPhase)) * 6;
          p.heroSprite.angle = Math.sin(p.walkPhase) * 4;
        }
      } else if (p.z === 0) {
        if (p.legL && p.legR) {
          p.legL.y = 10;
          p.legR.y = 10;
        } else if (p.heroSprite) {
          p.heroSprite.angle = 0;
        }
        p.bodyGroup.y = 0;
      }

      p.container.x = Phaser.Math.Clamp(p.container.x + inp.dx * speed * dt, minX, maxX);
      p.container.y = Phaser.Math.Clamp(p.container.y + inp.dy * speed * 0.8 * dt, LANE_MIN_Y, LANE_MAX_Y);
      p.container.setDepth(p.container.y);
      if (p.container.x > maxAliveX) maxAliveX = p.container.x;

      if (inp.jump && p.z === 0) p.vz = 430;
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= 1220 * dt;
        if (p.z <= 0) { p.z = 0; p.vz = 0; }
        p.bodyGroup.y = -p.z;
      }

      if (inp.p1) this.firePower(p, "slot1", time);
      if (inp.p2) this.firePower(p, "slot2", time);
      if (inp.p3) this.firePower(p, "slot3", time);
      if (inp.ult) this.firePower(p, "ult", time);

      // Collect Pickups
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        if (Phaser.Math.Distance.Between(p.container.x, p.container.y, pk.container.x, pk.container.y) < 42) {
          if (pk.kind === "health") {
            p.hp = Math.min(p.maxHp, p.hp + 40);
            this.emitCallout(p.container.x, p.container.y - 75, "+40 HP!", "#4ade80");
          } else {
            p.ultCharge = Math.min(100, p.ultCharge + 35);
            this.emitCallout(p.container.x, p.container.y - 75, "+35% ULT!", "#facc15");
          }
          pk.container.destroy();
          delete this.pickupMap[pk.id];
          this.pickups.splice(i, 1);
        }
      }
    });

    // Trigger wave when leading player crosses threshold
    const currentWave = this.levelCfg.waves[this.waveIndex];
    if (!this.waveActive && currentWave && maxAliveX >= currentWave.lockX - 60) {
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

    // Projectiles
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
            this.damageEnemy(e, pr.dmg, 24, pr.stun, pr.owner);
            if (!pr.pierce) { hit = true; break; }
          }
        }
        if (!hit) {
          for (const prop of [...this.props]) {
            if (pr.hitTargets && pr.hitTargets.has(prop)) continue;
            if (Math.abs(pr.sprite.x - prop.container.x) < 28 && Math.abs(pr.sprite.y - (prop.container.y - 12)) < 34) {
              if (pr.hitTargets) pr.hitTargets.add(prop);
              this.damageProp(prop, pr.dmg, pr.owner);
              if (!pr.pierce) { hit = true; break; }
            }
          }
        }
      } else {
        for (const p of this.players) {
          if (!p.downed && Math.abs(pr.sprite.x - p.container.x) < 24 && Math.abs(pr.sprite.y - (p.container.y - 20)) < 32 && p.z < 28) {
            this.damagePlayer(p, pr.dmg, time);
            hit = true;
            break;
          }
        }
      }

      if (hit || Math.abs(pr.sprite.x - pr.startX) > pr.range) {
        pr.sprite.destroy();
        delete this.projMap[pr.id];
        this.projectiles.splice(i, 1);
      }
    }

    // Enemies AI (target nearest alive player)
    const alivePlayers = this.players.filter((pl) => !pl.downed);
    this.enemies.forEach((e) => {
      e.container.setDepth(e.container.y);
      if (e.kind === "drone") {
        e.hoverPhase += dt * 5;
        e.body.y = Math.sin(e.hoverPhase) * 6;
      }
      if (time < e.stunUntil || alivePlayers.length === 0) return;

      let target = alivePlayers[0];
      let bestDist = Infinity;
      alivePlayers.forEach((pl) => {
        const d = Phaser.Math.Distance.Between(e.container.x, e.container.y, pl.container.x, pl.container.y);
        if (d < bestDist) { bestDist = d; target = pl; }
      });

      const distX = target.container.x - e.container.x;
      const distY = target.container.y - e.container.y;
      const dist = Math.hypot(distX, distY);

      if (dist > 48) {
        e.container.x += (distX / dist) * e.speed * dt;
        e.container.y += (distY / dist) * e.speed * 0.72 * dt;
      } else if (time > e.attackCd) {
        e.attackCd = time + 1100;
        this.damagePlayer(target, e.dmg, time);
      }

      if (e.isBoss && time > e.shootCd && dist > 110) {
        e.shootCd = time + (e.bossCfg.isDoom ? 1550 : 2300);
        const col = e.bossCfg.isDoom ? 0x22c55e : 0xf97316;
        const bolt = this.createProjectileVisual(null, col, false);
        bolt.setPosition(e.container.x, e.container.y - 24).setDepth(999);
        const pid = "ep_" + (this.nextEntityId++);
        const prObj = {
          id: pid,
          sprite: bolt,
          color: col,
          pwrId: null,
          vx: (distX >= 0 ? 1 : -1) * 330,
          startX: bolt.x,
          range: 480,
          dmg: Math.round(e.dmg * 0.8),
          fromPlayer: false
        };
        this.projectiles.push(prObj);
        this.projMap[pid] = prObj;
      }
    });

    // Broadcast World Snapshot ~15x/sec in Online Mode
    if (this.isOnline) {
      this.syncTimer += delta;
      if (this.syncTimer >= 66) {
        this.syncTimer = 0;
        window.NetworkManager.broadcastWorldState({
          wi: this.waveIndex,
          wa: this.waveActive,
          lc: this.levelCleared,
          pl: this.players.map((p) => ({
            id: p.playerId,
            x: Math.round(p.container.x),
            y: Math.round(p.container.y),
            z: Math.round(p.z),
            f: p.facing,
            hp: p.hp,
            mhp: p.maxHp,
            ult: Math.round(p.ultCharge),
            dn: p.downed
          })),
          en: this.enemies.map((e) => ({
            id: e.id,
            k: e.kind,
            b: e.isBoss,
            bn: e.isBoss ? e.name : null,
            bc: e.isBoss ? e.bossCfg : null,
            x: Math.round(e.container.x),
            y: Math.round(e.container.y),
            hp: e.hp,
            mhp: e.maxHp
          })),
          pr: this.props.map((pr) => ({
            id: pr.id, k: pr.kind, d: pr.drop, x: Math.round(pr.container.x), y: Math.round(pr.container.y)
          })),
          pk: this.pickups.map((pk) => ({
            id: pk.id, k: pk.kind, x: Math.round(pk.container.x), y: Math.round(pk.container.y)
          })),
          pj: this.projectiles.map((pj) => ({
            id: pj.id, x: Math.round(pj.sprite.x), y: Math.round(pj.sprite.y), c: pj.color, pid: pj.pwrId, fp: pj.fromPlayer, r: Math.round(pj.sprite.rotation * 10) / 10
          }))
        });
      }
    }

    this.refreshHUD(delta);
  }

  // ============================================================
  // GUEST SYNC & SMOOTH INTERPOLATION
  // ============================================================
  updateGuest(localInp, delta, dt) {
    // Send inputs ~18x/sec or immediately on button press
    const btnSig = `${localInp.jump}${localInp.p1}${localInp.p2}${localInp.p3}${localInp.ult}`;
    this.inputTimer += delta;
    if (this.inputTimer >= 55 || btnSig !== this.lastSentButtons) {
      this.inputTimer = 0;
      this.lastSentButtons = btnSig;
      window.NetworkManager.sendInput(localInp);
    }

    // Smoothly interpolate players
    this.players.forEach((p) => {
      const oldX = p.container.x;
      const oldY = p.container.y;
      p.container.x = Phaser.Math.Linear(p.container.x, p.targetX, Math.min(1, dt * 16));
      p.container.y = Phaser.Math.Linear(p.container.y, p.targetY, Math.min(1, dt * 16));
      p.container.setDepth(p.container.y);
      p.bodyGroup.scaleX = p.facing * (p.cfg.id === "hulk" ? 1.18 : 1.0);

      const moved = Math.hypot(p.container.x - oldX, p.container.y - oldY) > 0.6;
      if (p.downed) {
        p.bodyGroup.setAngle(-90);
        p.bodyGroup.setAlpha(0.65);
        p.reviveRing.setVisible(true);
      } else {
        p.bodyGroup.setAngle(0);
        p.bodyGroup.setAlpha(1);
        p.reviveRing.setVisible(false);
        if (moved && p.z === 0) {
          p.walkPhase += dt * 14;
          if (p.legL && p.legR) {
            p.legL.y = 10 + Math.sin(p.walkPhase) * 4;
            p.legR.y = 10 - Math.sin(p.walkPhase) * 4;
            p.bodyGroup.y = -Math.abs(Math.sin(p.walkPhase)) * 3;
          } else if (p.heroSprite) {
            p.bodyGroup.y = -Math.abs(Math.sin(p.walkPhase)) * 6;
            p.heroSprite.angle = Math.sin(p.walkPhase) * 4;
          }
        } else {
          if (p.legL && p.legR) {
            p.legL.y = 10;
            p.legR.y = 10;
          } else if (p.heroSprite) {
            p.heroSprite.angle = 0;
          }
          p.bodyGroup.y = -p.z;
        }
      }
    });

    // Smoothly interpolate enemies
    this.enemies.forEach((e) => {
      e.container.x = Phaser.Math.Linear(e.container.x, e.targetX, Math.min(1, dt * 15));
      e.container.y = Phaser.Math.Linear(e.container.y, e.targetY, Math.min(1, dt * 15));
      e.container.setDepth(e.container.y);
      if (e.kind === "drone") {
        e.hoverPhase += dt * 5;
        e.body.y = Math.sin(e.hoverPhase) * 6;
      }
    });

    // Smoothly interpolate projectiles
    this.projectiles.forEach((pj) => {
      pj.sprite.x = Phaser.Math.Linear(pj.sprite.x, pj.targetX, Math.min(1, dt * 22));
      pj.sprite.y = Phaser.Math.Linear(pj.sprite.y, pj.targetY, Math.min(1, dt * 22));
    });

    this.refreshHUD(delta);
  }

  applyWorldSnapshot(snap) {
    this.waveIndex = snap.wi;
    this.waveActive = snap.wa;
    this.levelCleared = snap.lc;

    // Players
    (snap.pl || []).forEach((sp) => {
      const p = this.playerMap[sp.id];
      if (!p) return;
      p.targetX = sp.x;
      p.targetY = sp.y;
      p.z = sp.z;
      p.facing = sp.f;
      p.hp = sp.hp;
      p.maxHp = sp.mhp;
      p.ultCharge = sp.ult;
      p.downed = sp.dn;
    });

    // Enemies
    const seenEn = new Set();
    this.activeBoss = null;
    (snap.en || []).forEach((se) => {
      seenEn.add(se.id);
      let e = this.enemyMap[se.id];
      if (!e) {
        e = this.createEnemyEntity(se.id, se.x, se.y, se.k, se.b ? se.bc : null);
      }
      e.targetX = se.x;
      e.targetY = se.y;
      e.hp = se.hp;
      e.maxHp = se.mhp;
      if (e.isBoss) this.activeBoss = e;
    });
    this.enemies.slice().forEach((e) => {
      if (!seenEn.has(e.id)) {
        e.container.destroy();
        delete this.enemyMap[e.id];
        this.enemies = this.enemies.filter((x) => x !== e);
      }
    });

    // Props
    const seenPr = new Set();
    (snap.pr || []).forEach((spr) => {
      seenPr.add(spr.id);
      if (!this.propMap[spr.id]) {
        this.createPropEntity(spr.id, spr.x, spr.y, spr.k, spr.d);
      }
    });
    this.props.slice().forEach((pr) => {
      if (!seenPr.has(pr.id)) {
        pr.container.destroy();
        delete this.propMap[pr.id];
        this.props = this.props.filter((x) => x !== pr);
      }
    });

    // Pickups
    const seenPk = new Set();
    (snap.pk || []).forEach((spk) => {
      seenPk.add(spk.id);
      if (!this.pickupMap[spk.id]) {
        this.createPickupEntity(spk.id, spk.x, spk.y, spk.k);
      }
    });
    this.pickups.slice().forEach((pk) => {
      if (!seenPk.has(pk.id)) {
        pk.container.destroy();
        delete this.pickupMap[pk.id];
        this.pickups = this.pickups.filter((x) => x !== pk);
      }
    });

    // Projectiles
    const seenPj = new Set();
    (snap.pj || []).forEach((spj) => {
      seenPj.add(spj.id);
      let pj = this.projMap[spj.id];
      if (!pj) {
        const spr = this.createProjectileVisual(spj.pid, spj.c, spj.fp);
        spr.setPosition(spj.x, spj.y).setDepth(999);
        pj = { id: spj.id, sprite: spr, targetX: spj.x, targetY: spj.y };
        this.projectiles.push(pj);
        this.projMap[spj.id] = pj;
      }
      pj.targetX = spj.x;
      pj.targetY = spj.y;
      pj.sprite.rotation = spj.r || 0;
    });
    this.projectiles.slice().forEach((pj) => {
      if (!seenPj.has(pj.id)) {
        pj.sprite.destroy();
        delete this.projMap[pj.id];
        this.projectiles = this.projectiles.filter((x) => x !== pj);
      }
    });
  }

  handleFxEvent(fx) {
    if (fx.type === "callout") {
      this.spawnComicCallout(fx.x, fx.y, fx.text, fx.color);
    } else if (fx.type === "slash") {
      this.playSlashFx(fx.x, fx.y, fx.facing, fx.color);
    } else if (fx.type === "ult") {
      this.playUltFx(fx.x, fx.y, fx.facing, fx.ultType, fx.color, fx.name);
    } else if (fx.type === "prop_break") {
      this.playPropBreakFx(fx.x, fx.y, fx.kind, fx.drop);
    } else if (fx.type === "level_upgrade") {
      this.scene.pause();
      window.GameUI.showUpgradeModal(fx.unlock, (updatedPowers) => {
        window.NetworkManager.sendUpgrade(updatedPowers);
      });
    } else if (fx.type === "next_level") {
      window.GameUI.hideUpgradeModal();
      this.scene.resume();
      this.scene.restart({
        levelIndex: fx.levelIndex,
        roster: fx.roster,
        localPlayerId: this.localPlayerId
      });
    } else if (fx.type === "game_over") {
      this.scene.pause();
      window.GameUI.showEndScreen(fx.victory);
    }
  }

  refreshHUD(delta) {
    this.hudTimer += delta;
    if (this.hudTimer > 100) {
      this.hudTimer = 0;
      window.GameUI.updateHUD({
        levelName: this.levelCfg.name,
        waveNum: Math.min(this.waveIndex + 1, this.levelCfg.waves.length),
        totalWaves: this.levelCfg.waves.length,
        players: this.players.map((pl) => ({
          playerId: pl.playerId,
          name: pl.name,
          hp: pl.hp,
          maxHp: pl.maxHp,
          ultCharge: pl.ultCharge,
          downed: pl.downed
        })),
        boss: this.activeBoss ? { name: this.activeBoss.name, hp: this.activeBoss.hp, maxHp: this.activeBoss.maxHp } : null,
        showGo: !this.waveActive && !this.levelCleared
      });
    }
  }

  handleLevelCleared() {
    this.levelCleared = true;
    const unlock = this.levelCfg.unlocksAfter;

    if (unlock === "victory") {
      this.triggerGameEnd(true);
      return;
    }

    const goNext = (updatedHostPowers) => {
      // Sync host powers into roster
      const hostEntry = this.roster.find((r) => r.playerId === this.localPlayerId);
      if (hostEntry && updatedHostPowers) hostEntry.powers = { ...updatedHostPowers };

      const nextIdx = this.levelIndex + 1;
      if (this.isOnline && this.isHost) {
        window.NetworkManager.broadcastFx({ type: "next_level", levelIndex: nextIdx, roster: this.roster });
      }
      this.scene.restart({
        levelIndex: nextIdx,
        roster: this.roster,
        localPlayerId: this.localPlayerId
      });
    };

    if (unlock === "slot3" || unlock === "slot4Ultimate") {
      if (this.isOnline && this.isHost) {
        window.NetworkManager.broadcastFx({ type: "level_upgrade", unlock });
      }
      this.scene.pause();
      window.GameUI.showUpgradeModal(unlock, (updatedPowers) => {
        this.scene.resume();
        goNext(updatedPowers);
      });
    } else {
      this.time.delayedCall(900, () => goNext(this.localPlayer.powers));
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
