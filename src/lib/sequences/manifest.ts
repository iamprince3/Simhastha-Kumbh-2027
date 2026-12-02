import fs from "node:fs";
import path from "node:path";

export type ExpectedImageKey =
  | "samudra-manthan"
  | "simhastha-cycle"
  | "trimbakeshwar"
  | "ramkund"
  | "panchavati"
  | "tapovan"
  | "sadhugram"
  | "kushavarta";

export interface SequenceManifest {
  desktopFrames: string[];
  mobileFrames: string[];
  keyframe: string | null;
  heroVideoUrl: string | null;
  images: Record<ExpectedImageKey, string | null>;
}

const IMAGE_EXTENSIONS = new Set([".webp", ".jpg", ".jpeg", ".png", ".avif"]);

const EXPECTED_IMAGE_FILES: Record<ExpectedImageKey, string> = {
  "samudra-manthan": "samudra-manthan.jpg",
  "simhastha-cycle": "simhastha-cycle.jpg",
  trimbakeshwar: "trimbakeshwar.jpg",
  ramkund: "ramkund.jpg",
  panchavati: "panchavati.jpg",
  tapovan: "tapovan.jpg",
  sadhugram: "sadhugram.jpg",
  kushavarta: "kushavarta.jpg",
};

function readSortedPublicFrames(subdir: string): string[] {
  const fullDir = path.join(process.cwd(), "public", "sequences", subdir);
  if (!fs.existsSync(fullDir)) {
    return [];
  }

  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  return entries
    .filter((entry) => {
      if (!entry.isFile()) return false;
      const ext = path.extname(entry.name).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext);
    })
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((fileName) => `/sequences/${subdir}/${fileName}`);
}

export function getSequenceManifest(): SequenceManifest {
  const desktopFrames = readSortedPublicFrames("desktop");
  const mobileFrames = readSortedPublicFrames("mobile");
  const keyframes = readSortedPublicFrames("keyframes");

  const videoDiskPath = path.join(
    process.cwd(),
    "public",
    "videos",
    "hero-kumbh.mp4"
  );
  const heroVideoUrl = fs.existsSync(videoDiskPath)
    ? "/videos/hero-kumbh.mp4"
    : null;

  const images = {} as Record<ExpectedImageKey, string | null>;
  (Object.keys(EXPECTED_IMAGE_FILES) as ExpectedImageKey[]).forEach((key) => {
    const fileName = EXPECTED_IMAGE_FILES[key];
    const diskPath = path.join(process.cwd(), "public", "images", fileName);
    images[key] = fs.existsSync(diskPath) ? `/images/${fileName}` : null;
  });

  return {
    desktopFrames,
    mobileFrames,
    keyframe: keyframes[0] ?? desktopFrames[0] ?? mobileFrames[0] ?? null,
    heroVideoUrl,
    images,
  };
}
