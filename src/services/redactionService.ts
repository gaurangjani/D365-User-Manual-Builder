import type { RedactionRegion } from "../models/types";

export const applyRedactionsToDataUrl = async (
  dataUrl: string,
  regions: RedactionRegion[]
): Promise<string> => {
  if (regions.length === 0) {
    return dataUrl;
  }

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load screenshot for redaction."));
    img.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas redaction is unavailable.");
  }

  ctx.drawImage(image, 0, 0);
  ctx.fillStyle = "black";
  for (const region of regions) {
    ctx.fillRect(region.x, region.y, region.width, region.height);
  }

  return canvas.toDataURL("image/png");
};
