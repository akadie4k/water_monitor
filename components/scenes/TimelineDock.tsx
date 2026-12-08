"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import SceneStrip from "./SceneStrip";
import SceneCalendar from "./SceneCalendar";
import { CHART_SERIES } from "@/components/charts/IndexChart";
<<<<<<< HEAD
import { MIN_CLEAR_FRAC, RAMPS } from "@/lib/indices";
import type { Scene, Source } from "@/lib/types";
=======
import { toDate } from "@/lib/format";
import { MIN_CLEAR_FRAC } from "@/lib/indices";
import type { Scene } from "@/lib/types";
>>>>>>> 825de8868a7b2587e28bf786b8bef3a9a3a6d7ed
import { cn } from "@/lib/cn";

const IndexChart = dynamic(() => import("@/components/charts/IndexChart"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse rounded-xl bg-haze" />,
});

const SWATCH: Record<string, string> = { lake: "bg-lake", "buoy-deep": "bg-buoy-deep", muted: "bg-muted" };

const YEAR_FMT = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", year: "numeric" });
const MONTH_SHORT_FMT = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", month: "short" });
const FULL_DATE_FMT = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export interface TimelineDockProps {
  allScenes: Scene[];
  enabledIds: Set<string>;
  selected: Scene | null;
  onSelect: (s: Scene) => void;
  onStep: (dir: -1 | 1) => void;
  playing: boolean;
  onTogglePlay: () => void;
  onlyClear: boolean;
  onOnlyClear: (v: boolean) => void;
  chartOpen: boolean;
  onChartOpen: (v: boolean) => void;
  loading: boolean;
  /** แหล่งภาพที่กำลังดู */
  source: Source;
  onSource: (s: Source) => void;
  /** แสดงแทนแถบเมื่อยังไม่มีภาพ */
  empty?: ReactNode;
  className?: string;
}

/** แท่นด้านล่าง: แถบกรองปี/เดือน + แถบวันที่ + เล่นไล่ภาพ + กราฟ */
export default function TimelineDock({
<<<<<<< HEAD
  allScenes, enabledIds, selected, onSelect, onStep, playing, onTogglePlay, onlyClear, onOnlyClear,
  chartOpen, onChartOpen, loading, source, onSource, empty, className,
=======
  allScenes,
  enabledIds,
  selected,
  onSelect,
  onStep,
  playing,
  onTogglePlay,
  onlyClear,
  onOnlyClear,
  chartOpen,
  onChartOpen,
  loading,
  empty,
  className,
>>>>>>> 825de8868a7b2587e28bf786b8bef3a9a3a6d7ed
}: TimelineDockProps) {
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all"); // รูปแบบ "YYYY-MM"
  const [onlyBuoyData, setOnlyBuoyData] = useState<boolean>(false);

  const hasScenes = allScenes.length > 0;
<<<<<<< HEAD
  const landsat = source === "landsat";

  return (
    <section aria-label="เลือกวันที่ของภาพ" className={cn("panel p-3 sm:p-4", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="แหล่งภาพ" className="inline-grid grid-cols-2 gap-1 rounded-control bg-haze p-1">
          {(
            [
              ["s2", "Sentinel-2", "ความขุ่น · คลอโรฟิลล์"],
              ["landsat", "Landsat 8/9", "อุณหภูมิผิวน้ำ"],
            ] as const
          ).map(([k, name, sub]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={source === k}
              onClick={() => onSource(k)}
              className={cn(
                "flex min-h-10 flex-col items-start justify-center rounded-[9px] px-3 py-1 text-left transition-colors",
                source === k ? "bg-night text-white shadow-sm" : "text-body hover:bg-white",
              )}
            >
              <span className="text-[13px] leading-tight font-semibold">{name}</span>
              <span className={cn("text-[11px] leading-tight", source === k ? "text-[#a9b6cf]" : "text-muted")}>{sub}</span>
            </button>
          ))}
        </div>
        {!loading && hasScenes && (
          <p className="text-xs text-muted tabular-nums">
            {allScenes.length} ภาพ · มีค่าที่จุดทุ่น {withData} ภาพ
          </p>
        )}
      </div>

      {chartOpen && hasScenes && !landsat && (
        <div className="drawer-in mb-3 border-b border-line pb-3">
=======
  const withData = allScenes.filter((s) => s.buoy_has_data).length;

  // 1. สกัดรายการปีและเดือนที่มีภาพจริงทั้งหมด (เรียงจากใหม่ไปเก่า)
  const { years, months } = useMemo(() => {
    const yearMap = new Map<string, { key: string; label: string; count: number }>();
    const monthMap = new Map<string, { key: string; yearKey: string; label: string; count: number }>();

    for (const s of allScenes) {
      const d = toDate(s.datetime);
      const yKey = String(d.getFullYear());
      const mKey = `${yKey}-${String(d.getMonth() + 1).padStart(2, "0")}`;

      const yItem = yearMap.get(yKey);
      if (yItem) yItem.count++;
      else yearMap.set(yKey, { key: yKey, label: YEAR_FMT.format(d), count: 1 });

      const mItem = monthMap.get(mKey);
      if (mItem) mItem.count++;
      else {
        monthMap.set(mKey, {
          key: mKey,
          yearKey: yKey,
          label: `${MONTH_SHORT_FMT.format(d)} ${YEAR_FMT.format(d).slice(-2)}`,
          count: 1,
        });
      }
    }

    return {
      years: Array.from(yearMap.values()).sort((a, b) => Number(b.key) - Number(a.key)),
      months: Array.from(monthMap.values()).sort((a, b) => b.key.localeCompare(a.key)),
    };
  }, [allScenes]);

  // เดือนที่จะแสดงในแถบเลือก (กรองตามปีที่เลือกไว้)
  const visibleMonths = useMemo(() => {
    if (selectedYear === "all") return months;
    return months.filter((m) => m.yearKey === selectedYear);
  }, [months, selectedYear]);

  // 2. กรองรายการภาพตาม ปี / เดือน / สถานะจุดทุ่น
  const filteredScenes = useMemo(() => {
    return allScenes.filter((s) => {
      const d = toDate(s.datetime);
      const yKey = String(d.getFullYear());
      const mKey = `${yKey}-${String(d.getMonth() + 1).padStart(2, "0")}`;

      if (selectedYear !== "all" && yKey !== selectedYear) return false;
      if (selectedMonth !== "all" && mKey !== selectedMonth) return false;
      if (onlyBuoyData && !s.buoy_has_data) return false;
      return true;
    });
  }, [allScenes, selectedYear, selectedMonth, onlyBuoyData]);

  // 3. อัปเดต enabledIds ให้สอดคล้องกับตัวกรอง (เพื่อให้ปุ่มเล่น/ข้ามภาพทำงานตรงกับที่กรอง)
  const effectiveEnabledIds = useMemo(() => {
    const next = new Set<string>();
    for (const s of filteredScenes) {
      if (enabledIds.has(s.image_id)) {
        next.add(s.image_id);
      }
    }
    return next;
  }, [filteredScenes, enabledIds]);

  const handleSelectYear = (yKey: string) => {
    setSelectedYear(yKey);
    if (yKey !== "all" && !selectedMonth.startsWith(`${yKey}-`)) {
      setSelectedMonth("all");
    }
    // เลือกภาพล่าสุดของปีนั้นให้อัตโนมัติหากภาพปัจจุบันไม่อยู่ในปีที่เลือก
    const match = allScenes.find((s) => yKey === "all" || String(toDate(s.datetime).getFullYear()) === yKey);
    if (match && (!selected || (yKey !== "all" && String(toDate(selected.datetime).getFullYear()) !== yKey))) {
      onSelect(match);
    }
  };

  const handleSelectMonth = (mKey: string) => {
    setSelectedMonth(mKey);
    const match = allScenes.find((s) => {
      if (mKey === "all") return true;
      const d = toDate(s.datetime);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === mKey;
    });
    if (match) onSelect(match);
  };

  const handleResetFilters = () => {
    setSelectedYear("all");
    setSelectedMonth("all");
    setOnlyBuoyData(false);
    if (onlyClear) onOnlyClear(false);
  };

  const hasActiveFilter =
    selectedYear !== "all" || selectedMonth !== "all" || onlyBuoyData || onlyClear;

  return (
    <section
      aria-label="เลือกวันที่ของภาพ"
      className={cn("rounded-panel border border-slate-200/80 bg-white p-3.5 shadow-float sm:p-4", className)}
    >
      {/* ลิ้นชักกราฟค่าดัชนี (กางขึ้นด้านบน) */}
      {chartOpen && hasScenes && (
        <div className="drawer-in mb-3.5 border-b border-slate-200/80 pb-3.5">
>>>>>>> 825de8868a7b2587e28bf786b8bef3a9a3a6d7ed
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-1">
            <h2 className="text-[15px] font-semibold text-ink">ค่าดัชนีที่จุดวางทุ่น</h2>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-body" aria-label="คำอธิบายเส้นกราฟ">
              {CHART_SERIES.map((x) => (
                <li key={x.key} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={cn("h-[3px] w-4 rounded-full", SWATCH[x.color])} />
                  {x.name}
                  {x.lower && <span className="text-muted">(แผงล่าง)</span>}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-2 h-56 sm:h-64">
            {withData === 0 ? (
              <p className="grid h-full place-items-center rounded-xl bg-haze px-4 text-center text-sm text-muted">
                ทุกภาพที่มีอยู่ถูกเมฆบังจุดวางทุ่น ภาพฟ้าโปร่งมักได้ช่วง ก.พ.–ก.ย.
              </p>
            ) : (
              <IndexChart className="h-full" scenes={filteredScenes.length > 0 ? filteredScenes : allScenes} selected={selected} onPick={onSelect} />
            )}
          </div>
        </div>
      )}

      {/* แถวบน: แถบกรอง ปี / เดือน / ตัวกรองด่วน และแสดงวันที่ที่เลือกอยู่ */}
      {hasScenes && (
        <div className="mb-3 flex flex-col gap-2 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* ป้ายบอกวันที่ที่กำลังดูอยู่ + จำนวนภาพที่กรองได้ */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ink">เลือกช่วงเวลาภาพถ่าย</span>
              {selected && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 tabular-nums">
                  กำลังดู: {FULL_DATE_FMT.format(toDate(selected.datetime))}
                </span>
              )}
              <span className="text-muted tabular-nums">
                (แสดง {effectiveEnabledIds.size} จาก {allScenes.length} ภาพ)
              </span>
            </div>

            {/* ตัวกรองด่วน: ฟ้าโปร่ง / มีค่าจุดทุ่น / ล้างตัวกรอง */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-2.5 text-xs text-body select-none hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={onlyClear}
                  onChange={(e) => onOnlyClear(e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="relative h-4 w-7 rounded-full bg-slate-300 transition-colors peer-checked:bg-blue-600 after:absolute after:top-0.5 after:left-0.5 after:size-3 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-3"
                />
                <span>ฟ้าโปร่ง ≥{Math.round(MIN_CLEAR_FRAC * 100)}%</span>
              </label>

              <button
                type="button"
                aria-pressed={onlyBuoyData}
                onClick={() => setOnlyBuoyData((v) => !v)}
                className={cn(
                  "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                  onlyBuoyData
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200/80 bg-slate-50 text-body hover:bg-slate-100",
                )}
              >
                เฉพาะมีค่าจุดทุ่น ({withData})
              </button>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-8 rounded-full px-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          {/* แถบกดเลือก ปี และ เดือน แบบเลื่อนแนวนอนได้บนมือถือ */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {/* ตัวเลือกปี (แสดงเมื่อมีมากกว่า 1 ปี) */}
            {years.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectYear("all")}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    selectedYear === "all"
                      ? "bg-night text-white shadow-xs"
                      : "bg-slate-100 text-body hover:bg-slate-200/80",
                  )}
                >
                  ทุกปี
                </button>
                {years.map((y) => (
                  <button
                    key={y.key}
                    type="button"
                    onClick={() => handleSelectYear(y.key)}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-xs font-medium tabular-nums transition-colors",
                      selectedYear === y.key
                        ? "bg-night text-white shadow-xs"
                        : "bg-slate-100 text-body hover:bg-slate-200/80",
                    )}
                  >
                    ปี {y.label}
                  </button>
                ))}
                <span className="mx-1 h-4 w-[1px] shrink-0 bg-slate-200" aria-hidden="true" />
              </>
            )}

            {/* ตัวเลือกเดือน */}
            <button
              type="button"
              onClick={() => handleSelectMonth("all")}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                selectedMonth === "all"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-body hover:bg-slate-200/80",
              )}
            >
              ทุกเดือน ({selectedYear === "all" ? allScenes.length : filteredScenes.length})
            </button>

            {visibleMonths.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => handleSelectMonth(m.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums transition-colors",
                  selectedMonth === m.key
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-body hover:bg-slate-200/80",
                )}
              >
                <span>{m.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[10px]",
                    selectedMonth === m.key ? "bg-white/20 text-white" : "bg-white text-muted",
                  )}
                >
                  {m.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* แถวล่าง: ปุ่มเล่น/เลื่อน + แถบวันที่ (SceneStrip) + ปุ่มเปิดกราฟ */}
      <div className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={filteredScenes.length === 0}
            aria-label={playing ? "หยุดเล่นไล่ภาพ" : "เล่นไล่ภาพตามวันที่"}
            title={playing ? "หยุด" : "เล่นไล่ภาพตามวันที่"}
            className="grid size-11 place-items-center rounded-full bg-blue-600 text-white shadow-xs transition-[background-color,transform] hover:bg-blue-700 active:scale-95 disabled:opacity-40"
          >
            <Icon name={playing ? "pause" : "play"} size={14} className={playing ? "" : "translate-x-px"} />
          </button>
          <StepButton label="ภาพก่อนหน้า" icon="prev" onClick={() => onStep(-1)} disabled={filteredScenes.length === 0} />
          <StepButton label="ภาพถัดไป" icon="next" onClick={() => onStep(1)} disabled={filteredScenes.length === 0} />
        </div>

        <div className="order-last w-full min-w-0 lg:order-none lg:flex-1">
          {loading ? (
            <div className="h-[96px] animate-pulse rounded-xl bg-haze" />
          ) : hasScenes ? (
<<<<<<< HEAD
            <SceneStrip
              scenes={allScenes}
              enabledIds={enabledIds}
              selectedId={selected?.image_id ?? null}
              onSelect={onSelect}
              ramp={landsat ? RAMPS.lst : RAMPS.ndti}
            />
=======
            filteredScenes.length > 0 ? (
              <SceneStrip
                scenes={filteredScenes}
                enabledIds={effectiveEnabledIds}
                selectedId={selected?.image_id ?? null}
                onSelect={onSelect}
              />
            ) : (
              <div className="flex h-[84px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
                <p className="text-xs font-medium text-ink">ไม่พบภาพถ่ายดาวเทียมที่ตรงกับตัวกรองนี้</p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  แสดงภาพทั้งหมด ({allScenes.length} ภาพ)
                </button>
              </div>
            )
>>>>>>> 825de8868a7b2587e28bf786b8bef3a9a3a6d7ed
          ) : (
            empty
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
<<<<<<< HEAD
          <SceneCalendar
            scenes={allScenes}
            enabledIds={enabledIds}
            selected={selected}
            onSelect={onSelect}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-2 text-[13px] text-body select-none hover:bg-haze">
            <input type="checkbox" checked={onlyClear} onChange={(e) => onOnlyClear(e.target.checked)} className="peer sr-only" />
            <span
              aria-hidden="true"
              className="relative h-6 w-10 rounded-full bg-line transition-colors peer-checked:bg-lake peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lake after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
            />
            {landsat ? "เฉพาะภาพที่มีอุณหภูมิ" : <>ฟ้าโปร่ง {Math.round(MIN_CLEAR_FRAC * 100)}% ขึ้นไป</>}
          </label>
          {!landsat && (
=======
>>>>>>> 825de8868a7b2587e28bf786b8bef3a9a3a6d7ed
          <button
            type="button"
            aria-pressed={chartOpen}
            onClick={() => onChartOpen(!chartOpen)}
            disabled={!hasScenes}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors disabled:opacity-40",
              chartOpen ? "bg-night text-white shadow-xs" : "bg-slate-100 text-ink hover:bg-blue-50 hover:text-blue-700",
            )}
          >
            <Icon name="chart" size={13} />
            {chartOpen ? "ซ่อนกราฟ" : "กราฟดัชนี"}
          </button>
          )}
        </div>
      </div>
    </section>
  );
}

function StepButton({ label, icon, onClick, disabled }: { label: string; icon: "prev" | "next"; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 place-items-center rounded-full border border-slate-200/80 bg-white text-ink transition-colors hover:bg-slate-100 disabled:opacity-40"
    >
      <Icon name={icon} size={13} />
    </button>
  );
}