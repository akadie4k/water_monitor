"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export interface DoAiPoint {
  time: string;
  actual?: number;
  predicted?: number;
  upper?: number;
  lower?: number;
}

export interface DoAiChartCardProps {
  points: DoAiPoint[];
  insight?: string;
  modelTag?: string;
  loading?: boolean;
  className?: string;
}

const SAFE_THRESHOLD = 5.0;

function DoForecastSvg({
  points,
  expanded = false,
}: {
  points: DoAiPoint[];
  expanded?: boolean;
}) {
  if (points.length < 2) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        ข้อมูลไม่เพียงพอสำหรับสร้างกราฟ
      </p>
    );
  }

  const W = expanded ? 760 : 900;
  const H = expanded ? 300 : 195;
  const padL = expanded ? 44 : 40;
  const padR = expanded ? 24 : 20;
  const padT = expanded ? 24 : 16;
  const padB = expanded ? 34 : 26;

  const allVals = [
    SAFE_THRESHOLD,
    ...points.flatMap((p) =>
      [p.actual, p.predicted, p.upper, p.lower].filter((v): v is number => v != null),
    ),
  ];
  const minVal = allVals.length
    ? Math.max(0, Math.floor((Math.min(...allVals) - 0.6) * 10) / 10)
    : 3;
  const maxVal = allVals.length
    ? Math.ceil((Math.max(...allVals) + 0.6) * 10) / 10
    : 9;
  const span = maxVal - minVal || 1;

  const toX = (idx: number) =>
    padL +
    (points.length > 1
      ? (idx / (points.length - 1)) * (W - padL - padR)
      : (W - padL - padR) / 2);
  const toY = (val: number) => H - padB - ((val - minVal) / span) * (H - padT - padB);

  const thresholdY = toY(SAFE_THRESHOLD);

  const actualCoords = points
    .map((p, i) => (p.actual != null ? { x: toX(i), y: toY(p.actual), val: p.actual } : null))
    .filter((v): v is { x: number; y: number; val: number } => v !== null);

  const actualLine = actualCoords
    .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const actualArea =
    actualCoords.length > 1
      ? `${actualLine} L${actualCoords[actualCoords.length - 1].x.toFixed(1)},${H - padB} L${actualCoords[0].x.toFixed(1)},${H - padB} Z`
      : "";

  const predCoords = points
    .map((p, i) =>
      p.predicted != null ? { x: toX(i), y: toY(p.predicted), val: p.predicted } : null,
    )
    .filter((v): v is { x: number; y: number; val: number } => v !== null);

  const predLine = predCoords
    .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const bandPts = points
    .map((p, i) =>
      p.upper != null && p.lower != null
        ? { x: toX(i), yTop: toY(p.upper), yBot: toY(p.lower) }
        : null,
    )
    .filter((v): v is { x: number; yTop: number; yBot: number } => v !== null);

  const bandPath =
    bandPts.length > 1
      ? [
          ...bandPts.map((b, i) => `${i === 0 ? "M" : "L"}${b.x.toFixed(1)},${b.yTop.toFixed(1)}`),
          ...[...bandPts].reverse().map((b) => `L${b.x.toFixed(1)},${b.yBot.toFixed(1)}`),
          "Z",
        ].join(" ")
      : "";

  const yTicks = expanded
    ? [maxVal, minVal + span * 0.75, minVal + span * 0.5, minVal + span * 0.25, minVal]
    : [maxVal, minVal + span * 0.5, minVal];

  const gradId = expanded ? "do-blue-whitecard-lg" : "do-blue-whitecard-sm";

  return (
    <svg
      key={expanded ? "svg-expanded" : "svg-compact"}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      className={
        expanded
          ? "block h-[280px] w-full sm:h-[320px]"
          : "block h-full w-full"
      }
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {yTicks.map((v, idx) => {
        const y = toY(v);
        return (
          <g key={idx}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={y + 3.5}
              textAnchor="end"
              className={cn(
                "fill-slate-400 tabular-nums",
                expanded ? "text-[11px]" : "text-[10.5px]",
              )}
            >
              {v.toFixed(1)}
            </text>
          </g>
        );
      })}

      {SAFE_THRESHOLD >= minVal && SAFE_THRESHOLD <= maxVal && (
        <g>
          <line
            x1={padL}
            y1={thresholdY}
            x2={W - padR}
            y2={thresholdY}
            stroke="#d97706"
            strokeOpacity="0.75"
            strokeWidth={expanded ? "1.4" : "1.2"}
            strokeDasharray="3 3"
          />
          <text
            x={W - padR}
            y={thresholdY - 5}
            textAnchor="end"
            className={cn(
              "fill-amber-700 font-medium",
              expanded ? "text-[11px]" : "text-[10px]",
            )}
          >
            เกณฑ์ขั้นต่ำ 5.0 mg/L
          </text>
        </g>
      )}

      {bandPath && <path d={bandPath} fill="#3b82f6" fillOpacity="0.15" />}
      {actualArea && <path d={actualArea} fill={`url(#${gradId})`} />}

      {actualLine && (
        <path
          d={actualLine}
          fill="none"
          stroke="#1d4ed8"
          strokeWidth={expanded ? "3" : "2.5"}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {predLine && (
        <path
          d={predLine}
          fill="none"
          stroke="#3b82f6"
          strokeWidth={expanded ? "3" : "2.5"}
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {actualCoords.map((c, i) => {
        const isLast = i === actualCoords.length - 1;
        return (
          <g key={`a-${i}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r={expanded ? (isLast ? 5 : 3.8) : isLast ? 4 : 3}
              fill={isLast ? "#1d4ed8" : "#ffffff"}
              stroke="#1d4ed8"
              strokeWidth="2"
            />
            {expanded && (
              <text
                x={c.x}
                y={c.y - 9}
                textAnchor="middle"
                className="fill-blue-900 text-[11px] font-semibold tabular-nums"
              >
                {c.val.toFixed(2)}
              </text>
            )}
          </g>
        );
      })}

      {predCoords.slice(1).map((c, i) => {
        const isLast = i === predCoords.length - 2;
        return (
          <g key={`p-${i}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r={expanded ? (isLast ? 5 : 3.8) : isLast ? 4 : 3}
              fill="#3b82f6"
              stroke="#ffffff"
              strokeWidth="1.8"
            />
            {expanded && (
              <text
                x={c.x}
                y={c.y - 9}
                textAnchor="middle"
                className="fill-blue-600 text-[11px] font-semibold tabular-nums"
              >
                {c.val.toFixed(2)}
              </text>
            )}
          </g>
        );
      })}

      {points.map((p, i) => {
        const showLabel =
          expanded ||
          i === 0 ||
          i === points.length - 1 ||
          i === actualCoords.length - 1 ||
          points.length <= 8;
        if (!showLabel) return null;
        return (
          <text
            key={`t-${i}`}
            x={toX(i)}
            y={H - (expanded ? 8 : 6)}
            textAnchor="middle"
            className={cn(
              "fill-slate-500 tabular-nums",
              expanded ? "text-[11px]" : "text-[10.5px]",
            )}
          >
            {p.time}
          </text>
        );
      })}
    </svg>
  );
}

export default function DoAiChartCard({
  points,
  insight,
  modelTag = "AI Forecast · +3 ชม.",
  loading = false,
  className,
}: DoAiChartCardProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!zoomed) return;

    // ล็อกไม่ให้หน้าเว็บด้านหลังเลื่อนตามขณะเปิดดูกราฟขยาย
    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(false);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [zoomed]);

  const actualPts = points.filter((p) => p.actual != null);
  const predPts = points.filter((p) => p.predicted != null);

  const latestActual = actualPts.length > 0 ? actualPts[actualPts.length - 1].actual! : null;
  const forecastEnd = predPts.length > 0 ? predPts[predPts.length - 1] : null;
  const delta =
    latestActual != null && forecastEnd?.predicted != null
      ? forecastEnd.predicted - latestActual
      : null;

  const minForecast =
    predPts.length > 0 ? Math.min(...predPts.map((p) => p.predicted!)) : latestActual;
  const risk =
    minForecast == null
      ? "unknown"
      : minForecast < 3.5
        ? "bad"
        : minForecast < SAFE_THRESHOLD
          ? "warn"
          : "good";

  const riskBadge = {
    good: { text: "แนวโน้มปกติ", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    warn: { text: "เฝ้าระวัง DO ลด", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    bad: { text: "เสี่ยงขาดออกซิเจน", cls: "bg-rose-50 text-rose-700 border-rose-200" },
    unknown: { text: "รอข้อมูล", cls: "bg-slate-100 text-muted border-slate-200" },
  }[risk];

  const autoInsight =
    insight ??
    (forecastEnd?.predicted != null && delta != null
      ? `AI คาดการณ์ DO เวลา ${forecastEnd.time} น. อยู่ที่ ${forecastEnd.predicted.toFixed(2)} mg/L (${delta >= 0 ? "+" : ""}${delta.toFixed(2)} mg/L) ${
          forecastEnd.predicted >= SAFE_THRESHOLD
            ? "ยังคงสูงกว่าเกณฑ์มาตรฐาน 5.0 mg/L"
            : "ต่ำกว่าเกณฑ์แนะนำ ควรเตรียมเปิดเครื่องเติมอากาศ"
        }`
      : "กำลังรวบรวมข้อมูลย้อนหลังเพื่อประมวลผลแนวโน้มออกซิเจนละลายน้ำ");

  const modalContent = zoomed ? (
    <div
      onClick={() => setZoomed(false)}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="กราฟพยากรณ์ค่า DO แบบขยาย"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-4xl rounded-panel border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600" />
              <h3 className="text-lg font-semibold text-ink">
                กราฟวิเคราะห์และพยากรณ์ค่าออกซิเจนละลายน้ำ (DO)
              </h3>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  riskBadge.cls,
                )}
              >
                {riskBadge.text}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {modelTag} · แถบสีฟ้าแสดงช่วงความเชื่อมั่นของการพยากรณ์ (Confidence Interval)
            </p>
          </div>

          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="ปิดหน้าต่างขยายกราฟ"
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-slate-200"
          >
            <span>ปิด (ESC)</span>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <span className="h-1 w-4 rounded-full bg-blue-700" />
            ค่าจริงจากเซนเซอร์ทุ่น (mg/L)
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-blue-500" />
            ค่าพยากรณ์ AI ล่วงหน้า
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-4 rounded border border-blue-300 bg-blue-500/15" />
            ช่วงความเชื่อมั่น AI (Upper–Lower)
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dotted border-amber-600" />
            เกณฑ์มาตรฐานขั้นต่ำ (5.0 mg/L)
          </span>
        </div>

        <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-4">
          <DoForecastSvg points={points} expanded />
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-slate-700 sm:flex-row sm:items-center">
          <p className="leading-relaxed">{autoInsight}</p>
          <div className="flex shrink-0 gap-4 border-t border-blue-200/70 pt-2 text-xs tabular-nums sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
            <div>
              <span className="block text-muted">ค่าจริงล่าสุด</span>
              <strong className="text-base text-blue-800">
                {latestActual != null ? `${latestActual.toFixed(2)} mg/L` : "—"}
              </strong>
            </div>
            <div>
              <span className="block text-muted">คาดการณ์ปลายช่วง</span>
              <strong className="text-base text-blue-600">
                {forecastEnd?.predicted != null ? `${forecastEnd.predicted.toFixed(2)} mg/L` : "—"}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <section
        aria-label="การวิเคราะห์ DO ด้วย AI"
        className={cn(
          "flex flex-col overflow-hidden rounded-panel border border-slate-200/80 bg-white p-4 shadow-float sm:p-5",
          className,
        )}
      >
        {loading ? (
          <div className="flex flex-1 flex-col space-y-2.5" aria-hidden="true">
            <div className="h-4 w-36 animate-pulse rounded bg-slate-100" />
            <div className="h-[205px] w-full animate-pulse rounded-2xl bg-slate-100 sm:h-[220px]" />
          </div>
        ) : (
          <>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <span className="inline-block h-2 w-2 rounded-full bg-blue-600" />
                  AI วิเคราะห์แนวโน้ม DO
                </span>
                <span className="text-xl font-bold text-ink tabular-nums">
                  {forecastEnd?.predicted != null
                    ? `${forecastEnd.predicted.toFixed(2)} mg/L`
                    : latestActual != null
                      ? `${latestActual.toFixed(2)} mg/L`
                      : "—"}
                </span>
                {delta != null && (
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      delta >= 0 ? "text-emerald-600" : "text-amber-600",
                    )}
                  >
                    {delta >= 0 ? `▲ +${delta.toFixed(2)}` : `▼ ${delta.toFixed(2)}`}
                  </span>
                )}
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                    riskBadge.cls,
                  )}
                >
                  {riskBadge.text}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-muted">
                <span className="hidden items-center gap-1.5 sm:flex">
                  <span className="h-0.5 w-3 rounded-full bg-blue-700" />
                  ค่าจริง
                </span>
                <span className="hidden items-center gap-1.5 sm:flex">
                  <span className="w-3 border-t-2 border-dashed border-blue-500" />
                  AI พยากรณ์
                </span>
                <span className="hidden items-center gap-1.5 md:flex">
                  <span className="h-2.5 w-3 rounded border border-blue-300 bg-blue-500/15" />
                  ช่วงความเชื่อมั่น
                </span>
                <button
                  type="button"
                  onClick={() => setZoomed(true)}
                  title="ขยายดูกราฟขนาดใหญ่"
                  className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:bg-slate-200/80"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                  ขยายกราฟ
                </button>
              </div>
            </div>

            <div
              onClick={() => setZoomed(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setZoomed(true);
                }
              }}
              title="คลิกเพื่อขยายกราฟ"
              className="mt-2.5 flex h-[205px] w-full shrink-0 cursor-zoom-in items-center rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 transition-all hover:border-blue-400 sm:h-[220px]"
            >
              <DoForecastSvg points={points} />
            </div>

            <div className="mt-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2 text-xs text-slate-700">
              <p className="leading-relaxed">{autoInsight}</p>
              <span className="shrink-0 text-[11px] font-medium text-blue-700 tabular-nums">
                {modelTag}
              </span>
            </div>
          </>
        )}
      </section>

      {typeof document !== "undefined" && modalContent
        ? createPortal(modalContent, document.body)
        : null}
    </>
  );
}