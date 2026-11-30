import React from 'react';
import { IllustrationMetadata } from '../data/illustrationLibrary';

export interface CanvasPoint {
  x: number;
  y: number;
}

export type CanvasAction =
  | {
      id: string;
      type: 'fill';
      regionId: string;
      color: string;
    }
  | {
      id: string;
      type: 'stroke';
      tool: 'crayon' | 'paintbrush' | 'eraser';
      regionId: string;
      color: string;
      size: number;
      points: CanvasPoint[];
    };

export function pointsToSvgPath(points: CanvasPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.1).toFixed(1)} ${(p.y + 0.1).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

interface ArtworkSvgRendererProps {
  illustration: IllustrationMetadata;
  actions?: CanvasAction[];
  outlineWidth?: number;
  instancePrefix?: string;
  className?: string;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGSVGElement>) => void;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

export const ArtworkSvgRenderer: React.FC<ArtworkSvgRendererProps> = ({
  illustration,
  actions = [],
  outlineWidth,
  instancePrefix = 'art',
  className = 'w-full h-full select-none',
  svgRef,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  style,
  ariaLabel,
}) => {
  const effectiveOutlineWidth = outlineWidth ?? illustration.recommendedOutlineWidth ?? 5;
  const filterId = `pikko-crayon-${instancePrefix}`;

  const renderStroke = (act: Extract<CanvasAction, { type: 'stroke' }>) => {
    const isCrayon = act.tool === 'crayon';
    return (
      <path
        key={act.id}
        d={pointsToSvgPath(act.points)}
        fill="none"
        stroke={act.color}
        strokeWidth={act.size}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={isCrayon ? 0.86 : 0.96}
        filter={isCrayon ? `url(#${filterId})` : undefined}
        pointerEvents="none"
      />
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 640 400"
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      style={style}
      className={className}
      role="img"
      aria-label={ariaLabel || illustration.imageName}
    >
      <defs>
        <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" result="noise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="3.5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        {illustration.regions.map((region) => (
          <clipPath
            key={region.id}
            id={`clip-${instancePrefix}-${illustration.imageId}-${region.id}`}
          >
            <path d={region.d} />
          </clipPath>
        ))}
      </defs>

      {illustration.regions.map((region) => {
        const regionActions = actions.filter((act) => act.regionId === region.id);
        return (
          <g key={region.id}>
            <path d={region.d} fill="#FFFFFF" />
            <g clipPath={`url(#clip-${instancePrefix}-${illustration.imageId}-${region.id})`}>
              {regionActions.map((act) =>
                act.type === 'fill' ? (
                  <rect key={act.id} x="0" y="0" width="640" height="400" fill={act.color} />
                ) : (
                  renderStroke(act)
                )
              )}
            </g>
          </g>
        );
      })}

      {actions
        .filter(
          (act): act is Extract<CanvasAction, { type: 'stroke' }> =>
            act.type === 'stroke' && act.regionId === '__all__'
        )
        .map(renderStroke)}

      <g pointerEvents="none">
        {illustration.regions
          .filter((r) => r.id !== 'sky')
          .map((region) => (
            <path
              key={`outline-${region.id}`}
              d={region.d}
              fill="none"
              stroke="#0F172A"
              strokeWidth={effectiveOutlineWidth}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

        {illustration.details.map((detail, idx) => {
          if (detail.type === 'circle') {
            return (
              <circle
                key={`detail-${idx}`}
                cx={detail.cx}
                cy={detail.cy}
                r={detail.r}
                fill={detail.fill || '#0F172A'}
                stroke={detail.fill === 'none' ? '#0F172A' : undefined}
                strokeWidth={detail.strokeWidth || 4}
              />
            );
          }
          if (detail.type === 'ellipse') {
            return (
              <ellipse
                key={`detail-${idx}`}
                cx={detail.cx}
                cy={detail.cy}
                rx={detail.rx}
                ry={detail.ry}
                fill={detail.fill || '#0F172A'}
                stroke={detail.fill === 'none' ? '#0F172A' : undefined}
                strokeWidth={detail.strokeWidth || 4}
              />
            );
          }
          if (detail.type === 'line') {
            return (
              <line
                key={`detail-${idx}`}
                x1={detail.x1}
                y1={detail.y1}
                x2={detail.x2}
                y2={detail.y2}
                stroke="#0F172A"
                strokeWidth={detail.strokeWidth || 4}
                strokeLinecap="round"
              />
            );
          }
          return (
            <path
              key={`detail-${idx}`}
              d={detail.d}
              fill="none"
              stroke="#0F172A"
              strokeWidth={detail.strokeWidth || 4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      </g>
    </svg>
  );
};

export function svgElementToPngBlob(svg: SVGSVGElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(null);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((pngBlob) => {
        URL.revokeObjectURL(url);
        resolve(pngBlob);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}
