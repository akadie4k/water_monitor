"use client";

import dynamic from "next/dynamic";
import Icon from "@/components/ui/Icon";
import { CHART_SERIES } from "@/components/charts/IndexChart";
import type { Scene } from "@/lib/types";
import { cn } from "@/lib/cn";

const IndexChart = dynamic(() => import("@/components/charts/IndexChart"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse rounded-xl bg-haze" />,
});

const SWATCH: Record<string, string> = { lake: "bg-lake", "buoy-deep": "bg-buoy-deep", muted: "bg-muted" };

export interface IndexChartCardProps {
  /** ภาพ Sentinel-2 ที่ผ่านตัวกรอง */
  scenes: Scene[];
  selected: Scene | null;
  onSelect: (s: Scene) => void;
  open: boolean;
  onOpen: (v: boolean) => void;
  className?: string;
}

/** การ์ดกราฟค่าดัชนีที่จุดวางทุ่น (พับเก็บได้) */
export default function IndexChartCard({ scenes, selected, onSelect, open, onOpen, className }: IndexChartCardProps) {
  const hasData = scenes.some((s) => s.buoy_has_data);

  return (
    <section
      aria-label="กราฟค่าดัชนีที่จุดวางทุ่น"
      className={cn("rounded-panel border border-slate-200/80 bg-white p-3.5 shadow-float sm:p-4", className)}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1">
        <h2 className="text-[15px] font-semibold text-ink">ค่าดัชนีที่จุดวางทุ่น</h2>
        {open && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-body" aria-label="คำอธิบายเส้นกราฟ">
            {CHART_SERIES.map((x) => (
              <li key={x.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={cn("h-[3px] w-4 rounded-full", SWATCH[x.color])} />
                {x.name}
                {x.lower && <span className="text-muted">(แผงล่าง)</span>}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => onOpen(!open)}
          className={cn(
            "ml-auto flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors",
            open ? "bg-night text-white shadow-xs" : "bg-slate-100 text-ink hover:bg-blue-50 hover:text-blue-700",
          )}
        >
          <Icon name="chart" size={13} />
          {open ? "ซ่อนกราฟ" : "ดูกราฟ"}
        </button>
      </div>

      {open && (
        <div className="drawer-in mt-3 h-56 sm:h-64">
          {hasData ? (
            <IndexChart className="h-full" scenes={scenes} selected={selected} onPick={onSelect} />
          ) : (
            <p className="grid h-full place-items-center rounded-xl bg-haze px-4 text-center text-sm text-muted">
              ทุกภาพที่มีอยู่ถูกเมฆบังจุดวางทุ่น ภาพฟ้าโปร่งมักได้ช่วง ก.พ.–ก.ย.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
