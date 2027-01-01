import { sanitizeAvatarUrl } from "./account";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const OUTPUT_SIZE = 256;

/**
 * Turn an imported photo into a small, center-cropped square data URL so it
 * fits comfortably in localStorage and the account sync payload.
 */
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Use a PNG, JPEG, or WebP photo.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("That photo is larger than 8 MB. Pick a smaller one.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Couldn't read that image. Try another one."));
      image.src = objectUrl;
    });

    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error("Couldn't read that image. Try another one.");

    const side = Math.min(width, height);
    const sx = (width - side) / 2;
    const sy = (height - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn't process that photo in this browser.");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, sx, sy, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const dataUrl = canvas.toDataURL("image/webp", 0.86);
    if (!sanitizeAvatarUrl(dataUrl)) {
      throw new Error("Couldn't process that photo. Try a smaller or simpler image.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
