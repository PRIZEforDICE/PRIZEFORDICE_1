import { useMemo, useState } from 'react';
import type { DiceChartHistoryPoint, DiceChartPlatformSlug } from '../../types/diceChart';

interface DiceChartGrowthChartProps {
  platform: DiceChartPlatformSlug;
  points: DiceChartHistoryPoint[];
  isEn: boolean;
}

function formatCompactNumber(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString();
}

function formatShortDate(iso: string, isEn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
  });
}

export function DiceChartGrowthChart({ platform, points, isEn }: DiceChartGrowthChartProps) {
  const [mode, setMode] = useState<'metric' | 'rank'>('metric');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    return points
      .filter((pt) => (mode === 'metric' ? pt.metricValue !== null : pt.rank !== null))
      .slice(-45);
  }, [points, mode]);

  const width = 640;
  const height = 220;
  const padL = 50;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const accentColor = platform === 'youtube' ? '#E11D48' : '#10B981';
  const metricTitle =
    platform === 'youtube'
      ? isEn
        ? 'YouTube Views History'
        : 'แนวโน้มยอดวิว YouTube'
      : isEn
        ? 'Spotify Popularity History'
        : 'แนวโน้มดัชนี Spotify Popularity';

  const chartData = useMemo(() => {
    if (series.length === 0) return null;
    const rawValues = series.map((pt) =>
      mode === 'metric' ? Number(pt.metricValue ?? 0) : Number(pt.rank ?? 1)
    );
    const minVal = Math.min(...rawValues);
    const maxVal = Math.max(...rawValues);
    const span = maxVal === minVal ? (mode === 'rank' ? 4 : Math.max(10, maxVal * 0.1 || 10)) : maxVal - minVal;

    const coords = series.map((pt, idx) => {
      const val = rawValues[idx];
      const x = series.length === 1 ? padL + innerW / 2 : padL + (idx / (series.length - 1)) * innerW;
      let yRatio: number;
      if (mode === 'rank') {
        // #1 at top (smaller rank value = higher y position)
        yRatio = 1 - (val - minVal) / (span || 1);
      } else {
        yRatio = (val - minVal) / (span || 1);
      }
      const y = padT + innerH - yRatio * innerH;
      return { pt, val, x, y };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((t) => {
      const val =
        mode === 'rank'
          ? Math.round(minVal + (1 - t) * span)
          : Math.round(minVal + t * span);
      const y = padT + innerH - t * innerH;
      return { val, y };
    });

    return { coords, linePath, areaPath, yTicks };
  }, [series, mode, innerW, innerH]);

  const activePoint =
    chartData && chartData.coords.length > 0
      ? chartData.coords[hoverIdx !== null && hoverIdx < chartData.coords.length ? hoverIdx : chartData.coords.length - 1]
      : null;

  return (
    <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
            {mode === 'metric' ? metricTitle : isEn ? 'Chart Rank History' : 'ประวัติอันดับบนชาร์ต'}
          </h4>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
            {series.length > 0
              ? isEn
                ? `${series.length} recorded snapshots`
                : `บันทึกข้อมูลย้อนหลัง ${series.length} จุดเวลา`
              : isEn
                ? 'No historical snapshots recorded yet'
                : 'ยังไม่มีข้อมูลประวัติย้อนหลังสำหรับช่วงเวลานี้'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#F7F6FA] dark:bg-[#1B1826] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('metric');
              setHoverIdx(null);
            }}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'metric'
                ? 'bg-white dark:bg-[#262235] text-[#22212A] dark:text-[#F4F3F8] shadow-xs font-semibold'
                : 'text-[#777584] dark:text-[#A19DB2]'
            }`}
          >
            {platform === 'youtube' ? (isEn ? 'Views' : 'ยอดวิว') : isEn ? 'Popularity' : 'Popularity'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('rank');
              setHoverIdx(null);
            }}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'rank'
                ? 'bg-white dark:bg-[#262235] text-[#22212A] dark:text-[#F4F3F8] shadow-xs font-semibold'
                : 'text-[#777584] dark:text-[#A19DB2]'
            }`}
          >
            {isEn ? 'Rank' : 'อันดับ'}
          </button>
        </div>
      </div>

      {!chartData ? (
        <div className="h-44 rounded-xl border border-dashed border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#12101A] flex items-center justify-center px-4 text-center">
          <p className="text-xs text-[#777584] dark:text-[#A19DB2] max-w-sm leading-relaxed">
            {isEn
              ? 'Historical trend lines appear automatically after scheduled API syncs or Admin Manual Entry updates.'
              : 'กราฟประวัติจะปรากฏอัตโนมัติเมื่อระบบซิงก์ข้อมูลจาก API หรือแอดมินบันทึกข้อมูล Manual Entry'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF9FC] dark:bg-[#1B1826] border border-[#E6E3EF] dark:border-[#282438] text-xs">
              <div className="flex items-center gap-2 text-[#5E5B6C] dark:text-[#C5C0D8]">
                <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
                  {mode === 'rank' ? `#${activePoint.val}` : activePoint.val.toLocaleString()}
                </span>
                <span>·</span>
                <span>{formatShortDate(activePoint.pt.recordedAt, isEn)}</span>
              </div>
              <span className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                {activePoint.pt.entryType === 'manual' ? 'Manual Entry' : 'Official API'}
              </span>
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-48 sm:h-52 overflow-visible select-none"
            role="img"
            aria-label={metricTitle}
          >
            <defs>
              <linearGradient id={`grad-${platform}-${mode}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.24" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {chartData.yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={tick.y}
                  x2={width - padR}
                  y2={tick.y}
                  stroke="currentColor"
                  className="text-[#ECE9F4] dark:text-[#282438]"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-[#777584] dark:fill-[#A19DB2] text-[10px] tabular-nums"
                >
                  {mode === 'rank' ? `#${tick.val}` : formatCompactNumber(tick.val)}
                </text>
              </g>
            ))}

            {chartData.areaPath && (
              <path d={chartData.areaPath} fill={`url(#grad-${platform}-${mode})`} />
            )}

            {chartData.coords.length > 1 && (
              <path
                d={chartData.linePath}
                fill="none"
                stroke={accentColor}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {chartData.coords.map((c, idx) => {
              const isSelected = activePoint?.pt.id === c.pt.id;
              return (
                <g key={c.pt.id}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isSelected ? 5 : 3}
                    fill={isSelected ? accentColor : '#FFFFFF'}
                    stroke={accentColor}
                    strokeWidth="2"
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onClick={() => setHoverIdx(idx)}
                  />
                  {(idx === 0 || idx === chartData.coords.length - 1 || idx === Math.floor(chartData.coords.length / 2)) && (
                    <text
                      x={c.x}
                      y={height - 10}
                      textAnchor="middle"
                      className="fill-[#777584] dark:fill-[#A19DB2] text-[10px]"
                    >
                      {formatShortDate(c.pt.recordedAt, isEn)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
