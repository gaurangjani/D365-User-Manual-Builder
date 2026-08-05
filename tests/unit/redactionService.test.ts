import { afterEach, describe, expect, it, vi } from "vitest";
import { applyScreenshotEditsToDataUrl, drawScreenshotEdits } from "../../src/services/redactionService";
import type { RedactionRegion, ScreenshotAnnotation } from "../../src/models/types";

describe("drawScreenshotEdits", () => {
  it("draws redactions and shape annotations", () => {
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      ellipse: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn()
    } as unknown as CanvasRenderingContext2D;

    const regions: RedactionRegion[] = [{ id: "r1", x: 1, y: 2, width: 3, height: 4 }];
    const annotations: ScreenshotAnnotation[] = [
      {
        id: "a1",
        type: "rectangle",
        x: 10,
        y: 10,
        width: 20,
        height: 15,
        color: "#d1242f",
        strokeWidth: 3
      }
    ];

    drawScreenshotEdits(ctx, regions, annotations);
    expect(ctx.fillRect).toHaveBeenCalledWith(1, 2, 3, 4);
    expect(ctx.strokeRect).toHaveBeenCalledWith(10, 10, 20, 15);
  });
});

describe("applyScreenshotEditsToDataUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns original data when no edits are provided", async () => {
    const source = "data:image/png;base64,AAAA";
    const result = await applyScreenshotEditsToDataUrl(source, [], []);
    expect(result).toBe(source);
  });

  it("renders image edits to a new data URL", async () => {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const strokeRect = vi.fn();
    const toDataURL = vi.fn(() => "data:image/png;base64,EDITED");
    const ctx = {
      drawImage,
      save: vi.fn(),
      restore: vi.fn(),
      fillRect,
      strokeRect,
      beginPath: vi.fn(),
      ellipse: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL
    } as unknown as HTMLCanvasElement;

    class MockImage {
      public width = 1200;
      public height = 800;
      public onload: (() => void) | null = null;
      public onerror: (() => void) | null = null;

      set src(_value: string) {
        this.onload?.();
      }
    }

    vi.stubGlobal("Image", MockImage as unknown as typeof Image);
    vi.stubGlobal("document", {
      createElement: vi.fn(() => canvas)
    });

    const result = await applyScreenshotEditsToDataUrl(
      "data:image/png;base64,AAAA",
      [{ id: "r1", x: 5, y: 6, width: 7, height: 8 }],
      [
        {
          id: "a1",
          type: "rectangle",
          x: 20,
          y: 25,
          width: 30,
          height: 35,
          color: "#d1242f",
          strokeWidth: 3
        }
      ]
    );

    expect(drawImage).toHaveBeenCalled();
    expect(fillRect).toHaveBeenCalledWith(5, 6, 7, 8);
    expect(strokeRect).toHaveBeenCalledWith(20, 25, 30, 35);
    expect(toDataURL).toHaveBeenCalledWith("image/png");
    expect(result).toBe("data:image/png;base64,EDITED");
  });
});
