import React from "react";

interface ThroughputChartProps {
  points: number[]; // Primary MB/s history
  secondaryPoints?: number[]; // Secondary MB/s history
  peakLabel: string;
}

function buildSmoothPath(coords: ReadonlyArray<readonly [number, number]>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0][0]} ${coords[0][1]}`;
  let d = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    const cx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

export const ThroughputChart: React.FC<ThroughputChartProps> = ({
  points,
  secondaryPoints = [8, 16, 20, 26, 22, 31, 37, 42, 40, 28],
  peakLabel,
}) => {
  const width = 340;
  const height = 90;
  const maxVal = Math.max(50, ...points, ...secondaryPoints);

  const toCoords = (vals: number[]) =>
    vals.map((val, idx) => {
      const x = (idx / Math.max(vals.length - 1, 1)) * width;
      const y = height - (val / maxVal) * (height - 12) - 4;
      return [x, y] as const;
    });

  const primaryCoords = toCoords(points);
  const secondaryCoords = toCoords(secondaryPoints);

  const primaryLine = buildSmoothPath(primaryCoords);
  const primaryArea = `${primaryLine} L ${width} ${height} L 0 ${height} Z`;

  const secondaryLine = buildSmoothPath(secondaryCoords);
  const secondaryArea = `${secondaryLine} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col">
        <span className="text-xs font-semibold text-[var(--neu-text)]">Live Throughput</span>
        <span className="text-[11px] font-medium text-[var(--neu-text-muted)] mt-0.5">{peakLabel}</span>
      </div>
      <div className="relative flex-1 min-h-[78px] w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="policeArea" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#335C67" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#335C67" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="auburnArea" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#9E2A2B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#9E2A2B" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <line x1="0" y1={height} x2={width} y2={height} stroke="var(--neu-divider)" strokeWidth="1" />

          {secondaryCoords.length > 1 && (
            <>
              <path d={secondaryArea} fill="url(#auburnArea)" />
              <path
                d={secondaryLine}
                fill="none"
                stroke="#9E2A2B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </>
          )}

          {primaryCoords.length > 1 && (
            <>
              <path d={primaryArea} fill="url(#policeArea)" />
              <path
                d={primaryLine}
                fill="none"
                stroke="#335C67"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      </div>
    </div>
  );
};
