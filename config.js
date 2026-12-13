// ============================================================
// B-SQUAD BRAWLERS — GAME CONFIG (Roster, Powers, 4 Levels)
// ============================================================

window.GAME_CONFIG = {
  // OPTIONAL: Paste your free Supabase Project URL & Anon Key here
  // to enable 4-player online rooms across phones!
  // Leave blank to play immediately in Solo / Local Test mode.
  SUPABASE_URL: "https://akekyogbydbxbjaiqjws.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_6ME6pr2u2SqHn8pVzXwaCg_bPIXoah-",

  // Playable Fighters: Family "Big-Head" Avatars + Classic Heroes
  FIGHTERS: [
    { id: "bennett",   name: "Bennett",     type: "family", suitColor: 0x1d4ed8, accentColor: 0xef4444, skinColor: 0xffd1b3, hairColor: 0x5c3a21, headImg: "bennett.png", spriteImg: "bennett_hero.png" },
    { id: "bryant",    name: "Bryant",      type: "family", suitColor: 0x334155, accentColor: 0xfacc15, skinColor: 0xf1bfa0, hairColor: 0x4a2f1d, headImg: "bryant.png", spriteImg: "bryant_hero.png" },
    { id: "brooks",    name: "Brooks",      type: "family", suitColor: 0x991b1b, accentColor: 0x38bdf8, skinColor: 0xffd1b3, hairColor: 0x4a2f1d, headImg: "brooks.png", spriteImg: "brooks_hero.png" },
    { id: "bryson",    name: "Bryson",      type: "family", suitColor: 0x111827, accentColor: 0x22c55e, skinColor: 0xffd1b3, hairColor: 0x3b2416, headImg: "bryson.png", spriteImg: "bryson_hero.png" },
    { id: "wolverine", name: "Wolverine",   type: "hero",   suitColor: 0xfacc15, accentColor: 0x1d4ed8, skinColor: 0xf1bfa0, hairColor: 0x111827 },
    { id: "cyclops",   name: "Cyclops",     type: "hero",   suitColor: 0x1e40af, accentColor: 0xfacc15, skinColor: 0xf1bfa0, hairColor: 0x6b3e26 },
    { id: "ironman",   name: "Iron Man",    type: "hero",   suitColor: 0xdc2626, accentColor: 0xfacc15, skinColor: 0xfacc15, hairColor: 0xdc2626 },
    { id: "spiderman", name: "Spider-Man",  type: "hero",   suitColor: 0xdc2626, accentColor: 0x1d4ed8, skinColor: 0xdc2626, hairColor: 0xdc2626 },
    { id: "cap",       name: "Capt. America", type: "hero", suitColor: 0x1d4ed8, accentColor: 0xdc2626, skinColor: 0xf1bfa0, hairColor: 0x1d4ed8 },
    { id: "thor",      name: "Thor",        type: "hero",   suitColor: 0x334155, accentColor: 0xdc2626, skinColor: 0xffd1b3, hairColor: 0xfde047 },
    { id: "hulk",      name: "Hulk",        type: "hero",   suitColor: 0x7e22ce, accentColor: 0x22c55e, skinColor: 0x22c55e, hairColor: 0x111827 },
    { id: "gambit",    name: "Gambit",      type: "hero",   suitColor: 0x7c2d12, accentColor: 0xec4899, skinColor: 0xf1bfa0, hairColor: 0x5c3a21 },
    { id: "batman",    name: "Batman",      type: "hero",   suitColor: 0x1f2937, accentColor: 0xfacc15, skinColor: 0xf1bfa0, hairColor: 0x111827 },
    { id: "superman",  name: "Superman",    type: "hero",   suitColor: 0x2563eb, accentColor: 0xdc2626, skinColor: 0xffd1b3, hairColor: 0x111827 }
  ],

  // Easy Powers (Pick 2 at Start, Unlock 3rd after Level 1 Boss)
  EASY_POWERS: [
    { id: "claws",     name: "Claw Slash",    hero: "Wolverine", type: "melee",      dmg: 22, range: 78,  cd: 280, color: 0xe2e8f0, desc: "Fast close slashes" },
    { id: "optic",     name: "Optic Zap",     hero: "Cyclops",   type: "projectile", dmg: 30, range: 400, cd: 420, color: 0xff1e42, desc: "Piercing red laser", pierce: true },
    { id: "repulsor",  name: "Repulsor Blast",hero: "Iron Man",  type: "projectile", dmg: 22, range: 300, cd: 450, color: 0x38bdf8, desc: "Cyan palm blast" },
    { id: "webzip",    name: "Web Snare",     hero: "Spider-Man",type: "projectile", dmg: 14, range: 280, cd: 550, color: 0xf8fafc, desc: "Stuns & slows foes", stun: 900 },
    { id: "shield",    name: "Shield Toss",   hero: "Cap",       type: "projectile", dmg: 26, range: 340, cd: 500, color: 0xef4444, desc: "Piercing shield", pierce: true },
    { id: "hammer",    name: "Hammer Smash",  hero: "Thor",      type: "melee",      dmg: 32, range: 95,  cd: 520, color: 0x60a5fa, desc: "Heavy knockback", knockback: 90 },
    { id: "cards",     name: "Kinetic Cards", hero: "Gambit",    type: "projectile", dmg: 19, range: 310, cd: 360, color: 0xf472b6, desc: "Rapid pink cards" },
    { id: "batarang",  name: "Batarang",      hero: "Batman",    type: "projectile", dmg: 18, range: 320, cd: 380, color: 0xfacc15, desc: "Quick twin toss" },
    { id: "hulk_clap", name: "Gamma Punch",   hero: "Hulk",      type: "melee",      dmg: 36, range: 90,  cd: 580, color: 0x4ade80, desc: "Massive smash", knockback: 110 },
    { id: "frost",     name: "Super Punch",   hero: "Superman",  type: "dash_melee", dmg: 28, range: 115, cd: 440, color: 0x3b82f6, desc: "Flying dash hit" }
  ],

  // Slot 4 Big Ultimates (Unlocked after Level 2 Boss — Charge to 100%)
  ULTIMATE_POWERS: [
    { id: "mega_optic", name: "MEGA OPTIC BEAM", hero: "Cyclops",  type: "beam",  dmg: 95,  color: 0xff0033, desc: "Full-lane crimson beam" },
    { id: "hulk_quake", name: "HULK SMASH QUAKE",hero: "Hulk",     type: "aoe",   dmg: 105, color: 0x22c55e, desc: "Screen-shaking shockwave" },
    { id: "thor_storm", name: "THUNDER STORM",   hero: "Thor",     type: "aoe",   dmg: 95,  color: 0x38bdf8, desc: "Lightning strikes all foes" },
    { id: "unibeam",    name: "IRON UNIBEAM",    hero: "Iron Man", type: "beam",  dmg: 100, color: 0x7dd3fc, desc: "Piercing chest cannon" },
    { id: "heat_vision",name: "HEAT VISION SWEEP",hero:"Superman", type: "beam",  dmg: 100, color: 0xf97316, desc: "Twin solar eye beams" },
    { id: "royal_flush",name: "52-CARD EXPLOSION",hero:"Gambit",   type: "aoe",   dmg: 90,  color: 0xec4899, desc: "Exploding card storm" }
  ],

  // 4-Level Campaign ending with Doctor Doom
  LEVELS: [
    {
      id: 1,
      name: "LEVEL 1: DOWNTOWN STREETS",
      skyColor: 0x1e293b,
      streetColor: 0x334155,
      accentColor: 0xfacc15,
      unlocksAfter: "slot3",
      waves: [
        { lockX: 580,  enemies: [{ kind: "thug", count: 4 }] },
        { lockX: 1380,  enemies: [{ kind: "thug", count: 3 }, { kind: "drone", count: 2 }] },
        { lockX: 2180, boss: { name: "RHINO BRUISER", hp: 320, color: 0x64748b, accent: 0x94a3b8, dmg: 16, speed: 95 } }
      ]
    },
    {
      id: 2,
      name: "LEVEL 2: SUBWAY & SECRET LAB",
      skyColor: 0x0f172a,
      streetColor: 0x1e293b,
      accentColor: 0x38bdf8,
      unlocksAfter: "slot4Ultimate",
      waves: [
        { lockX: 600,  enemies: [{ kind: "drone", count: 4 }, { kind: "thug", count: 2 }] },
        { lockX: 1420, enemies: [{ kind: "mutant", count: 4 }, { kind: "drone", count: 2 }] },
        { lockX: 2200, boss: { name: "OMEGA SENTINEL", hp: 460, color: 0x7e22ce, accent: 0xec4899, dmg: 20, speed: 78 } }
      ]
    },
    {
      id: 3,
      name: "LEVEL 3: SKY CARRIER DECK",
      skyColor: 0x0c4a6e,
      streetColor: 0x475569,
      accentColor: 0xef4444,
      unlocksAfter: null,
      waves: [
        { lockX: 600,  enemies: [{ kind: "trooper", count: 5 }] },
        { lockX: 1440, enemies: [{ kind: "trooper", count: 4 }, { kind: "drone", count: 3 }] },
        { lockX: 2220, boss: { name: "AERO-TECH GOBLIN", hp: 560, color: 0x15803d, accent: 0xa855f7, dmg: 22, speed: 120 } }
      ]
    },
    {
      id: 4,
      name: "LEVEL 4: DOOM'S CITADEL",
      skyColor: 0x14261c,
      streetColor: 0x262626,
      accentColor: 0x22c55e,
      unlocksAfter: "victory",
      waves: [
        { lockX: 600,  enemies: [{ kind: "doombot", count: 5 }] },
        { lockX: 1460, enemies: [{ kind: "doombot", count: 4 }, { kind: "trooper", count: 3 }] },
        { lockX: 2240, boss: { name: "DOCTOR DOOM", hp: 780, color: 0x166534, accent: 0xcbd5e1, dmg: 26, speed: 108, isDoom: true } }
      ]
    }
  ]
};
