"use client";

import { useState, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import { fmtDate } from "@/lib/format";
import { ALGO_NAMES, DOGLIOTTI, REFS, RF_FEATURES, SENSOR_META, doSat, turbidityBreakdown, type SensorMeta } from "@/lib/sensors";
import type { CalibrationSummary, Scene, SceneStore, SensorEstimate, SensorKey } from "@/lib/types";
import { cn } from "@/lib/cn";

const TAG: Record<SensorEstimate["status"], { text: string; cls: string }> = {
  estimated: { text: "สูตรงานวิจัย", cls: "bg-buoy-soft text-buoy-deep" },
  calibrated: { text: "ปรับเทียบกับทุ่นแล้ว", cls: "bg-lake-soft text-lake" },
  model: { text: "โมเดล ML", cls: "bg-lake-soft text-lake" },
  pending: { text: "ยังคำนวณไม่ได้", cls: "bg-slate-100 text-muted" },
};

const NEEDS: Record<NonNullable<SensorEstimate["needs"]>, string> = {
  landsat: "รอ Landsat",
  buoy: "รอข้อมูลทุ่น",
  cloud: "เมฆบังจุดทุ่น",
  quality: "ยังไม่ผ่านเกณฑ์",
};

const fmt = (v: number | null | undefined, d: number) => (v == null || Number.isNaN(v) ? "—" : v.toFixed(d));

export interface SensorEstimatePanelProps {
  scene: Scene | null;
  calibration?: CalibrationSummary;
  landsat?: SceneStore["landsat_summary"];
  loading: boolean;
  className?: string;
}

/** ค่าประมาณเซนเซอร์ 5 ตัวจากภาพดาวเทียม + วิธีคำนวณของแต่ละค่า */
export default function SensorEstimatePanel({ scene, calibration, landsat, loading, className }: SensorEstimatePanelProps) {
  const [open, setOpen] = useState<SensorKey>("turbidity");
  // คู่ที่ใช้เทรน DO/pH/TDS จริง (ช่วงจับคู่แคบกว่าคู่ของความขุ่น/อุณหภูมิ)
  const pairs = calibration?.pairs_model ?? calibration?.pairs ?? 0;
  const windowH = calibration?.window_model_hours ?? calibration?.window_hours ?? 0.5;
  const minPairs = calibration?.min_pairs ?? 10;
  const sensors = scene?.sensors;
  const active = SENSOR_META.find((m) => m.key === open)!;
  const algo = open === "do" || open === "ph" || open === "tds"
    ? (sensors?.[open]?.fit?.algo ?? calibration?.models?.[open]?.algo)
    : null;
  const features = (open === "do" || open === "ph" || open === "tds" ? calibration?.models?.[open]?.features : null) ?? RF_FEATURES;

  return (
    <section
      aria-labelledby="sensor-est-title"
      className={cn("rounded-panel border border-slate-200/80 bg-white p-4 shadow-float sm:p-5", className)}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 id="sensor-est-title" className="flex items-center gap-2 text-[17px] font-semibold">
            <Icon name="satellite" size={15} className="text-lake" />
            ค่าประมาณเซนเซอร์จากดาวเทียม
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {scene ? (
              <>
                ภาพ{scene.source === "landsat" ? ` ${scene.tile}` : " Sentinel-2"} วันที่ {fmtDate(scene.datetime)} ที่จุดวางทุ่น
              </>
            ) : (
              "เลือกวันที่จากแถบด้านบน"
            )}
          </p>
        </div>
        <CalibrationMeter pairs={pairs} minPairs={minPairs} windowH={windowH} />
      </header>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5" aria-hidden="true">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-[124px] animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div role="tablist" aria-label="เลือกค่าเพื่อดูวิธีคำนวณ" className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {SENSOR_META.map((m, i) => (
            <SensorTile
              key={m.key}
              meta={m}
              est={sensors?.[m.key]}
              selected={open === m.key}
              onSelect={() => setOpen(m.key)}
              className={i === SENSOR_META.length - 1 ? "col-span-2 sm:col-span-1" : undefined}
            />
          ))}
        </div>
      )}

      <div
        role="tabpanel"
        aria-label={`วิธีคำนวณ${active.label}`}
        className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold">
            <Icon name="formula" size={13} className="text-lake" />
            วิธีคำนวณ{active.label}
          </h3>
          <span className="text-xs text-muted">{algo ? `${ALGO_NAMES[algo] ?? algo}${open === "do" ? " + DO อิ่มตัว" : ""}` : active.method}</span>
        </div>
        <div className="mt-3 text-sm text-body">
          {open === "turbidity" && <TurbidityHow scene={scene} est={sensors?.turbidity} />}
          {open === "temp" && <TempHow est={sensors?.temp} landsat={landsat} />}
          {open === "do" && (
            <DoHow est={sensors?.do} pairs={pairs} minPairs={minPairs} windowH={windowH} gate={calibration?.gate}
              model={calibration?.models?.do} features={features} />
          )}
          {(open === "ph" || open === "tds") && (
            <RfHow sensor={open} pairs={pairs} minPairs={minPairs} windowH={windowH} gate={calibration?.gate}
              est={sensors?.[open]} model={calibration?.models?.[open]} features={features} />
          )}
        </div>
        <ul className="mt-4 space-y-0.5 border-t border-slate-200/80 pt-3 text-xs text-muted">
          {REFS[open].map((r) => (
            <li key={r} className="flex gap-2">
              <Icon name="book" size={10} className="mt-1" />
              {r}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CalibrationMeter({ pairs, minPairs, windowH }: { pairs: number; minPairs: number; windowH: number }) {
  const pct = Math.min(100, Math.round((pairs / minPairs) * 100));
  return (
    <div className="w-full max-w-[260px] sm:w-[260px]" title={`คู่ข้อมูลดาวเทียม–ทุ่น ภายใน ±${fmtWindow(windowH)} จากเวลาดาวเทียมผ่าน (ใช้เทรน DO, pH, TDS)`}>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted">คู่ข้อมูลสำหรับปรับเทียบ</span>
        <span className="font-semibold text-ink tabular-nums">
          {pairs}/{minPairs} คู่
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <div className="h-full rounded-full bg-lake transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SensorTile({
  meta, est, selected, onSelect, className,
}: { meta: SensorMeta; est?: SensorEstimate; selected: boolean; onSelect: () => void; className?: string }) {
  const pending = !est || est.status === "pending";
  const tag = TAG[est?.status ?? "pending"];
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "group flex min-h-[124px] min-w-0 flex-col rounded-2xl border px-3.5 py-3 text-left transition-[border-color,background-color,box-shadow]",
        selected
          ? "border-night bg-night text-white shadow-sm"
          : pending
            ? "border-dashed border-slate-300 bg-white text-ink hover:border-lake"
            : "border-slate-200/80 bg-slate-50/90 text-ink hover:border-lake",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full",
            selected ? "bg-white/10 text-white" : pending ? "bg-slate-100 text-muted" : "bg-lake-soft text-lake",
          )}
        >
          <Icon name={meta.icon} size={12} />
        </span>
        <span className={cn("truncate text-xs font-medium", selected ? "text-[#a9b6cf]" : "text-muted")}>{meta.label}</span>
      </span>

      {pending && est?.do_sat != null ? (
        <span className="mt-2.5 flex flex-col">
          <span className="flex items-baseline gap-1 tabular-nums">
            <span className="text-[26px] leading-none font-semibold">≤ {est.do_sat.toFixed(2)}</span>
            <span className={cn("text-xs", selected ? "text-[#a9b6cf]" : "text-muted")}>mg/L</span>
          </span>
          <span className={cn("mt-1 text-[11px]", selected ? "text-[#a9b6cf]" : "text-muted")}>เพดาน (DO อิ่มตัว)</span>
        </span>
      ) : pending ? (
        <span className="mt-3 flex items-center gap-1.5 text-[15px] font-semibold">
          <Icon name="pending" size={12} className={selected ? "text-buoy" : "text-buoy-deep"} />
          {est?.needs ? NEEDS[est.needs] : "ยังไม่มีภาพ"}
        </span>
      ) : (
        <span className="mt-2.5 flex items-baseline gap-1 tabular-nums">
          <span className="text-[26px] leading-none font-semibold">
            {est!.status === "estimated" ? "≈" : ""}
            {fmt(est!.value, meta.digits)}
          </span>
          {est!.unit && <span className={cn("text-xs", selected ? "text-[#a9b6cf]" : "text-muted")}>{est!.unit}</span>}
        </span>
      )}

      {est?.landsat && (
        <span className={cn("mt-1 truncate text-[11px]", selected ? "text-[#a9b6cf]" : "text-muted")}>
          {est.landsat.spacecraft ?? "Landsat"} · {fmtDate(est.landsat.date)}
        </span>
      )}

      <span className="mt-auto pt-2.5">
        <span
          className={cn(
            "inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
            selected ? "bg-white/10 text-white" : pending && est?.do_sat != null ? "bg-buoy-soft text-buoy-deep" : tag.cls,
          )}
        >
          {pending && est?.do_sat != null ? "คำนวณจากอุณหภูมิ" : tag.text}
        </span>
      </span>
    </button>
  );
}

/* ---------- ส่วนอธิบายสูตร ---------- */

function Frac({ n, d }: { n: ReactNode; d: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex flex-col items-center align-middle leading-tight">
      <span className="px-1">{n}</span>
      <span className="w-full border-t border-current px-1">{d}</span>
    </span>
  );
}

const R = ({ b }: { b: string }) => (
  <span>
    ρ<sub>{b}</sub>
  </span>
);

function Eq({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl bg-white px-4 py-3 text-[15px] text-ink tabular-nums shadow-[inset_0_0_0_1px_rgb(216_224_236)]", className)}>
      <div className="flex min-w-max flex-wrap items-center gap-x-1 gap-y-2">{children}</div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
      <span className="grid size-7 place-items-center rounded-full bg-night text-xs font-semibold text-white">{n}</span>
      <div className="min-w-0 pb-4">
        <p className="mt-1 font-medium text-ink">{title}</p>
        <div className="mt-2 space-y-2">{children}</div>
      </div>
    </li>
  );
}

function TurbidityHow({ scene, est }: { scene: Scene | null; est?: SensorEstimate }) {
  const b = turbidityBreakdown(scene?.buoy?.B4 ?? null, scene?.buoy?.B8A ?? null);
  if (scene?.source === "landsat") {
    return (
      <div className="space-y-2 text-[13px]">
        <p>
          Landsat ไม่ได้ใช้คำนวณความขุ่นในระบบนี้ ค่าความขุ่นจึงมาจากภาพ Sentinel-2 ที่ใกล้วันที่นี้ที่สุด (ภายใน ±3 วัน)
        </p>
        {est?.s2 ? (
          <p className="text-ink">
            ใช้ภาพ Sentinel-2 วันที่ {fmtDate(est.s2.date)} ห่าง {est.s2.days_apart} วัน
            {est.value != null && (
              <>
                {" "}→ <strong className="tabular-nums">≈ {est.value.toFixed(1)} FNU</strong>
              </>
            )}
          </p>
        ) : (
          <p className="text-muted">{est?.note ?? "ไม่มีภาพ Sentinel-2 ใกล้วันที่นี้"}</p>
        )}
        <p className="text-muted">ดูวิธีคำนวณทีละขั้นได้โดยสลับแหล่งภาพในแผงชั้นข้อมูลเป็น Sentinel-2</p>
      </div>
    );
  }
  const branchText = b
    ? b.branch === "red"
      ? `ρB4 = ${b.rhoRed.toFixed(4)} ต่ำกว่า ${DOGLIOTTI.low} จึงใช้แบนด์แดง`
      : b.branch === "nir"
        ? `ρB4 = ${b.rhoRed.toFixed(4)} สูงกว่า ${DOGLIOTTI.high} จึงใช้แบนด์ NIR`
        : `ρB4 = ${b.rhoRed.toFixed(4)} อยู่ระหว่าง ${DOGLIOTTI.low}–${DOGLIOTTI.high} จึงผสมสองแบนด์ด้วยน้ำหนัก w = ${b.w.toFixed(2)}`
    : null;

  return (
    <ol>
      <Step n={1} title="แปลงค่าพิกเซลเป็นค่าสะท้อนแสง">
        <Eq>
          <R b="λ" /> = <Frac n={<>DN<sub>λ</sub></>} d="10000" />
          {b && (
            <span className="ml-3 text-muted">
              → ρB4 = {b.rhoRed.toFixed(4)}, ρB8A = {fmt(b.rhoNir, 4)}
            </span>
          )}
        </Eq>
      </Step>
      <Step n={2} title="คำนวณความขุ่นจากแบนด์แดงและ NIR">
        <Eq>
          T<sub>red</sub> = <Frac n={<>228.1 · <R b="B4" /></>} d={<>1 − <R b="B4" /> / 0.1641</>} />
          {b && <span className="ml-1 text-muted">= {fmt(b.tRed, 2)}</span>}
          <span className="mx-3 text-line">|</span>
          T<sub>nir</sub> = <Frac n={<>3078.9 · <R b="B8A" /></>} d={<>1 − <R b="B8A" /> / 0.2112</>} />
          {b && <span className="ml-1 text-muted">= {fmt(b.tNir, 2)}</span>}
        </Eq>
      </Step>
      <Step n={3} title="เลือกแบนด์ตามความขุ่น">
        <Eq>
          w = <Frac n={<><R b="B4" /> − 0.05</>} d="0.07 − 0.05" />
          <span className="mx-3 text-line">|</span>
          T = T<sub>red</sub> ถ้า <R b="B4" /> &lt; 0.05 · (1−w)T<sub>red</sub> + wT<sub>nir</sub> ถ้า 0.05–0.07 · T<sub>nir</sub> ถ้า &gt; 0.07
        </Eq>
        {branchText && <p className="text-[13px] text-muted">{branchText}</p>}
      </Step>
      <Step n={4} title="ปรับเทียบกับทุ่น (เมื่อมีคู่ข้อมูล ≥ 3 คู่)">
        <Eq>
          y<sub>ทุ่น</sub> = a + b · x<sub>ดาวเทียม</sub>
          {est?.fit?.a != null && est.fit.b != null ? (
            <span className="ml-3 text-muted">
              a = {est.fit.a.toFixed(3)}, b = {est.fit.b.toFixed(3)} (R² {fmt(est.fit.r2 ?? null, 2)})
            </span>
          ) : (
            <span className="ml-3 text-muted">ยังไม่มีคู่ข้อมูล ใช้ค่าจากสูตรตรงๆ</span>
          )}
        </Eq>
        {est?.value != null && (
          <p className="text-[13px] text-ink">
            ผลลัพธ์: <strong className="tabular-nums">{est.status === "estimated" ? "≈ " : ""}{est.value.toFixed(1)} FNU</strong>
            <span className="text-muted"> (FNU ใกล้เคียง NTU ของหัววัดบนทุ่น)</span>
          </p>
        )}
      </Step>
      <li className="pl-10 text-xs text-muted">
        สัมประสิทธิ์มาจากแบนด์ MODIS 645 / 859 nm ใช้กับ Sentinel-2 B4 (665 nm) / B8A (865 nm) จึงเป็นค่าประมาณจนกว่าจะปรับเทียบกับทุ่น
      </li>
    </ol>
  );
}

function TempHow({ est, landsat }: { est?: SensorEstimate; landsat?: SceneStore["landsat_summary"] }) {
  const m = est?.landsat;
  return (
    <ol>
      <Step n={1} title="อ่านแบนด์ความร้อนของ Landsat 8/9 (ST_B10)">
        <Eq>
          T<sub>w</sub> = 0.00341802 · DN<sub>B10</sub> + 149.0 − 273.15
          <span className="ml-3 text-muted">°C</span>
          {m && (
            <span className="ml-3 text-muted">
              → {m.temp_c.toFixed(1)} °C{m.unc_k != null ? ` (±${m.unc_k.toFixed(1)})` : ""}
            </span>
          )}
        </Eq>
        <p className="text-[13px] text-muted">
          เฉลี่ยพิกเซลน้ำ 30 ม. ในรัศมี 45 ม. รอบทุ่น ตัดเมฆด้วย QA_PIXEL และใช้เฉพาะพิกเซลที่ NDWI บอกว่าเป็นน้ำ
        </p>
      </Step>
      <Step n={2} title="จับคู่กับภาพ Sentinel-2">
        <p className="text-[13px]">
          {m ? (
            <>
              ใช้ภาพ {m.spacecraft ?? "Landsat"} วันที่ {fmtDate(m.date)} ห่างจากภาพนี้ {m.days_apart} วัน
            </>
          ) : (
            <>ภาพนี้ไม่มีภาพ Landsat ที่เห็นจุดทุ่นภายใน ±{landsat?.max_days ?? 3} วัน</>
          )}
          <span className="text-muted">
            {" "}
            · ดึงมาแล้ว {landsat?.total ?? 0} ภาพ มีอุณหภูมิที่จุดทุ่น {landsat?.with_data ?? 0} ภาพ
          </span>
        </p>
      </Step>
      <Step n={3} title="ปรับเทียบกับอุณหภูมิจากทุ่น">
        <Eq>
          y<sub>ทุ่น</sub> = a + b · T<sub>w</sub>
        </Eq>
        <p className="text-[13px] text-muted">
          Landsat วัดอุณหภูมิที่ผิวน้ำ ส่วนทุ่นวัดใต้ผิวน้ำ ค่าต่างกันได้ จึงต้องปรับเทียบก่อนใช้
        </p>
      </Step>
      <li className="pl-10 text-xs text-muted">
        Sentinel-2 ไม่มีแบนด์ความร้อนจึงใช้ Landsat แทน · แบนด์ความร้อนจริงหยาบ 100 ม. พิกเซลริมฝั่งอาจปนความร้อนจากตลิ่ง
      </li>
    </ol>
  );
}

function DoHow({
  est, pairs, minPairs, windowH, gate, model, features,
}: {
  est?: SensorEstimate;
  pairs: number;
  minPairs: number;
  windowH: number;
  gate?: { min_pairs: number; min_r2: number };
  model?: ModelInfo;
  features: string[];
}) {
  const [t, setT] = useState(29);
  const sat = doSat(t);
  return (
    <ol>
      <Step n={1} title="DO อิ่มตัว: ค่าสูงสุดที่น้ำอุณหภูมินั้นรับได้">
        <Eq>
          ln DO<sub>sat</sub> = −139.34411 + <Frac n="1.575701×10⁵" d={<>T<sub>K</sub></>} /> −{" "}
          <Frac n="6.642308×10⁷" d={<>T<sub>K</sub>²</>} /> + <Frac n="1.243800×10¹⁰" d={<>T<sub>K</sub>³</>} /> −{" "}
          <Frac n="8.621949×10¹¹" d={<>T<sub>K</sub>⁴</>} />
        </Eq>
        <div className="rounded-xl bg-white p-3 shadow-[inset_0_0_0_1px_rgb(216_224_236)]">
          <label htmlFor="dosat-t" className="flex items-center justify-between text-[13px]">
            <span className="text-muted">ลองเปลี่ยนอุณหภูมิน้ำ</span>
            <span className="font-semibold text-ink tabular-nums">{t.toFixed(1)} °C</span>
          </label>
          <input
            id="dosat-t"
            type="range"
            min={20}
            max={36}
            step={0.5}
            value={t}
            onChange={(e) => setT(Number(e.target.value))}
            className="mt-2 w-full"
          />
          <p className="mt-1 text-[13px] text-ink">
            DO<sub>sat</sub> = <strong className="text-lg tabular-nums">{sat.toFixed(2)}</strong> mg/L
            <span className="text-muted"> · DO ที่ทุ่นวัดได้ ÷ ค่านี้ × 100 = % ความอิ่มตัว</span>
          </p>
        </div>
        {est?.do_sat != null && (
          <p className="text-[13px] text-muted">จากอุณหภูมิของภาพนี้: DO อิ่มตัว {est.do_sat.toFixed(2)} mg/L</p>
        )}
      </Step>
      <Step n={2} title={`DO จริง: ${algoTitle(est, model)} ที่เทรนกับค่าทุ่นของสระนี้`}>
        <MatchNote windowH={windowH} />
        <RfEq features={features} />
        <PairsNote pairs={pairs} minPairs={minPairs} />
      </Step>
      <Step n={3} title="เทียบ 3 โมเดลแล้ววัดความแม่นยำก่อนแสดง">
        <AccuracyNote est={est} model={model} gate={gate} />
      </Step>
      <li className="pl-10 text-xs text-muted">
        DO ไม่มีผลต่อการสะท้อนแสงโดยตรง และดาวเทียมผ่านราว 10:00–10:30 น. ค่าที่ได้จึงไม่ใช่ DO ต่ำสุดช่วงเช้ามืด
      </li>
    </ol>
  );
}

function RfHow({
  sensor, pairs, minPairs, windowH, gate, est, model, features,
}: {
  sensor: "ph" | "tds";
  pairs: number;
  minPairs: number;
  windowH: number;
  gate?: { min_pairs: number; min_r2: number };
  est?: SensorEstimate;
  model?: ModelInfo;
  features: string[];
}) {
  return (
    <ol>
      <Step n={1} title="จับคู่ข้อมูลดาวเทียมกับทุ่น">
        <MatchNote windowH={windowH} />
      </Step>
      <Step n={2} title={`ทำนาย ${sensor === "ph" ? "pH" : "TDS"} ด้วย ${algoTitle(est, model)}`}>
        <RfEq features={features} />
        <PairsNote pairs={pairs} minPairs={minPairs} />
      </Step>
      <Step n={3} title="เทียบ 3 โมเดลแล้ววัดความแม่นยำก่อนแสดง">
        <Eq>
          RMSE = √<span className="border-t border-current px-1">(1/n) Σ (y<sub>i</sub> − ŷ<sub>i</sub>)²</span>
          <span className="mx-3 text-line">|</span>
          MAE = (1/n) Σ |y<sub>i</sub> − ŷ<sub>i</sub>|
          <span className="mx-3 text-line">|</span>
          R² = 1 − <Frac n={<>Σ (y<sub>i</sub> − ŷ<sub>i</sub>)²</>} d={<>Σ (y<sub>i</sub> − ȳ)²</>} />
        </Eq>
        <AccuracyNote est={est} model={model} gate={gate} />
      </Step>
      <li className="pl-10 text-xs text-muted">
        {sensor === "ph" ? "pH" : "TDS"} ไม่มีผลต่อการสะท้อนแสงโดยตรง จึงไม่มีสูตรฟิสิกส์ โมเดลใช้ได้กับแหล่งน้ำที่เทรนเท่านั้น
      </li>
    </ol>
  );
}

type ModelInfo = NonNullable<CalibrationSummary["models"]["do"]>;

const fmtWindow = (h: number) => (h < 1 ? `${Math.round(h * 60)} นาที` : `${h} ชม.`);

function algoTitle(est?: SensorEstimate, model?: ModelInfo) {
  const a = est?.fit?.algo ?? model?.algo;
  return a ? ALGO_NAMES[a] ?? a : "โมเดลต้นไม้ตัดสินใจ";
}

function MatchNote({ windowH }: { windowH: number }) {
  return (
    <p className="text-[13px]">
      ใช้ค่าเฉลี่ยรอบจุดทุ่น (ราว 3×3 พิกเซล) คู่กับค่าเฉลี่ยของทุ่นภายใน ±{fmtWindow(windowH)} จากเวลาดาวเทียมผ่าน
      <span className="text-muted"> — ช่วงแคบเพราะ DO และ pH เปลี่ยนเร็วระหว่างวัน</span>
    </p>
  );
}

function RfEq({ features }: { features: string[] }) {
  return (
    <Eq>
      ŷ = <Frac n="1" d="B" /> Σ<sub>b=1..B</sub> h<sub>b</sub>(x)
      <span className="mx-3 text-line">|</span>
      x = [
      {features.map((f, i) => (
        <span key={f}>
          {i > 0 && ", "}
          {/^B\d/.test(f) ? <R b={f} /> : f}
        </span>
      ))}
      ]
    </Eq>
  );
}

/** ผลเทียบโมเดลจาก calibrate.py: CV แบ่งตามเดือน รันซ้ำ 5 รอบ เทียบ baseline และทดสอบอิสระ */
function AccuracyNote({ est, model, gate }: { est?: SensorEstimate; model?: ModelInfo; gate?: { min_pairs: number; min_r2: number } }) {
  const f = { ...model, ...est?.fit };
  const beats = f.rmse != null && f.baseline_rmse != null ? f.rmse < f.baseline_rmse : null;
  return (
    <div className="space-y-1.5 text-[13px]">
      <p>
        เทรน Random Forest, Extra Trees และ Gradient Boosting แล้วเลือกตัวที่ RMSE ต่ำสุด · แบ่ง cross-validation ตามเดือน
        (ข้อมูลเดือนเดียวกันอยู่กลุ่มเดียวกัน) และรันซ้ำ 5 รอบเพื่อดูความเสถียร
      </p>
      {f.r2 != null ? (
        <ul className="space-y-0.5 tabular-nums">
          <li>
            {f.algo ? ALGO_NAMES[f.algo] ?? f.algo : "โมเดล"}: R² = {f.r2.toFixed(2)}
            {f.r2_std != null && <> ± {f.r2_std.toFixed(2)}</>} · RMSE {fmt(f.rmse, 2)} จาก {f.n} คู่
          </li>
          {f.baseline_rmse != null && (
            <li className={beats === false ? "text-buoy-deep" : undefined}>
              เทียบการทายค่าเฉลี่ย: RMSE {f.baseline_rmse.toFixed(2)}
              {beats === false ? " — โมเดลยังไม่ดีกว่าการทายค่าเฉลี่ย" : ""}
            </li>
          )}
          {f.holdout && (
            <li>
              ทดสอบอิสระกับ {f.holdout.n} คู่ล่าสุด: R² {fmt(f.holdout.r2, 2)} · RMSE {fmt(f.holdout.rmse, 2)}
            </li>
          )}
        </ul>
      ) : (
        <p className="text-muted">ยังไม่มีผลความแม่นยำ — รอเทรนหลังมีคู่ข้อมูลพอ</p>
      )}
      <p className="text-muted">
        แสดงบนหน้าเว็บเมื่อ R² ≥ {gate?.min_r2 ?? 0.5} และมีอย่างน้อย {gate?.min_pairs ?? 20} คู่
      </p>
    </div>
  );
}

function PairsNote({ pairs, minPairs }: { pairs: number; minPairs: number }) {
  if (pairs >= minPairs) return <p className="text-[13px] text-lake">มีคู่ข้อมูล {pairs} คู่ เทรนโมเดลได้แล้ว</p>;
  return (
    <p className="text-[13px] text-muted">
      ต้องมีคู่ข้อมูลอย่างน้อย {minPairs} คู่ ตอนนี้มี {pairs} คู่ — เริ่มเทรนได้หลังทุ่นลงน้ำและมีวันที่ฟ้าโปร่งตรงกับวันที่ทุ่นมีค่า
    </p>
  );
}
