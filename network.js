// ============================================================
// B-SQUAD BRAWLERS — 4-PLAYER MULTIPLAYER (Supabase Realtime)
// ============================================================

window.NetworkManager = (function () {
  let supabaseClient = null;
  let channel = null;

  const state = {
    mode: "solo", // "solo" | "online"
    roomCode: "SOLO",
    isHost: true,
    playerId: "p_" + Math.random().toString(36).slice(2, 8),
    peers: {}, // { playerId: { playerId, isHost, fighterId, name, powers, ready } }
    onPeersChanged: null,
    onStartGame: null,
    onWorldState: null,
    onPeerInput: null,
    onFxEvent: null,
    onPeerUpgrade: null
  };

  function isSupabaseConfigured() {
    return Boolean(
      window.GAME_CONFIG.SUPABASE_URL &&
      window.GAME_CONFIG.SUPABASE_ANON_KEY &&
      window.supabase
    );
  }

  function initClient() {
    if (!isSupabaseConfigured()) return false;
    if (!supabaseClient) {
      supabaseClient = window.supabase.createClient(
        window.GAME_CONFIG.SUPABASE_URL,
        window.GAME_CONFIG.SUPABASE_ANON_KEY
      );
    }
    return true;
  }

  function randomCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    let code = "";
    for (let i = 0; i < 4; i++) code += letters[Math.floor(Math.random() * letters.length)];
    return code;
  }

  function startSolo() {
    leaveRoom();
    state.mode = "solo";
    state.roomCode = "SOLO";
    state.isHost = true;
    state.peers = {};
  }

  async function joinRoom(code, asHost, localProfile) {
    if (!initClient()) {
      throw new Error("Add SUPABASE_URL & SUPABASE_ANON_KEY in config.js for online rooms.");
    }
    leaveRoom();
    state.mode = "online";
    state.roomCode = (code || randomCode()).toUpperCase();
    state.isHost = asHost;

    channel = supabaseClient.channel("bsquad_room_" + state.roomCode, {
      config: {
        broadcast: { self: false },
        presence: { key: state.playerId }
      }
    });

    channel.on("presence", { event: "sync" }, () => {
      const pres = channel.presenceState();
      const nextPeers = {};
      Object.keys(pres).forEach((pid) => {
        if (pres[pid] && pres[pid][0]) nextPeers[pid] = pres[pid][0];
      });
      state.peers = nextPeers;
      if (state.onPeersChanged) state.onPeersChanged(state.peers);
    });

    channel.on("broadcast", { event: "start_game" }, ({ payload }) => {
      if (state.onStartGame) state.onStartGame(payload);
    });

    channel.on("broadcast", { event: "world_state" }, ({ payload }) => {
      if (!state.isHost && state.onWorldState) state.onWorldState(payload);
    });

    channel.on("broadcast", { event: "peer_input" }, ({ payload }) => {
      if (state.isHost && state.onPeerInput) state.onPeerInput(payload);
    });

    channel.on("broadcast", { event: "fx_event" }, ({ payload }) => {
      if (!state.isHost && state.onFxEvent) state.onFxEvent(payload);
    });

    channel.on("broadcast", { event: "peer_upgrade" }, ({ payload }) => {
      if (state.isHost && state.onPeerUpgrade) state.onPeerUpgrade(payload);
    });

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Connection timed out. Check internet & retry.")), 10000);
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          await channel.track({
            playerId: state.playerId,
            isHost: state.isHost,
            ...localProfile
          });
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timeout);
          reject(new Error("Could not connect to room (" + status + ")."));
        }
      });
    });

    return state.roomCode;
  }

  async function updateProfile(profile) {
    if (channel && state.mode === "online") {
      await channel.track({
        playerId: state.playerId,
        isHost: state.isHost,
        ...profile
      });
    }
  }

  function broadcastStart(payload) {
    if (channel && state.mode === "online") {
      channel.send({ type: "broadcast", event: "start_game", payload });
    }
  }

  function broadcastWorldState(snapshot) {
    if (channel && state.mode === "online" && state.isHost) {
      channel.send({ type: "broadcast", event: "world_state", payload: snapshot });
    }
  }

  function broadcastFx(fxPayload) {
    if (channel && state.mode === "online" && state.isHost) {
      channel.send({ type: "broadcast", event: "fx_event", payload: fxPayload });
    }
  }

  function sendInput(inputPayload) {
    if (channel && state.mode === "online" && !state.isHost) {
      channel.send({
        type: "broadcast",
        event: "peer_input",
        payload: { playerId: state.playerId, ...inputPayload }
      });
    }
  }

  function sendUpgrade(powers) {
    if (channel && state.mode === "online" && !state.isHost) {
      channel.send({
        type: "broadcast",
        event: "peer_upgrade",
        payload: { playerId: state.playerId, powers }
      });
    }
  }

  function leaveRoom() {
    if (channel && supabaseClient) {
      supabaseClient.removeChannel(channel);
      channel = null;
    }
    state.peers = {};
  }

  return {
    state,
    isSupabaseConfigured,
    startSolo,
    joinRoom,
    updateProfile,
    broadcastStart,
    broadcastWorldState,
    broadcastFx,
    sendInput,
    sendUpgrade,
    leaveRoom
  };
})();
