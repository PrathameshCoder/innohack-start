// Browser only. Makes a chosen photo small enough to save with a post. Redrawing it
// also drops the hidden details a photo can carry, such as where it was taken.
import { ActionError, LIMITS, isSafeImage } from "./core/validation.ts";

const MAX_FILE_BYTES = 15_000_000;
const SIDES = [1280, 960, 720, 480];

export async function shrinkImage(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    throw new ActionError("Choose a JPEG, PNG, WebP or GIF picture.");
  }
  if (file.size > MAX_FILE_BYTES) throw new ActionError("That file is too big. Choose one under 15 MB.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ActionError("That file could not be opened as a picture.");
  }
  try {
    for (const side of SIDES) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) break;
      // JPEG has no see-through parts.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.65]) {
        const result = canvas.toDataURL("image/jpeg", quality);
        if (result.length <= LIMITS.image && isSafeImage(result)) return result;
      }
    }
  } finally {
    bitmap.close();
  }
  throw new ActionError("That picture could not be made small enough. Choose another one.");
}
