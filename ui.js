// ============================================================
// B-SQUAD BRAWLERS — LOBBY, UPGRADE OVERLAY & TOUCH CONTROLS
// ============================================================

window.GameUI = (function () {
  const selection = {
    fighterId: "bennett",
    slot1: null,
    slot2: null,
    slot3: null,
    slot4Ultimate: null
  };

  // Shared live input state read by Phaser GameScene
  const input = {
    dx: 0,
    dy: 0,
    jump: false,
    p1: false,
    p2: false,
    p3: false,
    ult: false
  };

  const els = {};

  function init() {
    [
      "lobby-overlay", "lobby-step-mode", "lobby-step-loadout",
      "btn-solo-mode", "btn-host-room", "btn-join-room", "input-room-code",
      "network-status", "display-room-code", "party-roster-chips",
      "fighter-grid", "starter-power-grid", "starter-count",
      "btn-back-mode", "btn-start-game",
      "hud-overlay", "party-bars", "stage-name", "wave-counter", "room-badge",
      "boss-bar-wrap", "boss-name", "boss-bar-fill", "go-arrow",
      "upgrade-overlay", "upgrade-title", "upgrade-subtitle", "upgrade-grid", "btn-confirm-upgrade",
      "end-overlay", "end-title", "end-subtitle", "btn-play-again",
      "joystick-zone", "joystick-base", "joystick-knob",
      "btn-p1", "btn-p2", "btn-p3", "btn-ult", "btn-jump", "rotate-hint"
    ].forEach((id) => { els[id] = document.getElementById(id); });

    // Show Supabase status hint
    if (window.NetworkManager.isSupabaseConfigured()) {
      els["network-status"].textContent = "Online 4-Player Rooms: READY (Supabase connected)";
    } else {
      els["network-status"].textContent = "Solo / Local Test is ready right now! (Add Supabase keys in config.js later for 4-phone rooms)";
    }

    buildFighterGrid();
    buildStarterPowerGrid();
    bindLobbyEvents();
    bindTouchControls();

    // Portrait hint check — only show during active gameplay, NEVER block lobby scrolling!
    const checkOrient = () => {
      const inGame = !els["hud-overlay"].classList.contains("hidden");
      if (inGame && window.innerHeight > window.innerWidth && window.innerWidth < 768) {
        els["rotate-hint"].classList.remove("hidden");
      } else {
        els["rotate-hint"].classList.add("hidden");
      }
    };
    window._checkOrient = checkOrient;
    window.addEventListener("resize", checkOrient);
    checkOrient();
  }

  function buildFighterGrid() {
    els["fighter-grid"].innerHTML = "";
    window.GAME_CONFIG.FIGHTERS.forEach((f) => {
      const chip = document.createElement("div");
      chip.className = "pick-chip" + (f.id === selection.fighterId ? " selected" : "");
      const hex = "#" + f.suitColor.toString(16).padStart(6, "0");
      const avatarHtml = f.headImg
        ? `<img src="${f.headImg}" alt="${f.name}" style="width:42px;height:42px;object-fit:contain;display:block;margin:0 auto 4px;filter:drop-shadow(2px 2px 0 #000);" />`
        : "";
      chip.innerHTML = `${avatarHtml}<span class="chip-title"><span class="chip-dot" style="background:${hex}"></span>${f.name}</span>
        <span class="chip-desc">${f.type === "family" ? "Family Hero" : "Classic Hero"}</span>`;
      chip.onclick = () => {
        selection.fighterId = f.id;
        buildFighterGrid();
        syncProfile();
      };
      els["fighter-grid"].appendChild(chip);
    });
  }

  function buildStarterPowerGrid() {
    els["starter-power-grid"].innerHTML = "";
    const picked = [selection.slot1, selection.slot2].filter(Boolean);
    els["starter-count"].textContent = picked.length;

    window.GAME_CONFIG.EASY_POWERS.forEach((p) => {
      const isSelected = picked.includes(p.id);
      const chip = document.createElement("div");
      chip.className = "pick-chip" + (isSelected ? " selected" : "");
      chip.innerHTML = `<span class="chip-title">${p.name}</span><span class="chip-desc">${p.hero} • ${p.desc}</span>`;
      chip.onclick = () => {
        if (selection.slot1 === p.id) {
          selection.slot1 = selection.slot2;
          selection.slot2 = null;
        } else if (selection.slot2 === p.id) {
          selection.slot2 = null;
        } else if (!selection.slot1) {
          selection.slot1 = p.id;
        } else if (!selection.slot2) {
          selection.slot2 = p.id;
        } else {
          // Replace oldest pick
          selection.slot1 = selection.slot2;
          selection.slot2 = p.id;
        }
        buildStarterPowerGrid();
        updateStartBtn();
        syncProfile();
      };
      els["starter-power-grid"].appendChild(chip);
    });
    updateStartBtn();
  }

  function updateStartBtn() {
    const ready = Boolean(selection.slot1 && selection.slot2);
    els["btn-start-game"].disabled = !ready;
    els["btn-start-game"].textContent = ready
      ? (window.NetworkManager.state.isHost ? "START BRAWL!" : "WAITING FOR HOST...")
      : "FIGHT! (PICK 2 POWERS)";
  }

  function syncProfile() {
    const fighter = window.GAME_CONFIG.FIGHTERS.find((f) => f.id === selection.fighterId);
    window.NetworkManager.updateProfile({
      fighterId: selection.fighterId,
      name: fighter ? fighter.name : "Hero",
      powers: { ...selection }
    });
  }

  function bindLobbyEvents() {
    els["btn-solo-mode"].onclick = () => {
      window.NetworkManager.startSolo();
      enterLoadoutStep("SOLO");
    };

    els["btn-host-room"].onclick = async () => {
      try {
        els["network-status"].textContent = "Creating room...";
        const code = await window.NetworkManager.joinRoom(null, true, { fighterId: selection.fighterId });
        enterLoadoutStep(code);
      } catch (err) {
        els["network-status"].textContent = err.message;
      }
    };

    els["btn-join-room"].onclick = async () => {
      const code = els["input-room-code"].value.trim().toUpperCase();
      if (code.length !== 4) {
        els["network-status"].textContent = "Enter a 4-letter room code first.";
        return;
      }
      try {
        els["network-status"].textContent = "Joining room " + code + "...";
        await window.NetworkManager.joinRoom(code, false, { fighterId: selection.fighterId });
        enterLoadoutStep(code);
      } catch (err) {
        els["network-status"].textContent = err.message;
      }
    };

    els["btn-back-mode"].onclick = () => {
      window.NetworkManager.leaveRoom();
      els["lobby-step-loadout"].classList.add("hidden");
      els["lobby-step-mode"].classList.remove("hidden");
    };

    els["btn-start-game"].onclick = () => {
      if (!selection.slot1 || !selection.slot2) return;
      selection.slot3 = null;
      selection.slot4Ultimate = null;
      const launchPayload = {
        levelIndex: 0,
        localPlayer: {
          playerId: window.NetworkManager.state.playerId,
          fighterId: selection.fighterId,
          powers: { ...selection }
        }
      };
      if (window.NetworkManager.state.mode === "online" && window.NetworkManager.state.isHost) {
        window.NetworkManager.broadcastStart({ levelIndex: 0 });
      }
      startGame(launchPayload);
    };

    els["btn-play-again"].onclick = () => {
      els["end-overlay"].classList.add("hidden");
      els["hud-overlay"].classList.add("hidden");
      els["lobby-overlay"].classList.remove("hidden");
      if (window._checkOrient) window._checkOrient();
      selection.slot3 = null;
      selection.slot4Ultimate = null;
    };

    window.NetworkManager.state.onPeersChanged = (peers) => {
      const names = Object.values(peers).map((p) => p.name || "Hero");
      els["party-roster-chips"].textContent = `SQUAD (${names.length}/4): ` + names.join(", ");
    };

    window.NetworkManager.state.onStartGame = () => {
      startGame({
        levelIndex: 0,
        localPlayer: {
          playerId: window.NetworkManager.state.playerId,
          fighterId: selection.fighterId,
          powers: { ...selection }
        }
      });
    };
  }

  function enterLoadoutStep(code) {
    els["display-room-code"].textContent = code;
    els["room-badge"].textContent = code === "SOLO" ? "SOLO" : "ROOM: " + code;
    els["lobby-step-mode"].classList.add("hidden");
    els["lobby-step-loadout"].classList.remove("hidden");
    updateStartBtn();
  }

  function startGame(payload) {
    els["lobby-overlay"].classList.add("hidden");
    els["hud-overlay"].classList.remove("hidden");
    refreshActionButtons();
    if (window._checkOrient) window._checkOrient();
    if (window.startBrawlerRun) window.startBrawlerRun(payload);
  }

  function refreshActionButtons() {
    const getPower = (id, list) => list.find((p) => p.id === id);
    const p1 = getPower(selection.slot1, window.GAME_CONFIG.EASY_POWERS);
    const p2 = getPower(selection.slot2, window.GAME_CONFIG.EASY_POWERS);
    const p3 = getPower(selection.slot3, window.GAME_CONFIG.EASY_POWERS);
    const ult = getPower(selection.slot4Ultimate, window.GAME_CONFIG.ULTIMATE_POWERS);

    els["btn-p1"].querySelector(".btn-label").textContent = p1 ? p1.name.split(" ")[0] : "PWR 1";
    els["btn-p2"].querySelector(".btn-label").textContent = p2 ? p2.name.split(" ")[0] : "PWR 2";

    if (p3) {
      els["btn-p3"].classList.remove("locked");
      els["btn-p3"].querySelector(".btn-label").textContent = p3.name.split(" ")[0];
      els["btn-p3"].querySelector(".btn-sub").textContent = "L";
    } else {
      els["btn-p3"].classList.add("locked");
      els["btn-p3"].querySelector(".btn-label").textContent = "PWR 3";
      els["btn-p3"].querySelector(".btn-sub").textContent = "LVL 2";
    }

    if (ult) {
      els["btn-ult"].classList.remove("locked");
      els["btn-ult"].querySelector(".btn-label").textContent = "ULT!";
      els["btn-ult"].querySelector(".btn-sub").textContent = "U";
    } else {
      els["btn-ult"].classList.add("locked");
      els["btn-ult"].querySelector(".btn-label").textContent = "ULT";
      els["btn-ult"].querySelector(".btn-sub").textContent = "LVL 3";
    }
  }

  function showUpgradeModal(unlockSlot, onComplete) {
    let chosenId = null;
    const isUlt = unlockSlot === "slot4Ultimate";
    const pool = isUlt
      ? window.GAME_CONFIG.ULTIMATE_POWERS
      : window.GAME_CONFIG.EASY_POWERS.filter((p) => p.id !== selection.slot1 && p.id !== selection.slot2);

    els["upgrade-title"].textContent = isUlt
      ? "LEVEL 2 CLEARED! UNLOCK YOUR ULTIMATE!"
      : "LEVEL 1 CLEARED! UNLOCK POWER #3!";
    els["upgrade-subtitle"].textContent = isUlt
      ? "Pick your Slot 4 screen-clearing Special Power:"
      : "Pick a 3rd Easy Power to add to your loadout:";

    els["upgrade-grid"].innerHTML = "";
    els["btn-confirm-upgrade"].disabled = true;

    pool.forEach((p) => {
      const chip = document.createElement("div");
      chip.className = "pick-chip";
      chip.innerHTML = `<span class="chip-title">${p.name}</span><span class="chip-desc">${p.hero} • ${p.desc}</span>`;
      chip.onclick = () => {
        chosenId = p.id;
        Array.from(els["upgrade-grid"].children).forEach((c) => c.classList.remove("selected"));
        chip.classList.add("selected");
        els["btn-confirm-upgrade"].disabled = false;
      };
      els["upgrade-grid"].appendChild(chip);
    });

    els["btn-confirm-upgrade"].onclick = () => {
      if (!chosenId) return;
      if (isUlt) selection.slot4Ultimate = chosenId;
      else selection.slot3 = chosenId;
      els["upgrade-overlay"].classList.add("hidden");
      refreshActionButtons();
      onComplete({ ...selection });
    };

    els["upgrade-overlay"].classList.remove("hidden");
  }

  function updateHUD(data) {
    els["stage-name"].textContent = data.levelName;
    els["wave-counter"].textContent = `WAVE ${data.waveNum} / ${data.totalWaves}`;

    // Party Bars
    els["party-bars"].innerHTML = data.players.map((pl) => {
      const hpPct = Math.max(0, Math.round((pl.hp / pl.maxHp) * 100));
      const ultPct = Math.min(100, Math.round(pl.ultCharge));
      return `<div class="player-hud-card">
        <div class="player-hud-name"><span>${pl.name}</span><span>${pl.hp} HP</span></div>
        <div class="bar-bg"><div class="hp-fill" style="width:${hpPct}%"></div></div>
        <div class="bar-bg"><div class="ult-fill" style="width:${ultPct}%"></div></div>
      </div>`;
    }).join("");

    // Ult button glow
    const me = data.players[0];
    if (me && selection.slot4Ultimate && me.ultCharge >= 100) {
      els["btn-ult"].classList.add("ready");
    } else {
      els["btn-ult"].classList.remove("ready");
    }

    // Boss bar
    if (data.boss) {
      els["boss-bar-wrap"].classList.remove("hidden");
      els["boss-name"].textContent = data.boss.name;
      els["boss-bar-fill"].style.width = Math.max(0, (data.boss.hp / data.boss.maxHp) * 100) + "%";
    } else {
      els["boss-bar-wrap"].classList.add("hidden");
    }

    // GO arrow
    if (data.showGo) els["go-arrow"].classList.remove("hidden");
    else els["go-arrow"].classList.add("hidden");
  }

  function showEndScreen(victory) {
    els["end-title"].textContent = victory ? "VICTORY! DOOM DEFEATED!" : "KNOCKED OUT!";
    els["end-subtitle"].textContent = victory
      ? "The B-Squad saved the universe! Ready to draft new powers?"
      : "Shake it off and jump back into the fight!";
    els["end-overlay"].classList.remove("hidden");
  }

  function bindTouchControls() {
    const zone = els["joystick-zone"];
    const knob = els["joystick-knob"];
    let activeTouchId = null;
    const maxDist = 38;

    const updateStick = (clientX, clientY) => {
      const rect = els["joystick-base"].getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      input.dx = dx / maxDist;
      input.dy = dy / maxDist;
    };

    const resetStick = () => {
      activeTouchId = null;
      knob.style.transform = "translate(-50%, -50%)";
      input.dx = 0;
      input.dy = 0;
    };

    zone.addEventListener("pointerdown", (e) => {
      activeTouchId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId === activeTouchId) updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener("pointerup", (e) => { if (e.pointerId === activeTouchId) resetStick(); });
    zone.addEventListener("pointercancel", resetStick);

    // Action buttons
    [["btn-p1", "p1"], ["btn-p2", "p2"], ["btn-p3", "p3"], ["btn-ult", "ult"], ["btn-jump", "jump"]].forEach(([id, key]) => {
      const btn = els[id];
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); input[key] = true; });
      btn.addEventListener("pointerup", () => { input[key] = false; });
      btn.addEventListener("pointerleave", () => { input[key] = false; });
    });
  }

  return { init, input, selection, updateHUD, showUpgradeModal, showEndScreen, refreshActionButtons };
})();

window.addEventListener("DOMContentLoaded", () => window.GameUI.init());
