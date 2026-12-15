import type { ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import type { IconName } from "@/lib/icons";
import { toDate } from "@/lib/format";
import { RAMPS, clearPct, clearTone, fmtIndex, type RampKind } from "@/lib/indices";
import type { OverlayKind, Scene } from "@/lib/types";
import { cn } from "@/lib/cn";

const BIG_DATE = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "long", year: "numeric" });
const TIME = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });

const READOUTS: ReadonlyArray<{ kind: RampKind; label: string }> = [
  { kind: "ndti", label: "NDTI" },
  { kind: "turb", label: "ความขุ่น" },
  { kind: "ndci", label: "NDCI" },
  { kind: "chla", label: "คลอโรฟิลล์-a" },
];

const SKY: Record<ReturnType<typeof clearTone>, { icon: IconName; bar: string; text: string }> = {
  good: { icon: "sun", bar: "bg-lake", text: "ฟ้าโปร่ง" },
  warn: { icon: "cloudSun", bar: "bg-buoy", text: "มีเมฆบางส่วน" },
  bad: { icon: "cloud", bar: "bg-bad", text: "เมฆมาก" },
};

export interface SceneCardProps {
  scene: Scene | null;
  kind: OverlayKind;
  loading: boolean;
  /** ปุ่มดึงภาพใหม่ + เวลาที่ดึงล่าสุด */
  footer?: ReactNode;
  className?: string;
}

/** การ์ดพื้นหลังสีขาว: วันที่ของภาพที่เลือก ฟ้าโปร่งแค่ไหน และค่าที่จุดทุ่น */
export default function SceneCard({ scene, kind, loading, footer, className }: SceneCardProps) {
  const pct = scene ? clearPct(scene.clear_frac) : 0;
  const landsat = scene?.source === "landsat";
  const sky = SKY[clearTone(pct)];

  return (
    <section
      aria-label="ภาพที่เลือก"
      className={cn(
        "relative z-10 flex flex-col justify-between rounded-panel border border-slate-200/80 bg-white p-4 shadow-float sm:p-5",
        className,
      )}
    >
      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
          <div className="h-9 w-48 animate-pulse rounded bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : !scene ? (
        <div>
          <p className="text-lg font-semibold text-ink">ยังไม่มีภาพ</p>
          <p className="mt-1 text-sm text-muted">กดดึงภาพใหม่ ระบบจะเรียกภาพ Sentinel-2 ย้อนหลังของสระนี้มาให้</p>
        </div>
      ) : (
        <div>
          <p className="text-[13px] text-muted">{landsat ? "ภาพ Landsat วันที่" : "ภาพดาวเทียมวันที่"}</p>
          <h2 className="mt-0.5 text-[24px] leading-tight font-semibold text-ink sm:text-[26px]">
            {BIG_DATE.format(toDate(scene.datetime))}
          </h2>
          <p className="mt-1 text-[13px] text-muted tabular-nums">
            ผ่านเมื่อ {TIME.format(toDate(scene.datetime))} น. {landsat ? `ดาวเทียม ${scene.tile}` : `ไทล์ ${scene.tile}`}
          </p>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Icon name={sky.icon} size={14} />
                {sky.text}เหนือสระ
              </span>
              <span className="font-semibold text-ink tabular-nums">{pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div className={cn("h-full rounded-full", sky.bar)} style={{ width: `${pct}%` }} />
            </div>
          </div>

          {landsat && scene.buoy_has_data ? (
            <LandsatReadouts scene={scene} />
          ) : scene.buoy_has_data ? (
            <dl className="mt-3.5 grid grid-cols-2 gap-2">
              {READOUTS.map((r) => {
                const ramp = RAMPS[r.kind];
                const v = ramp.read(scene);
                const on = kind === r.kind;
                return (
                  <div
                    key={r.kind}
                    className={cn(
                      "rounded-2xl border px-3 py-2 transition-colors",
                      on
                        ? "border-night bg-night text-white shadow-sm"
                        : "border-slate-200/80 bg-slate-50/90 text-ink",
                    )}
                  >
                    <dt className={cn("text-xs", on ? "text-[#a9b6cf]" : "text-muted")}>{r.label}</dt>
                    <dd className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                      <span className="text-[20px] leading-none font-semibold">
                        {ramp.estimate && v != null ? "≈" : ""}
                        {fmtIndex(v, ramp.digits)}
                      </span>
                      {ramp.unit && (
                        <span className={cn("text-xs", on ? "text-[#a9b6cf]" : "text-muted")}>
                          {ramp.unit}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <p className="mt-3.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm text-body">
              {landsat && scene.qc_note ? scene.qc_note : "เมฆบังตรงจุดวางทุ่นในภาพนี้ เลยยังอ่านค่าไม่ได้"} ลองเลือกวันที่ฟ้าโปร่งกว่านี้จากแถบด้านล่าง
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            ค่าเฉลี่ยในรัศมี {landsat ? "45" : "15"} ม. รอบจุดวางทุ่น ตัวเลขที่มี ≈ เป็นค่าประมาณ
          </p>
        </div>
      )}

      {footer && (
        <div className="relative z-20 mt-3 border-t border-slate-200/80 pt-3">
          {footer}
        </div>
      )}
    </section>
  );
}

/** ค่าจาก Landsat: อุณหภูมิที่ทุ่น, ค่ากลางทั้งสระ, DO อิ่มตัว และความไม่แน่นอน */
function LandsatReadouts({ scene }: { scene: Scene }) {
  const items: { label: string; v: number | null | undefined; unit: string; digits: number; prefix?: string; hi?: boolean }[] = [
    { label: "อุณหภูมิที่จุดทุ่น", v: scene.buoy?.TEMP, unit: "°C", digits: 1, prefix: "≈", hi: true },
    { label: "ค่ากลางทั้งสระ", v: scene.buoy?.TEMP_POND, unit: "°C", digits: 1, prefix: "≈" },
    { label: "DO อิ่มตัว (เพดาน)", v: scene.sensors?.do?.do_sat, unit: "mg/L", digits: 2, prefix: "≤" },
    { label: "ความไม่แน่นอน", v: scene.buoy?.TEMP_UNC, unit: "°C", digits: 1, prefix: "±" },
  ];
  return (
    <dl className="mt-3.5 grid grid-cols-2 gap-2">
      {items.map((it) => (
        <div
          key={it.label}
          className={cn(
            "rounded-2xl border px-3 py-2",
            it.hi ? "border-night bg-night text-white shadow-sm" : "border-slate-200/80 bg-slate-50/90 text-ink",
          )}
        >
          <dt className={cn("text-xs", it.hi ? "text-[#a9b6cf]" : "text-muted")}>{it.label}</dt>
          <dd className="mt-0.5 flex items-baseline gap-1 tabular-nums">
            <span className="text-[20px] leading-none font-semibold">
              {it.v != null ? it.prefix : ""}
              {fmtIndex(it.v, it.digits)}
            </span>
            <span className={cn("text-xs", it.hi ? "text-[#a9b6cf]" : "text-muted")}>{it.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}