"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { siteApi } from "@/lib/api";
import type { SiteSlug } from "@/lib/sites";
import type { Scene } from "@/lib/types";

export interface UseLandsat {
  /** ทุกภาพ เรียงใหม่→เก่า */
  all: Scene[];
  loading: boolean;
  error: string | null;
  selected: Scene | null;
  select: (s: Scene) => void;
  reload: () => void;
}

function toSceneArray(data: unknown): Scene[] {
  if (Array.isArray(data)) return data as Scene[];
  if (data && typeof data === "object" && Array.isArray((data as { scenes?: unknown }).scenes)) {
    return (data as { scenes: Scene[] }).scenes;
  }
  return [];
}

/** ภาพ Landsat 8/9 (อุณหภูมิผิวน้ำ) ของพื้นที่ — โหลดครั้งแรกเมื่อ `enabled` */
export function useLandsat(site: SiteSlug, enabled: boolean): UseLandsat {
  const [all, setAll] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    const key = `${site}:${attempt}`;
    if (!enabled || loaded === key) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    siteApi(site)
      .landsat()
      .then((raw: unknown) => {
        if (cancelled) return;
        const list = toSceneArray(raw);
        setAll(list);
        setLoaded(key);
        setSelectedId((cur) =>
          cur && list.some((x) => x.image_id === cur) ? cur : (list.find((x) => x.buoy_has_data) ?? list[0])?.image_id ?? null,
        );
      })
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [site, enabled, attempt, loaded]);

  const selected = useMemo(() => all.find((x) => x.image_id === selectedId) ?? null, [all, selectedId]);
  const select = useCallback((s: Scene) => setSelectedId(s.image_id), []);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { all, loading, error, selected, select, reload };
}