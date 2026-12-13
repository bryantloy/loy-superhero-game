// ============================================================
// B-SQUAD BRAWLERS — MULTIPLAYER ROOMS (Supabase Realtime)
// ============================================================

window.NetworkManager = (function () {
  let supabaseClient = null;
  let channel = null;

  const state = {
    mode: "solo", // "solo" | "online"
    roomCode: "SOLO",
    isHost: true,
    playerId: "p_" + Math.random().toString(36).slice(2, 8),
    peers: {}, // { playerId: { fighterId, name, powers, ready } }
    onPeersChanged: null,
    onStartGame: null,
    onWorldState: null,
    onPeerInput: null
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
      throw new Error("Add SUPABASE_URL & SUPABASE_ANON_KEY in config.js for online rooms (or use Solo Mode now!).");
    }
    leaveRoom();
    state.mode = "online";
    state.roomCode = (code || randomCode()).toUpperCase();
    state.isHost = asHost;

    channel = supabaseClient.channel("bsquad_room_" + state.roomCode, {
      config: { presence: { key: state.playerId } }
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

    await new Promise((resolve) => {
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            playerId: state.playerId,
            isHost: state.isHost,
            ...localProfile
          });
          resolve();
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

  function sendInput(inputPayload) {
    if (channel && state.mode === "online" && !state.isHost) {
      channel.send({
        type: "broadcast",
        event: "peer_input",
        payload: { playerId: state.playerId, ...inputPayload }
      });
    }
  }

  function leaveRoom() {
    if (channel && supabaseClient) {
      supabaseClient.removeChannel(channel);
      channel = null;
    }
  }

  return {
    state,
    isSupabaseConfigured,
    startSolo,
    joinRoom,
    updateProfile,
    broadcastStart,
    broadcastWorldState,
    sendInput,
    leaveRoom
  };
})();
