import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ZoomableSvgProps {
  viewBox: { minX: number; minY: number; width: number; height: number };
  children: ReactNode;
  className?: string;
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 6;

export function ZoomableSvg({ viewBox, children, className }: ZoomableSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const panState = useRef<{ pointerId: number; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const reset = useCallback(() => setTransform({ x: 0, y: 0, k: 1 }), []);

  useEffect(() => {
    reset();
  }, [viewBox.minX, viewBox.minY, viewBox.width, viewBox.height, reset]);

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    return {
      x: viewBox.minX + px * viewBox.width,
      y: viewBox.minY + py * viewBox.height,
    };
  };

  const zoomAt = useCallback((factor: number, svgX: number, svgY: number) => {
    setTransform((t) => {
      const nextK = Math.min(MAX_SCALE, Math.max(MIN_SCALE, t.k * factor));
      const real = (nextK / t.k);
      // Keep the point (svgX, svgY) stable under zoom.
      // World point p under transform T is: (p - origin) * k + origin + translate
      // Simplify: viewport = svgX*t.k + t.x => solve new translate so viewport stays same at new k.
      const nextX = svgX - (svgX - t.x) * real;
      const nextY = svgY - (svgY - t.y) * real;
      return { x: nextX, y: nextY, k: nextK };
    });
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const { x, y } = toSvgPoint(e.clientX, e.clientY);
      const factor = Math.exp(-e.deltaY * 0.0015);
      zoomAt(factor, x, y);
    };
    svg.addEventListener('wheel', onWheelNative, { passive: false });
    return () => svg.removeEventListener('wheel', onWheelNative);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBox.minX, viewBox.minY, viewBox.width, viewBox.height, zoomAt]);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    panState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const ps = panState.current;
    if (!ps || ps.pointerId !== e.pointerId) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = ((e.clientX - ps.startX) / rect.width) * viewBox.width;
    const dy = ((e.clientY - ps.startY) / rect.height) * viewBox.height;
    setTransform((t) => ({ ...t, x: ps.origX + dx, y: ps.origY + dy }));
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const ps = panState.current;
    if (ps && ps.pointerId === e.pointerId) {
      (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
      panState.current = null;
    }
  };

  const zoomButton = (factor: number) => {
    const cx = viewBox.minX + viewBox.width / 2;
    const cy = viewBox.minY + viewBox.height / 2;
    zoomAt(factor, cx, cy);
  };

  return (
    <div className="relative min-w-0 flex-1 overflow-hidden bg-muted/20">
      <svg
        ref={svgRef}
        viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
        className={`block h-full w-full touch-none ${panState.current ? 'cursor-grabbing' : 'cursor-grab'} ${className ?? ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}>
          {children}
        </g>
      </svg>
      <div className="absolute bottom-3 right-3 flex gap-1 rounded-md border bg-background/90 p-1 shadow-sm backdrop-blur">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => zoomButton(1.2)} aria-label="Zoom inn">
          <Plus className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => zoomButton(1 / 1.2)} aria-label="Zoom ut">
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={reset} aria-label="Tilpass">
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
