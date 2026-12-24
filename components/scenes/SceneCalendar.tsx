"use client";

import { useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { th } from "react-day-picker/locale";
import Icon from "@/components/ui/Icon";
import { fmtDate } from "@/lib/format";
import { clearPct } from "@/lib/indices";
import { bestByDay, dayKey } from "@/lib/scenes";
import type { Scene } from "@/lib/types";
import { cn } from "@/lib/cn";

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDay = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** เดือนเป็นเลขลำดับเดียว ใช้บวกลบและเทียบขอบเขตได้ตรงๆ */
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();
const monthDate = (i: number) => new Date(Math.floor(i / 12), i % 12, 1);

const MONTH_LONG = new Intl.DateTimeFormat("th-TH", { month: "long" });
const monthLabel = (d: Date) => `${MONTH_LONG.format(d)} ${d.getFullYear() + 543}`;

export interface SceneCalendarProps {
  /** ทุกภาพของแหล่งที่เลือก (เรียงใหม่→เก่า) */
  scenes: Scene[];
  selected: Scene | null;
  onSelect: (s: Scene) => void;
  /** เลือกได้เฉพาะวันที่อ่านค่าที่ทุ่นได้ */
  onlyBuoyData: boolean;
  onOnlyBuoyData: (v: boolean) => void;
  /** true = จอกว้าง: สองเดือนคู่กัน + ปุ่มลัดด้านซ้าย */
  wide: boolean;
}

/** เนื้อในปฏิทินเลือกภาพ: ปุ่มลัด, ปฏิทินรายวัน และมุมมองทั้งปี */
export default function SceneCalendar({
  scenes, selected, onSelect, onlyBuoyData, onOnlyBuoyData, wide,
}: SceneCalendarProps) {
  const byDay = useMemo(() => bestByDay(scenes), [scenes]);
  const span = wide ? 2 : 1;

  const { withData, noData, first, last, perMonth } = useMemo(() => {
    const keys = [...byDay.keys()].sort();
    const counts = new Map<string, { all: number; read: number }>();
    for (const k of keys) {
      const c = counts.get(k.slice(0, 7)) ?? { all: 0, read: 0 };
      c.all++;
      if (byDay.get(k)!.buoy_has_data) c.read++;
      counts.set(k.slice(0, 7), c);
    }
    return {
      withData: keys.filter((k) => byDay.get(k)!.buoy_has_data).map(toDay),
      noData: keys.filter((k) => !byDay.get(k)!.buoy_has_data).map(toDay),
      first: monthIndex(toDay(keys[0])),
      last: monthIndex(toDay(keys[keys.length - 1])),
      perMonth: counts,
    };
  }, [byDay]);

  const readable = scenes.filter((s) => s.buoy_has_data).length;

  const presets = useMemo(() => {
    const target = Date.now() - 365 * DAY_MS;
    const near = scenes
      .filter((s) => s.buoy_has_data && Math.abs(s.time_ms - target) < 45 * DAY_MS)
      .sort((a, b) => Math.abs(a.time_ms - target) - Math.abs(b.time_ms - target))[0];
    const items: { name: string; scene: Scene | undefined }[] = [
      { name: "ภาพล่าสุด", scene: scenes[0] },
      { name: "ล่าสุดที่อ่านค่าได้", scene: scenes.find((s) => s.buoy_has_data) },
    ];
    if (wide) items.push({ name: "ช่วงนี้ของปีที่แล้ว", scene: near });
    return items.filter((x): x is { name: string; scene: Scene } => Boolean(x.scene));
  }, [scenes, wide]);

  // เดือนซ้ายสุดที่แสดง: จอกว้างต้องเหลือที่ให้เดือนขวาไม่เลยเดือนล่าสุด
  const maxLeft = Math.max(first, last - (span - 1));
  const clamp = (i: number) => Math.min(maxLeft, Math.max(first, i));
  const selDay = selected ? toDay(dayKey(selected)) : undefined;
  const [left, setLeft] = useState(() => clamp(selDay ? monthIndex(selDay) : last));
  const [view, setView] = useState<"days" | "year">("days");
  const [year, setYear] = useState(() => Math.floor(last / 12));

  const days = view === "days";
  const shownLeft = clamp(left);
  const canBack = days ? shownLeft > first : year > Math.floor(first / 12);
  const canForward = days ? shownLeft < maxLeft : year < Math.floor(last / 12);
  const move = (dir: -1 | 1) => (days ? setLeft(clamp(shownLeft + dir)) : setYear(year + dir));

  const allowed = (k: string) => {
    const s = byDay.get(k);
    return Boolean(s && (!onlyBuoyData || s.buoy_has_data));
  };

  return (
    <div className={cn(wide && "flex")}>
      {/* ปุ่มลัด */}
      <div className={cn(wide ? "flex w-52 shrink-0 flex-col gap-0.5 rounded-l-panel bg-haze/60 px-3 py-4" : "mb-3 grid grid-cols-2 gap-2")}>
        {wide && <p className="px-3 pb-1.5 text-[13px] font-medium text-muted">ไปเร็ว</p>}
        {presets.map((p) => {
          const on = p.scene.image_id === selected?.image_id;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => onSelect(p.scene)}
              className={cn(
                "min-h-12 rounded-control px-3 py-1.5 text-left transition-colors",
                on ? "bg-lake-soft text-lake-hover" : wide ? "text-ink hover:bg-white" : "bg-haze text-ink",
              )}
            >
              <span className="block text-sm leading-snug font-semibold">{p.name}</span>
              <span className={cn("block text-xs leading-snug tabular-nums", !on && "text-muted")}>{fmtDate(p.scene.datetime)}</span>
            </button>
          );
        })}
      </div>

      <div className={cn("flex min-w-0 flex-col gap-3", wide && "w-[712px] px-5 py-4")}>
        <div className="flex items-center justify-between">
          <NavButton icon="prev" label={days ? "เดือนก่อนหน้า" : "ปีก่อนหน้า"} disabled={!canBack} onClick={() => move(-1)} />
          <button
            type="button"
            aria-expanded={!days}
            onClick={() => {
              setYear(Math.floor((shownLeft + span - 1) / 12));
              setView(days ? "year" : "days");
            }}
            className="flex min-h-11 items-center gap-2 rounded-control px-4 text-base font-semibold text-ink transition-colors hover:bg-haze"
          >
            <span aria-live="polite">{!days ? `ปี ${year + 543}` : wide ? "เลือกเดือนหรือปี" : monthLabel(monthDate(shownLeft))}</span>
            <Icon name="chevronDown" size={11} className={cn("text-muted transition-transform", !days && "rotate-180")} />
          </button>
          <NavButton icon="next" label={days ? "เดือนถัดไป" : "ปีถัดไป"} disabled={!canForward} onClick={() => move(1)} />
        </div>

        <div className={wide ? "min-h-[318px]" : "min-h-[306px]"}>
          {days ? (
            <DayPicker
              mode="single"
              autoFocus
              locale={th}
              hideNavigation
              numberOfMonths={span}
              month={monthDate(shownLeft)}
              onMonthChange={(d) => setLeft(clamp(monthIndex(d)))}
              startMonth={monthDate(first)}
              endMonth={monthDate(last)}
              selected={selDay}
              onDayClick={(d, m) => {
                const s = byDay.get(keyOf(d));
                if (s && !m.disabled) onSelect(s);
              }}
              disabled={(d) => !allowed(keyOf(d))}
              modifiers={{ withData, noData }}
              modifiersClassNames={{ withData: "swb-cal-data", noData: "swb-cal-nodata" }}
              formatters={{ formatCaption: monthLabel }}
              labels={{
                labelDayButton: (d) => {
                  const s = byDay.get(keyOf(d));
                  const date = `${d.getDate()} ${monthLabel(d)}`;
                  if (!s) return `${date} ไม่มีภาพ`;
                  return `${date} ฟ้าโปร่ง ${clearPct(s.clear_frac)}% ${s.buoy_has_data ? "อ่านค่าที่ทุ่นได้" : "อ่านค่าที่ทุ่นไม่ได้"}`;
                },
              }}
              className={cn("swb-cal", !wide && "swb-cal--sheet")}
            />
          ) : (
            <div className={cn("grid gap-2", wide ? "grid-cols-4" : "grid-cols-3")}>
              {Array.from({ length: 12 }, (_, m) => {
                const c = perMonth.get(`${year}-${pad(m + 1)}`);
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!c}
                    onClick={() => {
                      setLeft(clamp(year * 12 + m));
                      setView("days");
                    }}
                    className={cn(
                      "rounded-[14px] px-1 transition-shadow enabled:hover:ring-2 enabled:hover:ring-lake",
                      wide ? "h-24" : "h-[70px]",
                      c?.read ? "bg-lake-soft text-ink" : c ? "bg-haze text-ink" : "bg-haze/60 text-muted/70",
                    )}
                  >
                    <span className="block text-sm font-semibold">{MONTH_LONG.format(new Date(year, m, 1))}</span>
                    <span className="block text-xs tabular-nums">{c ? `${c.all} ภาพ อ่านได้ ${c.read}` : "ไม่มีภาพ"}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-t border-line pt-3 text-[13px]">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-4 rounded-[5px] bg-[#cfdcfb]" />
              <span className="tabular-nums">อ่านค่าที่ทุ่นได้ {readable} ภาพ</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-4 rounded-[5px] border-[1.5px] border-dashed border-[#8b99b1]" />
              <span className="tabular-nums">อ่านค่าไม่ได้ {scenes.length - readable} ภาพ</span>
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={onlyBuoyData}
            onClick={() => onOnlyBuoyData(!onlyBuoyData)}
            className={cn("flex min-h-11 items-center gap-2.5 font-medium text-ink", !wide && "w-full justify-between")}
          >
            เฉพาะวันที่อ่านค่าได้
            <span aria-hidden="true" className={cn("flex h-6 w-10 rounded-full p-[3px] transition-colors", onlyBuoyData ? "bg-lake" : "bg-[#7d8ba4]")}>
              <span className={cn("size-[18px] rounded-full bg-white transition-transform", onlyBuoyData && "translate-x-4")} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

function NavButton({ icon, label, disabled, onClick }: { icon: "prev" | "next"; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-control text-ink transition-colors hover:bg-haze disabled:opacity-30"
    >
      <Icon name={icon} size={14} />
    </button>
  );
}
