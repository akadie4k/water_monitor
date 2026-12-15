"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { th } from "react-day-picker/locale";
import Icon from "@/components/ui/Icon";
import type { Scene } from "@/lib/types";
import { cn } from "@/lib/cn";

/** "2026-11-16T10:55" (เวลาไทย) → คีย์วัน + Date เที่ยงคืนของวันนั้น */
const dayKey = (s: Scene) => s.datetime.slice(0, 10);
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const toDay = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export interface SceneCalendarProps {
  /** ทุกภาพของแหล่งที่เลือก */
  scenes: Scene[];
  /** ภาพที่ผ่านตัวกรอง (เลือกได้) */
  enabledIds: Set<string>;
  selected: Scene | null;
  onSelect: (s: Scene) => void;
  /** sm = ชิปเล็กแบบตัวกรอง · md = ปุ่มขนาดปกติ */
  size?: "sm" | "md";
  /** ทิศที่ปฏิทินเปิด */
  placement?: "up" | "down";
  className?: string;
}

/** ปุ่มเปิดปฏิทิน: เห็นทั้งเดือนว่าวันไหนมีภาพ แล้วกดเลือกวันได้เลย (react-day-picker) */
export default function SceneCalendar({
  scenes, enabledIds, selected, onSelect, size = "md", placement = "up", className,
}: SceneCalendarProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // วัน → ภาพที่ดีที่สุดของวันนั้น (มีค่าที่ทุ่นก่อน แล้วฟ้าโปร่งมากกว่า) — วันเดียวกันอาจมี 2 ไทล์
  const byDay = useMemo(() => {
    const m = new Map<string, Scene>();
    for (const s of scenes) {
      if (!enabledIds.has(s.image_id)) continue;
      const k = dayKey(s);
      const cur = m.get(k);
      const better =
        !cur ||
        (s.buoy_has_data && !cur.buoy_has_data) ||
        (s.buoy_has_data === cur.buoy_has_data && s.clear_frac > cur.clear_frac);
      if (better) m.set(k, s);
    }
    return m;
  }, [scenes, enabledIds]);

  const { withData, noData, first, last } = useMemo(() => {
    const keys = [...byDay.keys()].sort();
    return {
      withData: keys.filter((k) => byDay.get(k)!.buoy_has_data).map(toDay),
      noData: keys.filter((k) => !byDay.get(k)!.buoy_has_data).map(toDay),
      first: keys.length ? toDay(keys[0]) : undefined,
      last: keys.length ? toDay(keys[keys.length - 1]) : undefined,
    };
  }, [byDay]);

  const selDay = selected ? toDay(dayKey(selected)) : undefined;
  const [month, setMonth] = useState<Date | undefined>(selDay);
  useEffect(() => {
    if (open) setMonth(selDay ?? last);
    // เปิดใหม่ทุกครั้ง = ไปที่เดือนของภาพที่เลือก
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ปิดเมื่อคลิกข้างนอก / กด Esc
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const inMonth = month
    ? [...byDay.keys()].filter((k) => k.startsWith(keyOf(month).slice(0, 7))).length
    : 0;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        disabled={byDay.size === 0}
        className={cn(
          "flex items-center rounded-full font-medium transition-colors disabled:opacity-40",
          size === "sm" ? "min-h-8 gap-1.5 border px-3 text-xs" : "min-h-11 gap-2 px-4 text-[13px]",
          open
            ? "border-night bg-night text-white"
            : size === "sm"
              ? "border-slate-200/80 bg-slate-50 text-body hover:bg-slate-100"
              : "bg-haze text-ink hover:bg-lake-soft",
        )}
      >
        <Icon name="calendar" size={size === "sm" ? 11 : 13} />
        ปฏิทิน
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="เลือกวันที่ของภาพ"
          className={cn(
            "drawer-in absolute right-0 z-40 w-[min(340px,calc(100vw-32px))] rounded-2xl border border-slate-200/80 bg-white p-3 shadow-float",
            placement === "up" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          <DayPicker
            mode="single"
            locale={th}
            captionLayout="dropdown"
            month={month}
            onMonthChange={setMonth}
            startMonth={first}
            endMonth={last}
            selected={selDay}
            onSelect={(d) => {
              if (!d) return;
              const s = byDay.get(keyOf(d));
              if (s) {
                onSelect(s);
                setOpen(false);
              }
            }}
            disabled={(d) => !byDay.has(keyOf(d))}
            modifiers={{ withData, noData }}
            modifiersClassNames={{ withData: "swb-cal-data", noData: "swb-cal-nodata" }}
            className="swb-cal"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line px-1 pt-2 text-[11px] text-muted">
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-lake" /> มีค่าที่ทุ่น
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-muted/40" /> เมฆบังทุ่น
              </span>
            </span>
            <span className="tabular-nums">เดือนนี้ {inMonth} วัน</span>
          </div>
        </div>
      )}
    </div>
  );
}
