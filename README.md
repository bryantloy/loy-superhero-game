# B-Squad Brawlers (4-Player Comic Arcade Co-Op)

A mobile-first, zero-build 2.5D belt-scroller built with **Phaser 3** and **Supabase Realtime**, designed to deploy straight from GitHub to **Vercel**.

## What's Already Working
- **4-Level Campaign:** Downtown Streets (Rhino Bruiser) -> Subway & Secret Lab (Omega Sentinel) -> Sky Carrier Deck (Aero-Tech Goblin) -> Doom's Citadel (Doctor Doom).
- **Family + Classic Roster:** Play as Bennett, Bryant, Brooks, Bryson, or 10 classic heroes (Wolverine, Cyclops, Iron Man, Spider-Man, Cap, Thor, Hulk, Gambit, Batman, Superman).
- **2-to-4 Power Progression:** Draft 2 starter powers in the lobby, unlock Power #3 after Level 1, and unlock your Slot 4 screen-clearing Ultimate after Level 2.
- **Phone + Laptop Controls:** Virtual thumbstick + action buttons on phones (landscape), plus `WASD`/Arrows, `Space` (Jump), `J`/`K`/`L` (Powers 1-3), and `U` (Ultimate) on laptops.

## Quick Deploy (GitHub -> Vercel)
1. Create a new GitHub repository (e.g. `b-squad-brawlers`).
2. Upload all files from this folder to the repo (keeping `assets/heads/`).
3. Go to [vercel.com](https://vercel.com), click **Add New Project**, import your GitHub repo, and click **Deploy** (no build settings needed!).
4. Open the live Vercel URL on your phone or laptop and hit **PLAY SOLO / TEST NOW** immediately.

## Enabling 4-Phone Online Rooms (Optional, Free)
1. Create a free project at [supabase.com](https://supabase.com).
2. Copy your **Project URL** and **anon public key** from *Project Settings -> API*.
3. Paste them into `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of `config.js` and push to GitHub.
