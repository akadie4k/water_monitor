export type IndexKey = "NDWI" | "NDTI" | "NDCI" | "B8A_B3";

/** แหล่งภาพ: Sentinel-2 (ค่าเริ่มต้น) หรือ Landsat 8/9 */
export type Source = "s2" | "landsat";

export interface Scene {
  /** ไม่มี = Sentinel-2 */
  source?: Source;
  image_id: string;
  datetime: string;
  time_ms: number;
  cloud_pct: number;
  tile: string;
  clear_frac: number;
  water_px: number;
  buoy: Partial<Record<IndexKey | string, number | null>>;
  buoy_has_data: boolean;
  /** ค่าประมาณจากสูตรงานวิจัย (backend/app/estimates.py) — ยังไม่สอบเทียบกับพื้นที่ */
  est?: { turbidity_fnu: number | null; chla_ugl: number | null };
  overlays?: Partial<Record<OverlayKind, string>>;
  /** Landsat: เหตุผลที่อุณหภูมิใช้ไม่ได้ (เมฆ/ค่าผิดปกติ) */
  qc_note?: string | null;
  /** ค่าประมาณเซนเซอร์ 5 ตัวที่จุดทุ่น (backend/app/sensors.py) */
  sensors?: Partial<Record<SensorKey, SensorEstimate>>;
}

export type SensorKey = "temp" | "ph" | "do" | "turbidity" | "tds";

export interface LinearFit {
  a: number;
  b: number;
  n: number;
  rmse: number | null;
  mae: number | null;
  r2: number | null;
}

/** โมเดล DO/pH/TDS: ผลเทียบ RF / Extra Trees / GBR จาก scripts/calibrate.py */
export type ModelAlgo = "rf" | "et" | "gbr";

export interface ModelFit extends LinearFit {
  /** โมเดลที่ถูกเลือก (RMSE ต่ำสุด) */
  algo: ModelAlgo | null;
  /** วิธีแบ่ง CV เช่น "GroupKFold ตามเดือน" */
  cv: string | null;
  /** ส่วนเบี่ยงเบนมาตรฐานของ R² จากการรันซ้ำ */
  r2_std: number | null;
  /** RMSE ของการทายค่าเฉลี่ย (โมเดลต้องต่ำกว่านี้) */
  baseline_rmse: number | null;
  /** ทดสอบอิสระกับ 20% ล่าสุด (มีเมื่อ ≥ 30 คู่) */
  holdout: { n: number; from?: string; r2: number | null; rmse: number | null; mae?: number | null } | null;
}

export interface SensorEstimate {
  value: number | null;
  unit: string;
  /** calibrated = ปรับเทียบกับทุ่นแล้ว · estimated = สูตรงานวิจัย · model = Random Forest · pending = ยังคำนวณไม่ได้ */
  status: "calibrated" | "estimated" | "model" | "pending";
  method: "dogliotti" | "landsat_st" | "rf" | "rf_landsat";
  /** pending: ต้องการอะไรเพิ่ม */
  needs?: "landsat" | "buoy" | "cloud" | "quality";
  note?: string;
  /** ความขุ่นจากสูตรก่อนปรับเทียบ */
  raw?: number | null;
  fit?: Partial<ModelFit> | null;
  /** DO อิ่มตัว (mg/L) เมื่อรู้อุณหภูมิ */
  do_sat?: number | null;
  /** ภาพ Landsat ที่ใช้คำนวณอุณหภูมิ */
  landsat?: LandsatMatch | null;
  /** ภาพ Sentinel-2 ที่ใช้คำนวณความขุ่น (เมื่อดูภาพ Landsat) */
  s2?: { date: string; days_apart: number; image_id: string } | null;
}

export interface LandsatMatch {
  temp_c: number;
  /** วันเวลาที่ Landsat ผ่าน (เวลาไทย) */
  date: string;
  days_apart: number;
  spacecraft?: string;
  /** ความไม่แน่นอนของอุณหภูมิจาก ST_QA (K) */
  unc_k?: number | null;
}

export interface CalibrationSummary {
  site: string;
  pairs: number;
  updated_at: string | null;
  window_hours: number;
  linear: Partial<Record<"turbidity" | "temp", LinearFit>>;
  models: Partial<Record<"do" | "ph" | "tds", Partial<ModelFit> & { features?: string[] }>>;
  /** คู่ที่ใช้เทรน DO/pH/TDS (ช่วงจับคู่แคบกว่า pairs) */
  pairs_model?: number;
  window_model_hours?: number;
  min_pairs: number;
  /** เกณฑ์ก่อนแสดงค่าจาก RF */
  gate?: { min_pairs: number; min_r2: number };
}

export type OverlayKind = "ndti" | "ndci" | "turb" | "chla" | "truecolor" | "lst";

export type BBox = [number, number, number, number];

export interface SceneStore {
  /** slug ของพื้นที่ (botanic / medical) */
  site?: string;
  updated_at?: string;
  aoi_bbox: BBox;
  aoi_name: string;
  buoy: { lon: number; lat: number };
  scenes: Scene[];
  calibration?: CalibrationSummary;
  landsat_summary?: { total: number; with_data: number; first: string | null; max_days: number };
}

export interface Aoi {
  name: string;
  bbox: BBox;
  /** true = ยังไม่ได้รัน find_water_body ใช้กรอบสี่เหลี่ยมรอบจุดทุ่นไปก่อน */
  provisional?: boolean;
  geometry: { type: string; coordinates: unknown };
}
