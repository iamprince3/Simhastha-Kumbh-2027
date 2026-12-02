# CC0 Equirectangular HDRIs for Simhastha Kumbh 2027

Place optional CC0 equirectangular `.hdr` files in this directory (`1K` or `2K` resolution recommended for fast mobile and desktop loading):

- `dawn.hdr` — Early morning warm low-sun sky
- `noon.hdr` — Clear midday sky
- `sunset.hdr` — Golden/amber dusk sky
- `night.hdr` — Clear twilight/starry night sky

When any `.hdr` file is absent, `src/lib/scene/hdriEnvironment.ts` automatically generates a matching lightweight (`128x64`) float equirectangular fallback so rendering initializes immediately with PBR lighting and zero 404 console errors.
