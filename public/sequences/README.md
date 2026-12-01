# Sequence Frames Directory

Place pre-rendered Godavari dawn-to-night frame sequences here when photographic/3D assets are ready:

- `desktop/` — e.g. `frame-0001.webp` .. `frame-0120.webp` (1920x1080 or 16:9 progressive frames)
- `mobile/` — e.g. `frame-0001.webp` .. `frame-0090.webp` (780x1200 portrait frames)
- `keyframes/` — high-priority keyframe stills for instant first paint before progressive sequence hydration

When sequence frames are absent, `<ScrollSequenceCanvas />` automatically renders the deterministic procedural dawn-to-evening Godavari Canvas experience synced to scroll progress (0 -> 1).
