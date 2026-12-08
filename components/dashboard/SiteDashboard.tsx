"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TopBar from "@/components/layout/TopBar";
import BuoyPopup from "@/components/map/BuoyPopup";
import type { Basemap, LakeMapHandle, Padding } from "@/components/map/LakeMap";
import LayerPanel from "@/components/panels/LayerPanel";
import SceneCard from "@/components/panels/SceneCard";
import SensorEstimatePanel from "@/components/panels/SensorEstimatePanel";
import RefreshButton from "@/components/scenes/RefreshButton";
import TimelineDock from "@/components/scenes/TimelineDock";
import Icon from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { useFinePointer, useMediaQuery } from "@/hooks/useMediaQuery";
import { useOverlay } from "@/hooks/useOverlay";
import { useSceneKeyboard } from "@/hooks/useSceneKeyboard";
import { useScenes } from "@/hooks/useScenes";
import { useLandsat } from "@/hooks/useLandsat";
import { fmtDateTime } from "@/lib/format";
import { RAMPS } from "@/lib/indices";
import { SITES, type SiteSlug } from "@/lib/sites";
import type { OverlayKind, Scene, Source } from "@/lib/types";
import { cn } from "@/lib/cn";
import UiParameter, { type BuoyReading } from "@/components/Parameter/UIparameter";
import DoAiChartCard, { type DoAiPoint } from "@/components/panels/graphdo";

// ข้อมูลตัวอย่างสำหรับกราฟ DO + พยากรณ์ AI 3 ชั่วโมงล่วงหน้า
const MOCK_DO_AI_SERIES: DoAiPoint[] = [
  { time: "13:00", actual: 6.15 },
  { time: "14:00", actual: 6.38 },
  { time: "15:00", actual: 6.52 },
  // จุดเชื่อมต่อระหว่างค่าจริงปัจจุบันกับจุดเริ่มต้นพยากรณ์ AI
  { time: "16:00", actual: 6.45, predicted: 6.45, upper: 6.45, lower: 6.45 },
  { time: "17:00", predicted: 6.18, upper: 6.35, lower: 6.01 },
  { time: "18:00", predicted: 5.82, upper: 6.08, lower: 5.56 },
  { time: "19:00", predicted: 5.48, upper: 5.82, lower: 5.14 },
];

const LakeMap = dynamic(() => import("@/components/map/LakeMap"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 animate-pulse bg-[#dfe6f1]" />,
});

const HINT_KEY = "swb:hint:scene-keys";
const PLAY_MS = 1500;

const MOCK_BUOY_READING: BuoyReading = {
  recorded_at: "2026-11-27T17:30:00+07:00",
  battery_pct: 92,
  temp: 28.4,
  ph: 7.38,
  do: 6.45,
  turbidity: 14.2,
  tds: 325,
};

/** หน้าติดตามของพื้นที่หนึ่ง — ใช้ร่วมกันทุกพื้นที่ (/botanic, /medical) */
export default function SiteDashboard({ site: slug }: { site: SiteSlug }) {
  const site = SITES[slug];
  const BUOY_ID = site.buoyId;
  const s = useScenes(slug);
  const { toast } = useToast();
  const finePointer = useFinePointer();
  const desktop = useMediaQuery("(min-width: 1280px)");
  const [kind, setKind] = useState<OverlayKind>("ndti");
  const [opacity, setOpacity] = useState(0.85);
  const [basemap, setBasemap] = useState<Basemap>("sat");
  const [chartOpen, setChartOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  // แหล่งภาพบนแถบวันที่: Sentinel-2 (ความขุ่น/คลอโรฟิลล์) หรือ Landsat 8/9 (อุณหภูมิ)
  const [source, setSource] = useState<Source>("s2");
  const ls = useLandsat(slug, source === "landsat");
  const landsatList = useMemo(
    () => (s.onlyClear ? ls.all.filter((x) => x.buoy_has_data) : ls.all),
    [ls.all, s.onlyClear],
  );
  const cur =
    source === "landsat"
      ? { all: ls.all, list: landsatList, selected: ls.selected, select: ls.select, loading: ls.loading, error: ls.error }
      : { all: s.store?.scenes ?? [], list: s.scenes, selected: s.selected, select: s.select, loading: s.loading, error: s.loadError };
  const changeSource = (k: Source) => {
    if (k === source) return;
    setPlaying(false);
    setChartOpen(false);
    setSource(k);
    setKind(k === "landsat" ? "lst" : "ndti");
  };
  const ov = useOverlay(cur.selected, kind, s.store?.aoi_bbox, slug);
  const mapCtl = useRef<LakeMapHandle | null>(null);

  const buoy = s.store?.buoy ?? null;
  const allScenes = cur.all;
  const enabledIds = useMemo(() => new Set(cur.list.map((x) => x.image_id)), [cur.list]);

  // เลือกเอง = หยุดเล่นไล่ภาพ
  const select = cur.select;
  const pick = useCallback(
    (scene: Scene) => {
      setPlaying(false);
      select(scene);
    },
    [select],
  );

  /** dir = +1 ใหม่กว่า, -1 เก่ากว่า (s.scenes เรียงใหม่→เก่า) */
  const step = useCallback(
    (dir: -1 | 1, list: Scene[], cur: string | null): Scene | null => {
      if (list.length === 0) return null;
      const i = list.findIndex((x) => x.image_id === cur);
      if (i === -1) return list[0];
      return list[i - dir] ?? null;
    },
    [],
  );

  useSceneKeyboard({ scenes: cur.list, selectedId: cur.selected?.image_id ?? null, onSelect: pick });

  // เล่นไล่ภาพจากเก่าไปใหม่
  const playState = useRef({ list: cur.list, cur: cur.selected?.image_id ?? null });
  playState.current = { list: cur.list, cur: cur.selected?.image_id ?? null };
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      const { list, cur } = playState.current;
      const next = step(1, list, cur);
      if (!next) {
        setPlaying(false);
        return;
      }
      select(next);
    }, PLAY_MS);
    return () => window.clearInterval(t);
  }, [playing, select, step]);

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const { list, cur } = playState.current;
    // อยู่ภาพใหม่สุดแล้ว: เริ่มจากภาพเก่าสุด
    if (list.length && (list[0].image_id === cur || !cur)) select(list[list.length - 1]);
    setPlaying(true);
  };

  // บอกครั้งเดียวว่ากดลูกศรเปลี่ยนภาพได้ (เฉพาะเครื่องที่มีคีย์บอร์ด)
  const hasMany = !cur.loading && cur.list.length > 1;
  useEffect(() => {
    if (!hasMany || !finePointer) return;
    try {
      if (window.localStorage.getItem(HINT_KEY)) return;
    } catch {
      return;
    }
    const t = window.setTimeout(() => {
      toast("กด ← → เพื่อเปลี่ยนวันที่ได้เลย", { icon: "keyboard" });
      try {
        window.localStorage.setItem(HINT_KEY, "1");
      } catch {
        /* storage ถูกบล็อก รอบหน้าแสดงอีกก็ไม่เป็นไร */
      }
    }, 1500);
    return () => window.clearTimeout(t);
  }, [hasMany, finePointer, toast]);

  // เว้นขอบให้พ้นปุ่มซูม (ขวาบน) และสเกลสีย่อ (ซ้ายล่างบนมือถือ)
  const padding: Padding = desktop
    ? { top: 40, left: 40, right: 72, bottom: 40 }
    : { top: 24, left: 24, right: 64, bottom: 56 };

  const ramp = kind === "truecolor" ? null : RAMPS[kind];

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <RefreshButton
        refreshing={s.refreshing}
        onRefresh={async () => {
          const r = await s.refresh();
          ls.reload(); // backend ดึง Landsat ในรอบเดียวกัน
          return r;
        }}
      />
      <p className="text-xs text-[#a9b6cf]">
        {s.store?.updated_at ? <>ดึงล่าสุด {fmtDateTime(s.store.updated_at)} น.</> : "ยังไม่เคยดึงข้อมูล"}
      </p>
    </div>
  );

  return (
    <main className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 p-3 sm:gap-4 sm:p-5">
      <TopBar site={slug} onPlaceClick={() => mapCtl.current?.resetView()} />
      <UiParameter
        reading={MOCK_BUOY_READING}
        loading={false}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)_340px] xl:items-start">
        {/* กรอบแผนที่ (มือถืออยู่บนสุด, เดสก์ท็อปอยู่กลาง) */}
        <div className="relative h-[60svh] min-h-[380px] overflow-hidden rounded-panel bg-[#dfe6f1] shadow-float md:col-span-2 md:h-[min(62svh,640px)] xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:h-[clamp(520px,calc(100dvh-280px),860px)]">
          <LakeMap
            center={buoy ? [buoy.lon, buoy.lat] : site.center}
            aoi={s.aoi?.geometry}
            fitBBox={s.store?.aoi_bbox}
            fitPadding={padding}
            overlay={ov.overlay}
            overlayOpacity={opacity}
            basemap={basemap}
            buoy={buoy}
            buoyName={`ทุ่น ${BUOY_ID}`}
            buoyPopup={<BuoyPopup buoyId={BUOY_ID} scene={cur.selected} />}
            controlRef={mapCtl}
          />

          {s.status && (
            <div
              role={s.status.tone === "error" ? "alert" : "status"}
              className={cn(
                "absolute top-3 left-1/2 z-20 flex w-[min(520px,calc(100%-96px))] -translate-x-1/2 items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-float",
                s.status.tone === "error" ? "bg-bad-soft text-bad" : "bg-night text-white",
              )}
            >
              <Icon name={s.status.tone === "error" ? "error" : "refresh"} spin={s.status.tone !== "error"} size={14} className="mt-0.5" />
              <p className="min-w-0 flex-1">{s.status.message}</p>
              {!s.refreshing && (
                <button type="button" onClick={s.dismissStatus} aria-label="ปิดข้อความ" className="-m-1 grid size-8 place-items-center rounded-lg hover:bg-black/5">
                  <Icon name="close" size={13} />
                </button>
              )}
            </div>
          )}

          {s.aoi?.provisional && !s.status && (
            <p className="absolute top-3 left-3 z-10 max-w-[calc(100%-80px)] rounded-xl bg-white/90 px-3 py-2 text-xs text-body shadow-float backdrop-blur">
              ยังไม่มีขอบเขตสระ ใช้กรอบรอบจุดทุ่นไปก่อน
            </p>
          )}

          <MapControls ctl={mapCtl} className="absolute top-3 right-3 z-10 flex flex-col" />

          {/* สเกลสีย่อบนแผนที่ (จอเล็ก — จอกว้างดูในแผงชั้นข้อมูลข้างๆ) */}
          {ramp && (
            <div className="absolute bottom-3 left-3 z-10 w-44 rounded-xl bg-white/90 px-2.5 py-2 text-[11px] shadow-float backdrop-blur xl:hidden">
              <span className="block h-1.5 rounded-full" style={{ background: `linear-gradient(90deg, ${ramp.palette.join(",")})` }} />
              <span className="mt-1 flex justify-between text-muted">
                <span>{ramp.lowLabel}</span>
                <span>{ramp.highLabel}</span>
              </span>
            </div>
          )}
        </div>

       {/* คอลัมน์ซ้าย: การ์ดภาพดาวเทียม + การ์ดกราฟ AI วิเคราะห์ DO */}
       <div className="order-2 flex flex-col gap-3 sm:gap-4 xl:order-none xl:col-start-1 xl:row-start-1">
          <SceneCard
            scene={cur.selected}
            kind={kind}
            loading={cur.loading}
            footer={footer}
          />

          <DoAiChartCard
            points={MOCK_DO_AI_SERIES}
            loading={false}
            className="min-h-[470px] flex-1"
          />
        </div>

        {/* คอลัมน์ขวา (ข้างแผนที่): ชั้นข้อมูล + ค่า 5 พารามิเตอร์จากทุ่น */}
        <div className="order-3 flex flex-col gap-3 sm:gap-4 md:self-start xl:order-none xl:col-start-3 xl:row-start-1">
          <LayerPanel
            kind={kind}
            onKind={setKind}
            opacity={opacity}
            onOpacity={setOpacity}
            basemap={basemap}
            onBasemap={setBasemap}
            loading={ov.loading}
            error={ov.error}
            source={source}
            className="flex-1"
          />
</div>
          

        {/* แถบไทม์ไลน์ด้านล่าง */}
        <TimelineDock
          className="order-1 md:col-span-2 xl:order-none xl:col-span-3 xl:row-start-2"
          allScenes={allScenes}
          enabledIds={enabledIds}
          selected={cur.selected}
          onSelect={pick}
          source={source}
          onSource={changeSource}
          onStep={(d) => {
            const next = step(d, cur.list, cur.selected?.image_id ?? null);
            if (next) pick(next);
          }}
          playing={playing}
          onTogglePlay={togglePlay}
          onlyClear={s.onlyClear}
          onOnlyClear={s.setOnlyClear}
          chartOpen={chartOpen}
          onChartOpen={setChartOpen}
          loading={cur.loading}
          empty={
            <p className="rounded-xl bg-haze px-4 py-6 text-center text-sm text-muted">
              {cur.error ? (
                <>
                  ต่อ backend ไม่ได้: {cur.error}{" "}
                  <button type="button" onClick={source === "landsat" ? ls.reload : s.reload} className="font-semibold text-lake underline underline-offset-2">
                    ลองอีกครั้ง
                  </button>
                </>
              ) : (
                source === "landsat"
                  ? "ยังไม่มีภาพ Landsat กดดึงภาพใหม่ หรือรัน python -m scripts.backfill"
                  : "ยังไม่มีภาพ กดดึงภาพใหม่ในการ์ดวันที่"
              )}
            </p>
          }
        />

        {/* ค่าประมาณเซนเซอร์ 5 ตัวจากดาวเทียม + วิธีคำนวณ */}
        <SensorEstimatePanel
          className="order-4 md:col-span-2 xl:order-none xl:col-span-3 xl:row-start-3"
          scene={cur.selected}
          calibration={s.store?.calibration}
          landsat={s.store?.landsat_summary}
          loading={cur.loading}
        />
      </div>
    </main>
  );
}

function MapControls({ ctl, className }: { ctl: React.RefObject<LakeMapHandle | null>; className?: string }) {
  const btn = "grid size-11 place-items-center text-ink transition-colors hover:bg-lake-soft hover:text-lake";
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-white/95 shadow-float backdrop-blur", className)}>
      <button type="button" aria-label="ซูมเข้า" title="ซูมเข้า" onClick={() => ctl.current?.zoomIn()} className={btn}>
        <Icon name="zoomIn" size={14} />
      </button>
      <button type="button" aria-label="ซูมออก" title="ซูมออก" onClick={() => ctl.current?.zoomOut()} className={btn}>
        <Icon name="zoomOut" size={14} />
      </button>
      <button type="button" aria-label="กลับไปดูทั้งสระ" title="กลับไปดูทั้งสระ" onClick={() => ctl.current?.resetView()} className={btn}>
        <Icon name="resetView" size={14} />
      </button>
    </div>
  );
}