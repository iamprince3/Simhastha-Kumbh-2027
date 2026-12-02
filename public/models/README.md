# Optional GLB Architectural Models (`/public/models/`)

The 3D scene renders full procedural PBR architectural monuments right out of the box (Ramkund stone ghats & Toran arch, Kalaram-inspired Panchavati shikhara & Vatavriksha grove, Tapovan sanctuary, and Hemadpanthi black-basalt Trimbakeshwar Jyotirlinga & Kushavarta Kund).

To seamlessly upgrade any landmark with a high-detail sculpted `.glb` mesh (including Draco-compressed meshes), drop any of these filenames into this directory:

- `ramkund.glb` — Replaces the procedural Ramkund & Maratha Toran monument group
- `kalaram.glb` — Replaces the Panchavati Kalaram-style shikhara temple group
- `trimbakeshwar.glb` — Replaces the procedural Hemadpanthi Trimbakeshwar temple assembly

The server page scans `public/models/` at request time (`fs.existsSync`), so `GLTFLoader` + `DRACOLoader` only fetches files that exist — guaranteeing zero HTTP 404 network errors when optional `.glb` assets are absent.
