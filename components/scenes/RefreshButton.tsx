"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import type { RefreshResult } from "@/hooks/useScenes";
import { fmtDate, fmtDateTime } from "@/lib/format";
import type { Scene } from "@/lib/types";
import { cn } from "@/lib/cn";

type Outcome =
  | { kind: "idle" }
  | { kind: "found"; added: number; newest: Scene }
  | { kind: "none" }
  | { kind: "error" };

export interface RefreshButtonProps {
  refreshing: boolean;
  /** เวลาที่ระบบตรวจล่าสุด */
  updatedAt?: string;
  onRefresh: () => Promise<RefreshResult>;
  /** ไปดูภาพใหม่ที่เพิ่งได้มา */
  onView: (scene: Scene) => void;
  className?: string;
}

/** สถานะข้อมูล + ปุ่มเช็กภาพใหม่: บอกผลตรงนี้ และไม่เปลี่ยนภาพที่ดูอยู่จนกว่าจะกด "ดูภาพใหม่" */
export default function RefreshButton({ refreshing, updatedAt, onRefresh, onView, className }: RefreshButtonProps) {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });

  const run = async () => {
    if (refreshing) return;
    setOutcome({ kind: "idle" });
    const r = await onRefresh();
    if (!r.ok) setOutcome({ kind: "error" });
    else if (r.newest) setOutcome({ kind: "found", added: r.added, newest: r.newest });
    else setOutcome({ kind: "none" });
  };

  const checked = updatedAt ? `ตรวจล่าสุด ${fmtDateTime(updatedAt)} น.` : "ยังไม่เคยตรวจ";
  const text = refreshing
    ? { title: "กำลังเช็กกับดาวเทียม", sub: "ดูภาพเดิมต่อได้เลย" }
    : outcome.kind === "found"
      ? { title: `มีภาพใหม่ ${outcome.added} ภาพ`, sub: `ล่าสุดถ่ายเมื่อ ${fmtDate(outcome.newest.datetime)}` }
      : outcome.kind === "none"
        ? { title: "ยังไม่มีภาพใหม่", sub: "ตรวจเมื่อสักครู่" }
        : outcome.kind === "error"
          ? { title: "เช็กไม่สำเร็จ", sub: "ดูสาเหตุบนแผนที่" }
          : { title: null, sub: checked };

  const found = !refreshing && outcome.kind === "found" ? outcome : null;

  return (
    <div className={cn("flex items-center justify-between gap-3.5", className)}>
      <div role="status" className="min-w-0 text-[13px] leading-snug sm:text-right">
        {text.title && (
          <p
            className={cn(
              "font-semibold",
              !refreshing && outcome.kind === "error" ? "text-bad" : found ? "text-lake-hover" : "text-ink",
            )}
          >
            {text.title}
          </p>
        )}
        <p className="text-muted tabular-nums">{text.sub}</p>
      </div>

      {found ? (
        <button
          type="button"
          onClick={() => {
            onView(found.newest);
            setOutcome({ kind: "idle" });
          }}
          className="h-[50px] shrink-0 rounded-[14px] bg-lake px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-lake-hover"
        >
          ดูภาพใหม่
        </button>
      ) : (
        <button
          type="button"
          onClick={run}
          aria-disabled={refreshing || undefined}
          aria-busy={refreshing || undefined}
          className={cn(
            "flex h-[50px] shrink-0 items-center gap-2.5 rounded-[14px] border border-line bg-white px-4 text-[15px] font-semibold whitespace-nowrap transition-colors",
            refreshing ? "cursor-progress text-muted" : "text-ink hover:bg-haze",
          )}
        >
          <Icon name="refresh" spin={refreshing} size={15} className="text-lake" />
          {refreshing ? "กำลังเช็ก" : outcome.kind === "error" ? "ลองอีกครั้ง" : "เช็กภาพใหม่"}
        </button>
      )}
    </div>
  );
}
