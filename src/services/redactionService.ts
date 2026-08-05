import type { RedactionRegion, ScreenshotAnnotation } from "../models/types";

const drawArrow = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  strokeWidth: number
): void => {
  const headLength = Math.max(8, strokeWidth * 3);
  const angle = Math.atan2(y2 - y1, x2 - x1);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLength * Math.cos(angle - Math.PI / 6),
    y2 - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headLength * Math.cos(angle + Math.PI / 6),
    y2 - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawAnnotation = (
  ctx: CanvasRenderingContext2D,
  annotation: ScreenshotAnnotation
): void => {
  const x1 = annotation.x;
  const y1 = annotation.y;
  const x2 = annotation.x + annotation.width;
  const y2 = annotation.y + annotation.height;
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);

  if (width < 2 && height < 2) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = annotation.color;
  ctx.lineWidth = annotation.strokeWidth;

  if (annotation.type === "rectangle") {
    ctx.strokeRect(left, top, width, height);
    ctx.restore();
    return;
  }

  if (annotation.type === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(left + width / 2, top + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.restore();
  drawArrow(ctx, x1, y1, x2, y2, annotation.color, annotation.strokeWidth);
};

export const drawScreenshotEdits = (
  ctx: CanvasRenderingContext2D,
  regions: RedactionRegion[],
  annotations: ScreenshotAnnotation[]
): void => {
  ctx.save();
  ctx.fillStyle = "black";
  for (const region of regions) {
    ctx.fillRect(region.x, region.y, region.width, region.height);
  }
  ctx.restore();

  for (const annotation of annotations) {
    drawAnnotation(ctx, annotation);
  }
};

export const applyRedactionsToDataUrl = async (
  dataUrl: string,
  regions: RedactionRegion[]
): Promise<string> => {
  return applyScreenshotEditsToDataUrl(dataUrl, regions, []);
};

export const applyScreenshotEditsToDataUrl = async (
  dataUrl: string,
  regions: RedactionRegion[],
  annotations: ScreenshotAnnotation[]
): Promise<string> => {
  if (regions.length === 0 && annotations.length === 0) {
    return dataUrl;
  }

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load screenshot for editing."));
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
  drawScreenshotEdits(ctx, regions, annotations);

  return canvas.toDataURL("image/png");
};
