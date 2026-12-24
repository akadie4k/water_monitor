"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/ui/Icon";
import SceneCalendar from "./SceneCalendar";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { toDate } from "@/lib/format";
import { clearPct } from "@/lib/indices";
import type { Scene, Source } from "@/lib/types";
import { cn } from "@/lib/cn";

const LONG_DATE = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "long", year: "numeric" });

const SOURCES: ReadonlyArray<{ key: Source; name: string; measures: string }> = [
  { key: "s2", name: "Sentinel-2", measures: "ความขุ่น" },
  { key: "landsat", name: "Landsat 8/9", measures: "อุณหภูมิ" },
];

export interface DateBarProps {
  /** ทุกภาพของแหล่งที่เลือก (เรียงใหม่→เก่า) */
  scenes: Scene[];
  selected: Scene | null;
  onSelect: (s: Scene) => void;
  onStep: (dir: -1 | 1) => void;
  canPrev: boolean;
  canNext: boolean;
  onlyBuoyData: boolean;
  onOnlyBuoyData: (v: boolean) => void;
  loading: boolean;
  source: Source;
  onSource: (s: Source) => void;
  /** จำนวนภาพทั้งหมดของแต่ละแหล่ง (ไม่รู้ = ไม่แสดง) */
  counts: Partial<Record<Source, number>>;
  /** ข้อความใต้แถบเมื่อไม่มีภาพหรือต่อ backend ไม่ได้ */
  notice?: ReactNode;
  /** ช่องขวา: สถานะและปุ่มเช็กภาพใหม่ */
  children?: ReactNode;
  className?: string;
}

/** แถบเลือกวันที่: ลูกศรข้ามภาพ + ปุ่มวันที่ที่เปิดปฏิทิน (จอใหญ่ = ป๊อปโอเวอร์, จอเล็ก = แผ่นเลื่อนจากล่าง) */
export default function DateBar({
  scenes, selected, onSelect, onStep, canPrev, canNext, onlyBuoyData, onOnlyBuoyData, loading,
  source, onSource, counts, notice, children, className,
}: DateBarProps) {
  const [open, setOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // ปิดเมื่อคลิกข้างนอก / กด Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !trigger.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // แผ่นบนมือถือ: ไม่ให้หน้าข้างหลังเลื่อนตาม
  useEffect(() => {
    if (!open || wide) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, wide]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const calendar = open && scenes.length > 0 && (
    <SceneCalendar
      key={wide ? "wide" : "sheet"}
      scenes={scenes}
      selected={selected}
      onSelect={(s) => {
        onSelect(s);
        close();
      }}
      onlyBuoyData={onlyBuoyData}
      onOnlyBuoyData={onOnlyBuoyData}
      wide={wide}
    />
  );

  const arrow = "grid h-[50px] w-12 shrink-0 place-items-center text-ink transition-colors hover:bg-haze disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <section
      aria-label="เลือกวันที่และเช็กภาพใหม่"
      className={cn(
        "relative flex flex-wrap items-center gap-3 rounded-panel border border-slate-200/80 bg-white p-3 shadow-float lg:z-[25]",
        className,
      )}
    >
      <div className="flex w-full items-center rounded-[14px] border border-line sm:w-auto">
        <button type="button" aria-label="ภาพก่อนหน้า" title="ภาพก่อนหน้า" disabled={!canPrev} onClick={() => onStep(-1)} className={cn(arrow, "rounded-l-[13px]")}>
          <Icon name="prev" size={14} />
        </button>
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={scenes.length === 0}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex h-[50px] min-w-0 flex-1 items-center gap-3 border-x border-line px-3.5 text-left text-ink transition-colors",
            open ? "bg-lake-soft" : "enabled:hover:bg-haze",
          )}
        >
          <Icon name="calendar" size={17} className="text-lake" />
          <span className="min-w-0 flex-1 sm:min-w-44">
            <span className="block truncate text-base leading-tight font-semibold tabular-nums">
              {loading ? "กำลังโหลด" : selected ? LONG_DATE.format(toDate(selected.datetime)) : scenes.length ? "เลือกวันที่" : "ยังไม่มีภาพ"}
            </span>
            {selected && !loading && (
              <span className="block truncate text-xs leading-tight text-muted tabular-nums">
                ฟ้าโปร่ง {clearPct(selected.clear_frac)}%, {selected.buoy_has_data ? "อ่านค่าทุ่นได้" : "อ่านค่าทุ่นไม่ได้"}
              </span>
            )}
          </span>
          <Icon name="chevronDown" size={11} className={cn("text-muted transition-transform", open && "rotate-180")} />
        </button>
        <button type="button" aria-label="ภาพถัดไป" title="ภาพถัดไป" disabled={!canNext} onClick={() => onStep(1)} className={cn(arrow, "rounded-r-[13px]")}>
          <Icon name="next" size={14} />
        </button>
      </div>

      {/* แหล่งภาพ + จำนวนภาพทั้งหมด */}
      <div role="radiogroup" aria-label="แหล่งภาพ" className="grid w-full grid-cols-2 gap-1 rounded-[14px] bg-haze p-1 sm:w-auto">
        {SOURCES.map((x) => {
          const on = source === x.key;
          const n = counts[x.key];
          return (
            <button
              key={x.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSource(x.key)}
              className={cn(
                "flex min-h-[44px] flex-col justify-center rounded-[11px] px-4 text-left transition-colors",
                on ? "bg-white text-ink shadow-[0_1px_3px_rgb(12_26_51/0.2)]" : "text-body hover:bg-white/60",
              )}
            >
              <span className="text-sm leading-tight font-semibold whitespace-nowrap">{x.name}</span>
              <span className="text-xs leading-tight whitespace-nowrap text-muted tabular-nums">
                {x.measures}
                {n != null && (
                  <>
                    {" · "}
                    <span className={cn("font-semibold", on && "text-lake")}>{n.toLocaleString("th-TH")} ภาพ</span>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {children}

      {notice && <p className="w-full rounded-xl bg-haze px-4 py-3 text-center text-sm text-body">{notice}</p>}

      {calendar && wide && (
        <div
          ref={panel}
          role="dialog"
          aria-label="เลือกวันที่ของภาพ"
          className="drawer-in absolute top-full left-0 mt-2 rounded-panel bg-white shadow-[0_2px_6px_rgb(12_26_51/0.08),0_28px_60px_-16px_rgb(12_26_51/0.45)]"
        >
          {calendar}
        </div>
      )}

      {calendar &&
        !wide &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/50">
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label="เลือกวันที่ของภาพ"
              className="drawer-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white px-4 pt-4 pb-6"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold">เลือกวันที่</h2>
                <button type="button" onClick={close} className="min-h-11 rounded-control px-3 text-[15px] font-semibold text-lake">
                  ปิด
                </button>
              </div>
              {calendar}
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
