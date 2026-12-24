"use client";

import { useEffect, useRef } from "react";
import { stepScene } from "@/lib/scenes";
import type { Scene } from "@/lib/types";

export interface UseSceneKeyboardOptions {
  /** รายการที่แสดงอยู่ (เรียงใหม่→เก่า ตามที่ backend ส่งมา) */
  scenes: Scene[];
  selected: Scene | null;
  onSelect: (scene: Scene) => void;
  enabled?: boolean;
}

/** ไม่แย่งปุ่มลูกศรจากช่องกรอก แถบเลื่อน เมนู dialog หรือแผนที่ (MapLibre ใช้ลูกศรเลื่อนแผนที่) */
function ownsArrows(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return true;
  return Boolean(t.closest('[role="slider"], [role="menu"], [role="dialog"], [role="listbox"], .maplibregl-map'));
}

/**
 * ← / → = ภาพก่อนหน้า / ถัดไปตามเวลา (เก่ากว่า / ใหม่กว่า — ทิศเดียวกับไทม์ไลน์)
 * J / K = รายการถัดลงไป / ขึ้นไปในรายการภาพ
 */
export function useSceneKeyboard({ scenes, selected, onSelect, enabled = true }: UseSceneKeyboardOptions) {
  const state = useRef({ scenes, selected, onSelect });
  state.current = { scenes, selected, onSelect };

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || ownsArrows(e.target)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const dir = key === "ArrowLeft" || key === "j" ? -1 : key === "ArrowRight" || key === "k" ? 1 : 0;
      if (!dir) return;
      const { scenes: list, selected: cur, onSelect: select } = state.current;
      const next = stepScene(list, cur, dir);
      if (!next) return;
      e.preventDefault();
      select(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
