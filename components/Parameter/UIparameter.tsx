import type { ReactNode } from "react";
import { toDate } from "@/lib/format";
import { cn } from "@/lib/cn";

const DATE_TIME = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export type BuoyParamKey = "temp" | "ph" | "do" | "turbidity" | "tds";

export interface BuoyReading {
  recorded_at: string;
  battery_pct?: number;
  temp: number | null;
  ph: number | null;
  do: number | null;
  turbidity: number | null;
  tds: number | null;
}

interface ParamMeta {
  key: BuoyParamKey;
  label: string;
  unit: string;
  digits: number;
  check: (v: number) => "good" | "warn" | "bad";
}

const PARAMETERS: ReadonlyArray<ParamMeta> = [
  {
    key: "temp",
    label: "อุณหภูมิน้ำ",
    unit: "°C",
    digits: 1,
    check: (v) => (v >= 25 && v <= 32 ? "good" : v >= 22 && v <= 35 ? "warn" : "bad"),
  },
  {
    key: "ph",
    label: "ค่า pH",
    unit: "",
    digits: 2,
    check: (v) => (v >= 6.5 && v <= 8.5 ? "good" : v >= 6.0 && v <= 9.0 ? "warn" : "bad"),
  },
  {
    key: "do",
    label: "ออกซิเจน (DO)",
    unit: "mg/L",
    digits: 2,
    check: (v) => (v >= 5.0 ? "good" : v >= 3.0 ? "warn" : "bad"),
  },
  {
    key: "turbidity",
    label: "ความขุ่น",
    unit: "NTU",
    digits: 1,
    check: (v) => (v <= 25 ? "good" : v <= 50 ? "warn" : "bad"),
  },
  {
    key: "tds",
    label: "ค่า TDS",
    unit: "ppm",
    digits: 0,
    check: (v) => (v <= 500 ? "good" : v <= 1000 ? "warn" : "bad"),
  },
];

const STATUS_STYLE = {
  good: {
    dot: "bg-emerald-500",
    stroke: "#059669",
    strokeActive: "#60a5fa",
    text: "ปกติ",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    badgeActive: "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30",
    cardBorder: "border-slate-200/80 hover:border-blue-400",
  },
  warn: {
    dot: "bg-amber-500",
    stroke: "#d97706",
    strokeActive: "#fbbf24",
    text: "เฝ้าระวัง",
    badge: "bg-amber-50 text-amber-700 border border-amber-200",
    badgeActive: "bg-amber-500/20 text-amber-300 border border-amber-400/30",
    cardBorder: "border-amber-300 hover:border-amber-400",
  },
  bad: {
    dot: "bg-rose-500",
    stroke: "#e11d48",
    strokeActive: "#fb7185",
    text: "ผิดปกติ",
    badge: "bg-rose-50 text-rose-700 border border-rose-200",
    badgeActive: "bg-rose-500/20 text-rose-300 border border-rose-400/30",
    cardBorder: "border-rose-300 hover:border-rose-400",
  },
} as const;

function fmtVal(v: number | null | undefined, digits: number): string {
  if (v == null || Number.isNaN(v)) return "—";
  return v.toFixed(digits);
}

/** หลอดแสดงระดับแบตเตอรี่พร้อมขั้วแบตและแถบสีตามระดับพลังงาน (ขนาดใหญ่ชัดเจน) */
function BatteryIndicator({ pct }: { pct: number }) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const isLow = clamped <= 20;
    const isMid = clamped > 20 && clamped <= 50;
  
    const fillCls = isLow
      ? "bg-rose-500"
      : isMid
        ? "bg-amber-500"
        : "bg-emerald-500";
  
    const pillCls = isLow
      ? "border-rose-200 bg-rose-50/80 text-rose-700"
      : isMid
        ? "border-amber-200 bg-amber-50/80 text-amber-700"
        : "border-slate-200 bg-slate-50 text-slate-700";
  
    return (
      <div
        className={cn(
          "inline-flex items-center gap-2.5 rounded-full border px-3 py-1 font-medium tabular-nums",
          pillCls,
        )}
        title={`แบตเตอรี่ทุ่น ${clamped}%`}
      >
        <span className="text-xs text-muted">แบตเตอรี่</span>
  
        {/* ตัวหลอดแบตเตอรี่ขนาดใหญ่ขึ้น */}
        <div className="flex items-center" aria-hidden="true">
          <div className="relative h-4 w-10 overflow-hidden rounded-[5px] border-[1.5px] border-slate-400/90 bg-white p-[2px]">
            <div
              className={cn("h-full rounded-[2.5px] transition-all duration-300", fillCls)}
              style={{ width: `${clamped}%` }}
            />
          </div>
          {/* ขั้วบวกด้านขวา */}
          <span className="ml-[2px] h-2 w-[3px] rounded-r-[2px] bg-slate-400/90" />
        </div>
  
        {/* ตัวเลขเปอร์เซ็นต์ขนาดใหญ่เด่นชัด */}
        <strong className="text-sm leading-none font-bold tracking-tight">
          {clamped}%
        </strong>
      </div>
    );
  }

/** กราฟเส้นคมชัดพร้อมเส้นประอ้างอิง จุดข้อมูล และค่า Min–Max */
function MiniSparkline({
  values,
  color,
  id,
  digits,
  active,
}: {
  values: number[];
  color: string;
  id: string;
  digits: number;
  active?: boolean;
}) {
  if (values.length < 2) {
    return (
      <div className="mt-2.5 flex h-10 items-center">
        <div className="h-[1.5px] w-full rounded-full bg-slate-200/80" />
      </div>
    );
  }

  const w = 160;
  const h = 40;
  const padX = 6;
  const padY = 6;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const pts = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * (w - padX * 2);
    const y = h - padY - ((v - min) / span) * (h - padY * 2);
    return { x, y };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${h} L${pts[0].x.toFixed(1)},${h} Z`;
  const last = pts[pts.length - 1];
  const gradId = `spark-grad-${id}`;
  const gridColor = active ? "rgba(255,255,255,0.14)" : "#e2e8f0";

  return (
    <div className="mt-2.5">
      <div
        className={cn(
          "rounded-xl px-1.5 py-1",
          active ? "bg-white/5" : "border border-slate-100 bg-white",
        )}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-10 w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke={gridColor} strokeWidth="1" strokeDasharray="3 3" />
          <line x1={padX} y1={h / 2} x2={w - padX} y2={h / 2} stroke={gridColor} strokeWidth="1" strokeDasharray="3 3" />
          <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke={gridColor} strokeWidth="1" strokeDasharray="3 3" />

          <path d={areaPath} fill={`url(#${gradId})`} />

          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {pts.slice(0, -1).map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r="2.2"
              fill={active ? "#0f172a" : "#ffffff"}
              stroke={color}
              strokeWidth="1.8"
            />
          ))}

          <circle
            cx={last.x}
            cy={last.y}
            r="3.8"
            fill={color}
            stroke={active ? "#0f172a" : "#ffffff"}
            strokeWidth="1.8"
          />
        </svg>
      </div>

      <div
        className={cn(
          "mt-1 flex items-center justify-between text-[10px] tabular-nums",
          active ? "text-[#a9b6cf]" : "text-slate-400",
        )}
      >
        <span>ต่ำสุด {min.toFixed(digits)}</span>
        <span>สูงสุด {max.toFixed(digits)}</span>
      </div>
    </div>
  );
}

export interface UiParameterProps {
  reading: BuoyReading | null;
  history?: BuoyReading[];
  selectedParam?: BuoyParamKey | null;
  onSelectParam?: (key: BuoyParamKey) => void;
  loading: boolean;
  footer?: ReactNode;
  className?: string;
}

export default function UiParameter({
  reading,
  history,
  selectedParam,
  onSelectParam,
  loading,
  footer,
  className,
}: UiParameterProps) {
  let validCount = 0;
  let goodCount = 0;

  if (reading) {
    for (const p of PARAMETERS) {
      const val = reading[p.key];
      if (val != null) {
        validCount++;
        if (p.check(val) === "good") goodCount++;
      }
    }
  }

  const healthPct = validCount > 0 ? Math.round((goodCount / validCount) * 100) : 0;

  return (
    <section
      aria-label="ค่าคุณภาพน้ำจากทุ่น"
      className={cn(
        "rounded-panel border border-slate-200/80 bg-white px-4 py-3.5 shadow-float sm:px-5",
        className,
      )}
    >
      {loading ? (
        <div className="grid grid-cols-5 gap-2.5" aria-hidden="true">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : !reading ? (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-semibold text-ink">ยังไม่มีข้อมูลเซนเซอร์จากทุ่น</p>
          <p className="text-xs text-muted">รอรับสัญญาณหรือกดดึงข้อมูลล่าสุด</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-ink">
              <span
                className={cn(
                  "inline-block h-2.5 w-2.5 rounded-full",
                  healthPct >= 80
                    ? "bg-lake"
                    : healthPct >= 50
                      ? "bg-buoy"
                      : "bg-bad",
                )}
              />
              <span className="text-sm font-semibold text-ink">ค่าคุณภาพน้ำจากทุ่น</span>
              <span className="text-muted tabular-nums">
                · อัปเดต {DATE_TIME.format(toDate(reading.recorded_at))} น.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {reading.battery_pct != null && (
                <BatteryIndicator pct={reading.battery_pct} />
              )}

              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600 tabular-nums">
                อยู่ในเกณฑ์ปกติ <strong className="font-semibold text-ink">{goodCount}/{validCount}</strong> ค่า
              </span>
            </div>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {PARAMETERS.map((p, idx) => {
              const val = reading[p.key];
              const on = selectedParam === p.key;
              const status = val != null ? STATUS_STYLE[p.check(val)] : null;
              const isLast = idx === PARAMETERS.length - 1;

              const series = (history ?? [])
                .map((item) => item[p.key])
                .filter((v): v is number => v != null && !Number.isNaN(v));

              if (val != null && (series.length === 0 || series[series.length - 1] !== val)) {
                series.push(val);
              }

              const strokeColor = status
                ? on
                  ? status.strokeActive
                  : status.stroke
                : "#64748b";

              return (
                <div
                  key={p.key}
                  onClick={onSelectParam ? () => onSelectParam(p.key) : undefined}
                  className={cn(
                    "min-w-0 rounded-2xl border px-3.5 py-3 shadow-xs transition-all",
                    // บนมือถือ (2 คอลัมน์) ให้การ์ดใบที่ 5 กว้างเต็มแถวเพื่อไม่ให้แหว่ง
                    isLast && "col-span-2 sm:col-span-1",
                    onSelectParam && "cursor-pointer",
                    on
                      ? "border-night bg-night text-white ring-2 ring-blue-500/40"
                      : cn("bg-slate-50/90 text-ink", status ? status.cardBorder : "border-slate-200/80"),
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <dt
                      className={cn(
                        "truncate text-xs font-medium",
                        on ? "text-[#a9b6cf]" : "text-muted",
                      )}
                    >
                      {p.label}
                    </dt>
                    {status && (
                      <span
                        className={cn(
                          "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          on ? status.badgeActive : status.badge,
                        )}
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
                        {status.text}
                      </span>
                    )}
                  </div>

                  <dd className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                    <span
                      className={cn(
                        "text-2xl leading-none font-bold tracking-tight",
                        on ? "text-white" : "text-ink",
                      )}
                    >
                      {fmtVal(val, p.digits)}
                    </span>
                    {p.unit && (
                      <span
                        className={cn(
                          "text-xs font-medium",
                          on ? "text-[#a9b6cf]" : "text-muted",
                        )}
                      >
                        {p.unit}
                      </span>
                    )}
                  </dd>

                  <MiniSparkline
                    values={series}
                    color={strokeColor}
                    id={p.key}
                    digits={p.digits}
                    active={on}
                  />
                </div>
              );
            })}
          </dl>
        </>
      )}

      {footer && <div className="mt-3 border-t border-slate-200/80 pt-3">{footer}</div>}
    </section>
  );
}