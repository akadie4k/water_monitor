import type { Scene } from "@/lib/types";

/** วันของภาพ (เวลาไทย) เป็นคีย์ "YYYY-MM-DD" */
export const dayKey = (s: Scene) => s.datetime.slice(0, 10);

/**
 * ภาพถัดไปตามเวลาในรายการที่กรองแล้ว (รายการเรียงใหม่→เก่า)
 * dir = +1 ใหม่กว่า, -1 เก่ากว่า · ภาพปัจจุบันไม่อยู่ในรายการก็นับต่อจากวันที่ของมันได้
 */
export function stepScene(list: Scene[], cur: Scene | null, dir: -1 | 1): Scene | null {
  if (list.length === 0) return null;
  if (!cur) return list[0];
  const i = list.findIndex((x) => x.image_id === cur.image_id);
  if (i !== -1) return list[i - dir] ?? null;
  if (dir === -1) return list.find((x) => x.time_ms < cur.time_ms) ?? null;
  const newer = list.filter((x) => x.time_ms > cur.time_ms);
  return newer[newer.length - 1] ?? null;
}

/** ภาพที่ดีที่สุดของแต่ละวัน (มีค่าที่ทุ่นก่อน แล้วฟ้าโปร่งมากกว่า) — วันเดียวกันอาจมี 2 ไทล์ */
export function bestByDay(scenes: Scene[]): Map<string, Scene> {
  const m = new Map<string, Scene>();
  for (const s of scenes) {
    const k = dayKey(s);
    const cur = m.get(k);
    if (
      !cur ||
      (s.buoy_has_data && !cur.buoy_has_data) ||
      (s.buoy_has_data === cur.buoy_has_data && s.clear_frac > cur.clear_frac)
    ) {
      m.set(k, s);
    }
  }
  return m;
}
