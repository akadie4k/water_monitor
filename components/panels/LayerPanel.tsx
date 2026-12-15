import { useId } from "react";
import Icon from "@/components/ui/Icon";
import type { Basemap } from "@/components/map/LakeMap";
import { RAMPS } from "@/lib/indices";
import type { OverlayKind, Source } from "@/lib/types";
import { cn } from "@/lib/cn";

const LANDSAT_OPTIONS: ReadonlyArray<{ kind: OverlayKind; label: string; estimate?: boolean }> = [
  { kind: "lst", label: "อุณหภูมิผิวน้ำ (°C)", estimate: true },
  { kind: "truecolor", label: "ภาพสีจริง" },
];
const S2_OPTIONS: ReadonlyArray<{ kind: OverlayKind; label: string; estimate?: boolean }> = [
  { kind: "ndti", label: "NDTI ดัชนีความขุ่น" },
  { kind: "turb", label: "ความขุ่นโดยประมาณ (FNU)", estimate: true },
  { kind: "ndci", label: "NDCI ดัชนีคลอโรฟิลล์" },
  { kind: "chla", label: "คลอโรฟิลล์-a โดยประมาณ (µg/L)", estimate: true },
  { kind: "truecolor", label: "ภาพสีจริง" },
];
const TRUE_SWATCH = "linear-gradient(90deg,#3f5566,#6f6a52,#a89a7a)";

export interface LayerPanelProps {
  kind: OverlayKind;
  onKind: (k: OverlayKind) => void;
  opacity: number;
  onOpacity: (v: number) => void;
  basemap: Basemap;
  onBasemap: (b: Basemap) => void;
  /** กำลังสร้างภาพซ้อนที่ Earth Engine */
  loading?: boolean;
  error?: string | null;
  /** แหล่งภาพ: กำหนดชั้นข้อมูลที่เลือกได้ */
  source?: Source;
  className?: string;
}

/** เลือกชั้นข้อมูลบนแผนที่ + สเกลสี + ความทึบ + แผนที่ฐาน */
export default function LayerPanel({
  kind,
  onKind,
  opacity,
  onOpacity,
  basemap,
  onBasemap,
  loading,
  error,
  source = "s2",
  className,
}: LayerPanelProps) {
  const id = useId();
  const OPTIONS = source === "landsat" ? LANDSAT_OPTIONS : S2_OPTIONS;
  const ramp = kind === "truecolor" ? null : RAMPS[kind];

  return (
    <section
      aria-labelledby={`${id}-t`}
      className={cn("panel flex h-full flex-col justify-between overflow-y-auto p-3.5", className)}
    >
      {/* กลุ่มเนื้อหาด้านบน */}
      <div>
        <h2 id={`${id}-t`} className="flex items-center gap-2 px-1 text-[15px] font-semibold">
          <Icon name="layers" size={14} className="text-lake" />
          ชั้นข้อมูลบนแผนที่
        </h2>

        {/* ตัวเลือกชั้นข้อมูล: แยกหลอดสีด้านบน และชื่อด้านล่าง (2 คอลัมน์) */}
        <div role="radiogroup" aria-labelledby={`${id}-t`} className="mt-2.5 grid grid-cols-2 gap-1.5">
          {OPTIONS.map((o, idx) => {
            const r = o.kind === "truecolor" ? null : RAMPS[o.kind];
            const on = kind === o.kind;
            // ถ้ารายการสุดท้ายเป็นเลขคี่ (เช่น 5 รายการ) ให้ขยายเต็ม 2 คอลัมน์เพื่อความสมดุล
            const isLastOdd = idx === OPTIONS.length - 1 && OPTIONS.length % 2 !== 0;

            return (
              <label
                key={o.kind}
                className={cn(
                  "flex cursor-pointer flex-col justify-between rounded-control border p-2 transition-all",
                  isLastOdd && "col-span-2",
                  on
                    ? "border-lake bg-lake-soft/80 text-ink shadow-xs ring-1 ring-lake/30"
                    : "border-slate-200/80 bg-white text-body hover:border-slate-300 hover:bg-haze/70",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-layer`}
                  checked={on}
                  onChange={() => onKind(o.kind)}
                  className="sr-only"
                />

                {/* แถวบน: หลอดสีแนวนอน + จุดสถานะ/ป้ายประมาณ */}
                <div className="flex w-full items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2 flex-1 rounded-full shadow-inner"
                    style={{
                      background: r ? `linear-gradient(90deg, ${r.palette.join(",")})` : TRUE_SWATCH,
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-3.5 shrink-0 place-items-center rounded-full border-2",
                      on ? "border-lake" : "border-line",
                    )}
                  >
                    {on && <span className="size-1.5 rounded-full bg-lake" />}
                  </span>
                </div>

                {/* แถวล่าง: ชื่อชั้นข้อมูล + ป้ายกำกับ */}
                <div className="mt-1.5 flex items-start justify-between gap-1">
                  <span className={cn("text-xs leading-snug", on ? "font-semibold text-ink" : "font-medium")}>
                    {o.label}
                  </span>
                  {o.estimate && (
                    <span className="shrink-0 rounded-full bg-buoy-soft px-1.5 text-[10px] leading-4 font-medium text-buoy-deep">
                      ประมาณ
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        {/* สเกลสีของชั้นที่เลือก */}
        <div className="mt-2.5 rounded-control bg-haze px-3 py-2 text-xs" aria-live="polite">
          {loading ? (
            <p className="flex items-center gap-2 text-lake">
              <Icon name="refresh" spin size={12} /> กำลังสร้างภาพซ้อนที่ Earth Engine…
            </p>
          ) : error ? (
            <p className="flex items-start gap-2 text-bad" role="alert">
              <Icon name="error" size={12} className="mt-0.5" /> สร้างภาพซ้อนไม่สำเร็จ: {error}
            </p>
          ) : ramp ? (
            <>
              <span
                aria-hidden="true"
                className="block h-2 rounded-full"
                style={{ background: `linear-gradient(90deg, ${ramp.palette.join(",")})` }}
              />
              <span className="mt-1.5 flex justify-between text-muted tabular-nums">
                <span>
                  {ramp.min} {ramp.lowLabel}
                </span>
                <span>
                  {ramp.highLabel} {ramp.max}
                  {ramp.unit && ` ${ramp.unit}`}
                </span>
              </span>
            </>
          ) : (
            <p className="text-muted">
              สีจริงจากแบนด์{source === "landsat" ? " SR_B4, SR_B3, SR_B2 ของ Landsat" : " B4, B3, B2"} ใช้ดูเมฆ ตะกอน และสีน้ำด้วยตา
            </p>
          )}
        </div>
      </div>

      {/* กลุ่มควบคุมด้านล่าง */}
      <div className="mt-3 border-t border-slate-100 pt-2.5">
        <label className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1.5 px-1 text-[13px] text-muted">
          <span>ความทึบภาพซ้อน</span>
          <output className="font-medium text-ink tabular-nums">{Math.round(opacity * 100)}%</output>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => onOpacity(Number(e.target.value))}
            className="col-span-2 w-full"
          />
        </label>

        <div
          role="radiogroup"
          aria-label="แผนที่ฐาน"
          className="mt-2.5 grid grid-cols-2 gap-1 rounded-control bg-haze p-1"
        >
          {(["osm", "sat"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={basemap === b}
              onClick={() => onBasemap(b)}
              className={cn(
                "min-h-9 rounded-[9px] text-[13px] transition-colors",
                basemap === b ? "bg-night font-medium text-white shadow-sm" : "text-body hover:bg-white",
              )}
            >
              {b === "osm" ? "แผนที่ถนน" : "ภาพถ่ายดาวเทียม"}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}