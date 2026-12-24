"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TopBar from "@/components/layout/TopBar";
import BuoyPopup from "@/components/map/BuoyPopup";
import type { Basemap, LakeMapHandle, Padding } from "@/components/map/LakeMap";
import LayerPanel from "@/components/panels/LayerPanel";
import SceneCard from "@/components/panels/SceneCard";
import SensorEstimatePanel from "@/components/panels/SensorEstimatePanel";
import DateBar from "@/components/scenes/DateBar";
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
import { stepScene } from "@/lib/scenes";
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
  const [mapExpanded, setMapExpanded] = useState(false);
  // แหล่งภาพบนแถบวันที่: Sentinel-2 (ความขุ่น/คลอโรฟิลล์) หรือ Landsat 8/9 (อุณหภูมิ)
  const [source, setSource] = useState<Source>("s2");
  const ls = useLandsat(slug, source === "landsat");
  // ตัวกรองชุดเดียว ใช้ร่วมกันทั้งแถบวันที่ ปุ่มข้ามภาพ การเล่น และคีย์บอร์ด
  const [onlyBuoyData, setOnlyBuoyData] = useState(false);
  const s2List = useMemo(
    () => (onlyBuoyData ? s.scenes.filter((x) => x.buoy_has_data) : s.scenes),
    [s.scenes, onlyBuoyData],
  );
  const landsatList = useMemo(
    () => (s.onlyClear || onlyBuoyData ? ls.all.filter((x) => x.buoy_has_data) : ls.all),
    [ls.all, s.onlyClear, onlyBuoyData],
  );
  const cur =
    source === "landsat"
      ? { all: ls.all, list: landsatList, selected: ls.selected, select: ls.select, loading: ls.loading, error: ls.error }
      : { all: s.store?.scenes ?? [], list: s2List, selected: s.selected, select: s.select, loading: s.loading, error: s.loadError };
  const changeSource = (k: Source) => {
    if (k === source) return;
    setPlaying(false);
    setChartOpen(false);
    setOnlyBuoyData(false);
    setSource(k);
    setKind(k === "landsat" ? "lst" : "ndti");
  };
  const ov = useOverlay(cur.selected, kind, s.store?.aoi_bbox, slug);
  const mapCtl = useRef<LakeMapHandle | null>(null);
  const expandedMapCtl = useRef<LakeMapHandle | null>(null);

  useEffect(() => {
    if (!mapExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMapExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mapExpanded]);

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

  /** dir = +1 ใหม่กว่า, -1 เก่ากว่า */
  const goStep = (dir: -1 | 1) => {
    const next = stepScene(cur.list, cur.selected, dir);
    if (next) pick(next);
  };

  useSceneKeyboard({ scenes: cur.list, selected: cur.selected, onSelect: pick });

  // เล่นไล่ภาพจากเก่าไปใหม่
  const playState = useRef({ list: cur.list, cur: cur.selected });
  playState.current = { list: cur.list, cur: cur.selected };
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      const { list, cur } = playState.current;
      const next = stepScene(list, cur, 1);
      if (!next) {
        setPlaying(false);
        return;
      }
      select(next);
    }, PLAY_MS);
    return () => window.clearInterval(t);
  }, [playing, select]);

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const { list, cur } = playState.current;
    // อยู่ภาพใหม่สุดแล้ว: เริ่มจากภาพเก่าสุด
    if (list.length && (!cur || !stepScene(list, cur, 1))) select(list[list.length - 1]);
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
    ? { top: 28, left: 28, right: 64, bottom: 28 }
    : { top: 20, left: 20, right: 56, bottom: 44 };

  const ramp = kind === "truecolor" ? null : RAMPS[kind];

  const footer = (
    <div className="relative z-10 flex w-full flex-nowrap items-center justify-between gap-2">
      <div className="w-fit shrink-0 [&_button]:w-auto [&_button]:px-3 [&_button]:py-1.5 [&_button]:text-xs">
        <RefreshButton
          refreshing={s.refreshing}
          onRefresh={async () => {
            const r = await s.refresh();
            ls.reload(); // backend ดึง Landsat ในรอบเดียวกัน
            return r;
          }}
        />
      </div>
      <p className="ml-auto shrink-0 whitespace-nowrap text-right text-[11px] text-[#a9b6cf] tabular-nums">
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
      <DateBar
        scenes={allScenes}
        selected={cur.selected}
        onSelect={pick}
        onStep={goStep}
        canPrev={stepScene(cur.list, cur.selected, -1) !== null}
        canNext={stepScene(cur.list, cur.selected, 1) !== null}
        onlyBuoyData={onlyBuoyData}
        onOnlyBuoyData={setOnlyBuoyData}
        loading={cur.loading}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)_340px]">
        {/* คอลัมน์ซ้าย: การ์ดภาพดาวเทียม */}
        <div className="relative z-20 order-2 flex flex-col gap-3 sm:gap-4 xl:order-none xl:col-start-1 xl:row-start-1 xl:min-h-[430px]">
          <SceneCard
            scene={cur.selected}
            kind={kind}
            loading={cur.loading}
            footer={footer}
            className="h-full"
          />
        </div>

        {/* คอลัมน์กลาง: กรอบแผนที่สี่เหลี่ยมผืนผ้าแนวนอน */}
        <div className="relative z-10 aspect-[16/9] max-h-[340px] w-full overflow-hidden rounded-panel bg-[#dfe6f1] shadow-float md:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:aspect-auto xl:h-[430px] xl:max-h-[430px]">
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

          <MapControls
            ctl={mapCtl}
            expanded={false}
            onToggleExpand={() => setMapExpanded(true)}
            className="absolute top-3 right-3 z-10 flex flex-col"
          />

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

        {/* คอลัมน์ขวา: แผงชั้นข้อมูล */}
        <div className="relative z-10 order-3 flex flex-col gap-3 sm:gap-4 xl:order-none xl:col-start-3 xl:row-start-1 xl:h-[430px]">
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
            className="h-full"
          />
        </div>

        {/* แถวล่างใต้แผนที่เต็ม 3 คอลัมน์: การ์ดกราฟ AI พยากรณ์ DO */}
        <div className="relative z-0 order-4 md:col-span-2 xl:order-none xl:col-span-3 xl:row-start-2">
          <DoAiChartCard
            points={MOCK_DO_AI_SERIES}
            loading={false}
            className="h-[310px] w-full sm:h-[330px] xl:h-[340px]"
          />
        </div>

        {/* แถบไทม์ไลน์ */}
        <TimelineDock
          className="order-1 md:col-span-2 xl:order-none xl:col-span-3 xl:row-start-3"
          allScenes={allScenes}
          enabledIds={enabledIds}
          selected={cur.selected}
          onSelect={pick}
          source={source}
          onSource={changeSource}
          onStep={goStep}
          playing={playing}
          onTogglePlay={togglePlay}
          onlyClear={s.onlyClear}
          onOnlyClear={s.setOnlyClear}
          onlyBuoyData={onlyBuoyData}
          onOnlyBuoyData={setOnlyBuoyData}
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
          className="order-5 md:col-span-2 xl:order-none xl:col-span-3 xl:row-start-4"
          scene={cur.selected}
          calibration={s.store?.calibration}
          landsat={s.store?.landsat_summary}
          loading={cur.loading}
        />
      </div>

      {mapExpanded && (
        <div
          onClick={() => setMapExpanded(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="แผนที่แบบขยายเต็มจอ"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-[1440px] flex-col overflow-hidden rounded-panel border border-slate-200 bg-white p-4 shadow-2xl sm:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-lake" />
                <h3 className="text-base font-semibold text-ink sm:text-lg">
                  แผนที่ติดตามพื้นที่ — {site.name ?? BUOY_ID}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMapExpanded(false)}
                aria-label="ปิดหน้าต่างขยายแผนที่"
                className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-slate-200"
              >
                <span>ย่อแผนที่ (ESC)</span>
                <Icon name="close" size={14} />
              </button>
            </div>

            <div className="relative h-[72vh] min-h-[460px] w-full overflow-hidden rounded-2xl bg-[#dfe6f1]">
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
                controlRef={expandedMapCtl}
              />

              <MapControls
                ctl={expandedMapCtl}
                expanded
                onToggleExpand={() => setMapExpanded(false)}
                className="absolute top-3 right-3 z-10 flex flex-col"
              />

              {ramp && (
                <div className="absolute bottom-3 left-3 z-10 w-52 rounded-xl bg-white/95 px-3 py-2 text-xs shadow-float backdrop-blur">
                  <span className="block h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${ramp.palette.join(",")})` }} />
                  <span className="mt-1 flex justify-between text-muted">
                    <span>{ramp.lowLabel}</span>
                    <span>{ramp.highLabel}</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function MapControls({
  ctl,
  expanded = false,
  onToggleExpand,
  className,
}: {
  ctl: React.RefObject<LakeMapHandle | null>;
  expanded?: boolean;
  onToggleExpand?: () => void;
  className?: string;
}) {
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
      {onToggleExpand && (
        <button
          type="button"
          aria-label={expanded ? "ย่อแผนที่" : "ขยายแผนที่"}
          title={expanded ? "ย่อแผนที่" : "ขยายแผนที่"}
          onClick={onToggleExpand}
          className={cn(btn, "border-t border-slate-200/70")}
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            {expanded ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4m0 0H4m0 0l5 5M15 9h5m0 0V4m0 0l-5 5M9 15v5m0 0H4m0 0l5-5m6 5h5m0 0v5m0 0l-5-5" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            )}
          </svg>
        </button>
      )}
    </div>
  );
}