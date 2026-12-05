import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const TYPES = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".gif": "image/gif", ".mp4": "video/mp4", ".mov": "video/quicktime",
};

/** The first bytes must match, so a renamed private file cannot be attached. */
function looksLike(type, b) {
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8;
  if (type === "image/png") return b.subarray(1, 4).toString() === "PNG";
  if (type === "image/gif") return b.subarray(0, 3).toString() === "GIF";
  if (type === "image/webp") return b.subarray(8, 12).toString() === "WEBP";
  return b.subarray(4, 8).toString() === "ftyp";
}

export function inspectMedia(path) {
  const full = resolve(path);
  const type = TYPES[extname(full).toLowerCase()];
  if (!type) throw new Error(`Not a supported image or video: ${path}`);
  const bytes = readFileSync(full);
  if (!looksLike(type, bytes)) throw new Error(`The file is not really ${type}: ${path}`);
  return { path: full, type, size: statSync(full).size, sha256: createHash("sha256").update(bytes).digest("hex") };
}

/** Reads a file only if it is still the one that was approved. */
export function readApproved(media) {
  const bytes = readFileSync(media.path);
  if (createHash("sha256").update(bytes).digest("hex") !== media.sha256) {
    throw new Error(`The file changed after you approved it: ${media.path}`);
  }
  return bytes;
}

const loadSharp = () => import("sharp").then((m) => m.default, () => null);

/** A JPEG that fits a platform's size, cropped to its shape. */
export async function fitImage(media, { width, height, maxBytes }, outDir, name) {
  const sharp = await loadSharp();
  if (!sharp) {
    if (maxBytes && media.size > maxBytes) throw new Error(`Image is too large and resizing is not available: ${media.path}`);
    return media;
  }
  const input = readApproved(media);
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `${name}.jpg`);
  for (const quality of [90, 80, 65, 50, 35]) {
    let image = sharp(input).rotate();
    if (width) image = image.resize(width, height, { fit: height ? "cover" : "inside", withoutEnlargement: !height });
    const info = await image.flatten({ background: "#ffffff" }).jpeg({ quality }).toFile(out);
    if (!maxBytes || info.size <= maxBytes) return inspectMedia(out);
  }
  throw new Error(`Could not make the image small enough: ${media.path}`);
}
