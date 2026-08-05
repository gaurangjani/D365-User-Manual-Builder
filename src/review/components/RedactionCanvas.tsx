import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { AnnotationType, RedactionRegion, ScreenshotAnnotation } from "../../models/types";
import { drawScreenshotEdits } from "../../services/redactionService";

interface RedactionCanvasProps {
  dataUrl: string;
  regions: RedactionRegion[];
  annotations: ScreenshotAnnotation[];
  onChange: (regions: RedactionRegion[], annotations: ScreenshotAnnotation[]) => void;
}

type Point = { x: number; y: number };
type DraftShape = {
  x: number;
  y: number;
  width: number;
  height: number;
};
type EditState = {
  regions: RedactionRegion[];
  annotations: ScreenshotAnnotation[];
};
type EditMode = "redact" | AnnotationType;

const annotationColor = "#d1242f";
const annotationStrokeWidth = 3;

const cloneRegions = (regions: RedactionRegion[]): RedactionRegion[] =>
  regions.map((region) => ({ ...region }));

const cloneAnnotations = (annotations: ScreenshotAnnotation[]): ScreenshotAnnotation[] =>
  annotations.map((annotation) => ({ ...annotation }));

const cloneEditState = (state: EditState): EditState => ({
  regions: cloneRegions(state.regions),
  annotations: cloneAnnotations(state.annotations)
});

const createEditState = (
  regions: RedactionRegion[],
  annotations: ScreenshotAnnotation[]
): EditState => ({
  regions: cloneRegions(regions),
  annotations: cloneAnnotations(annotations)
});

const drawDraftShape = (
  ctx: CanvasRenderingContext2D,
  mode: EditMode,
  draft: DraftShape
): void => {
  if (mode === "redact") {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    ctx.fillRect(draft.x, draft.y, draft.width, draft.height);
    ctx.restore();
    return;
  }
  const annotation: ScreenshotAnnotation = {
    id: "draft",
    type: mode,
    x: draft.x,
    y: draft.y,
    width: draft.width,
    height: draft.height,
    color: annotationColor,
    strokeWidth: annotationStrokeWidth
  };
  drawScreenshotEdits(ctx, [], [annotation]);
};

export const RedactionCanvas = ({
  dataUrl,
  regions,
  annotations,
  onChange
}: RedactionCanvasProps): JSX.Element => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [mode, setMode] = useState<EditMode>("redact");
  const [zoom, setZoom] = useState(1);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [history, setHistory] = useState<EditState[]>(() => [createEditState(regions, annotations)]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [current, setCurrent] = useState<DraftShape | null>(null);
  const activeState = history[historyIndex] ?? createEditState(regions, annotations);

  const redraw = useCallback((): void => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    drawScreenshotEdits(ctx, activeState.regions, activeState.annotations);
    if (current) {
      drawDraftShape(ctx, mode, current);
    }
  }, [activeState.annotations, activeState.regions, current, mode]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = image.width;
        canvas.height = image.height;
        setCanvasSize({ width: image.width, height: image.height });
        redraw();
      }
    };
    image.src = dataUrl;
  }, [dataUrl, redraw]);

  useEffect(() => {
    setHistory([createEditState(regions, annotations)]);
    setHistoryIndex(0);
    setCurrent(null);
    setDragStart(null);
  }, [dataUrl]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const pushState = (nextState: EditState): void => {
    setHistory((prevHistory) => {
      const truncated = prevHistory.slice(0, historyIndex + 1);
      return [...truncated, cloneEditState(nextState)];
    });
    setHistoryIndex((index) => index + 1);
    onChange(cloneRegions(nextState.regions), cloneAnnotations(nextState.annotations));
  };

  const toCanvasPoint = (event: MouseEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.round((event.clientX - rect.left) * scaleX),
      y: Math.round((event.clientY - rect.top) * scaleY)
    };
  };

  return (
    <div>
      <div style={{ overflow: "auto", maxHeight: 560, border: "1px solid #d0d7de" }}>
        <canvas
          ref={canvasRef}
          onMouseDown={(event) => {
            setDragStart(toCanvasPoint(event));
            setCurrent(null);
          }}
          onMouseMove={(event) => {
            if (!dragStart) {
              return;
            }
            const end = toCanvasPoint(event);
            setCurrent({
              x: Math.min(dragStart.x, end.x),
              y: Math.min(dragStart.y, end.y),
              width: Math.abs(end.x - dragStart.x),
              height: Math.abs(end.y - dragStart.y)
            });
          }}
          onMouseUp={() => {
            if (!current || current.width < 2 || current.height < 2) {
              setCurrent(null);
              setDragStart(null);
              return;
            }
            if (mode === "redact") {
              pushState({
                regions: [...activeState.regions, { ...current, id: crypto.randomUUID() }],
                annotations: activeState.annotations
              });
            } else {
              pushState({
                regions: activeState.regions,
                annotations: [
                  ...activeState.annotations,
                  {
                    ...current,
                    id: crypto.randomUUID(),
                    type: mode,
                    color: annotationColor,
                    strokeWidth: annotationStrokeWidth
                  }
                ]
              });
            }
            setCurrent(null);
            setDragStart(null);
          }}
          style={{
            cursor: "crosshair",
            width: canvasSize.width * zoom,
            height: canvasSize.height * zoom,
            minWidth: 320
          }}
        />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={() => setMode("redact")} disabled={mode === "redact"}>
          Redact
        </button>
        <button onClick={() => setMode("rectangle")} disabled={mode === "rectangle"}>
          Rectangle
        </button>
        <button onClick={() => setMode("ellipse")} disabled={mode === "ellipse"}>
          Ellipse
        </button>
        <button onClick={() => setMode("arrow")} disabled={mode === "arrow"}>
          Arrow
        </button>
        <button onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))))}>
          Zoom -
        </button>
        <button onClick={() => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))}>
          Zoom +
        </button>
        <button onClick={() => setZoom(1)} disabled={zoom === 1}>
          Reset Zoom
        </button>
        <button
          onClick={() => {
            if (historyIndex === 0) {
              return;
            }
            const previous = history[historyIndex - 1];
            if (!previous) {
              return;
            }
            setHistoryIndex((index) => index - 1);
            onChange(cloneRegions(previous.regions), cloneAnnotations(previous.annotations));
          }}
          disabled={historyIndex === 0}
        >
          Undo
        </button>
        <button
          onClick={() => {
            const next = history[historyIndex + 1];
            if (!next) {
              return;
            }
            setHistoryIndex((index) => index + 1);
            onChange(cloneRegions(next.regions), cloneAnnotations(next.annotations));
          }}
          disabled={historyIndex >= history.length - 1}
        >
          Redo
        </button>
        <button
          onClick={() =>
            pushState({
              regions: [],
              annotations: activeState.annotations
            })
          }
          disabled={activeState.regions.length === 0}
        >
          Clear Redactions
        </button>
        <button
          onClick={() =>
            pushState({
              regions: activeState.regions,
              annotations: []
            })
          }
          disabled={activeState.annotations.length === 0}
        >
          Clear Shapes
        </button>
        <span className="muted">
          {activeState.regions.length} redaction(s), {activeState.annotations.length} shape(s),{" "}
          {Math.round(zoom * 100)}%
        </span>
      </div>
    </div>
  );
};
