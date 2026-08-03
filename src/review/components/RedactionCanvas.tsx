import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { RedactionRegion } from "../../models/types";

interface RedactionCanvasProps {
  dataUrl: string;
  regions: RedactionRegion[];
  onChange: (regions: RedactionRegion[]) => void;
}

type Point = { x: number; y: number };

export const RedactionCanvas = ({ dataUrl, regions, onChange }: RedactionCanvasProps): JSX.Element => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [current, setCurrent] = useState<RedactionRegion | null>(null);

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
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    for (const region of regions) {
      ctx.fillRect(region.x, region.y, region.width, region.height);
    }
    if (current) {
      ctx.fillRect(current.x, current.y, current.width, current.height);
    }
  }, [current, regions]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = image.width;
        canvas.height = image.height;
        redraw();
      }
    };
    image.src = dataUrl;
  }, [dataUrl, redraw]);

  useEffect(() => {
    redraw();
  }, [redraw]);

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
      <canvas
        ref={canvasRef}
        style={{ maxWidth: "100%", border: "1px solid #d0d7de", cursor: "crosshair" }}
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
            id: crypto.randomUUID(),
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
          onChange([...regions, current]);
          setCurrent(null);
          setDragStart(null);
        }}
      />
      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={() => onChange([])}>Clear Redactions</button>
        <span className="muted">{regions.length} region(s)</span>
      </div>
    </div>
  );
};
