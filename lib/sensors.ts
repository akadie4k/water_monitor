/**
 * สูตรแปลงค่าดาวเทียมเป็นค่าเซนเซอร์ — สำเนาเพื่อ "อธิบาย" บนหน้าเว็บ
 * ค่าที่แสดงจริงมาจาก backend/app/estimates.py + sensors.py (ต้องตรงกัน)
 */
import type { SensorKey } from "./types";

export const DOGLIOTTI = {
  red: { A: 228.1, C: 0.1641 },
  nir: { A: 3078.9, C: 0.2112 },
  low: 0.05,
  high: 0.07,
} as const;

export interface TurbidityBreakdown {
  rhoRed: number;
  rhoNir: number | null;
  tRed: number | null;
  tNir: number | null;
  w: number;
  branch: "red" | "blend" | "nir";
  result: number | null;
}

const single = (rho: number | null, A: number, C: number) =>
  rho == null || rho >= C ? null : Math.max(0, (A * rho) / (1 - rho / C));

export function turbidityBreakdown(b4: number | null | undefined, b8a: number | null | undefined): TurbidityBreakdown | null {
  if (b4 == null) return null;
  const rhoNir = b8a ?? null;
  const tRed = single(b4, DOGLIOTTI.red.A, DOGLIOTTI.red.C);
  const tNir = single(rhoNir, DOGLIOTTI.nir.A, DOGLIOTTI.nir.C);
  const w = Math.min(1, Math.max(0, (b4 - DOGLIOTTI.low) / (DOGLIOTTI.high - DOGLIOTTI.low)));
  let branch: TurbidityBreakdown["branch"] = "blend";
  let result: number | null;
  if (b4 <= DOGLIOTTI.low || tNir == null) {
    branch = "red";
    result = tRed;
  } else if (b4 >= DOGLIOTTI.high || tRed == null) {
    branch = "nir";
    result = tNir;
  } else {
    result = (1 - w) * tRed + w * tNir;
  }
  return { rhoRed: b4, rhoNir, tRed, tNir, w, branch, result };
}

/** DO อิ่มตัว (mg/L) น้ำจืด 1 atm — Benson & Krause (1984) */
export function doSat(tempC: number): number {
  const t = tempC + 273.15;
  return Math.exp(-139.34411 + 1.575701e5 / t - 6.642308e7 / t ** 2 + 1.2438e10 / t ** 3 - 8.621949e11 / t ** 4);
}

export interface SensorMeta {
  key: SensorKey;
  label: string;
  icon: "temp" | "ph" | "oxygen" | "turbidity" | "tds";
  digits: number;
  /** ชื่อวิธีสั้นๆ บนการ์ด */
  method: string;
}

/** ลำดับเดียวกับแผงค่าจากทุ่น */
export const SENSOR_META: readonly SensorMeta[] = [
  { key: "temp", label: "อุณหภูมิน้ำ", icon: "temp", digits: 1, method: "Landsat 8/9 แบนด์ความร้อน" },
  { key: "ph", label: "ค่า pH", icon: "ph", digits: 2, method: "Machine learning" },
  { key: "do", label: "ออกซิเจน (DO)", icon: "oxygen", digits: 2, method: "Machine learning + DO อิ่มตัว" },
  { key: "turbidity", label: "ความขุ่น", icon: "turbidity", digits: 1, method: "Dogliotti et al. 2015" },
  { key: "tds", label: "ค่า TDS", icon: "tds", digits: 0, method: "Machine learning" },
];

/** ชื่อโมเดลที่ calibrate.py อาจเลือก */
export const ALGO_NAMES: Record<string, string> = {
  rf: "Random Forest",
  et: "Extra Trees",
  gbr: "Gradient Boosting",
};

/** feature ของโมเดล Sentinel-2 (ตรงกับ backend/app/sensors.py RF_FEATURES) — ใช้เมื่อ calibration ไม่ได้ส่งมา */
export const RF_FEATURES = ["B2", "B3", "B4", "B5", "B6", "B7", "B8", "B8A", "B11", "B12", "NDCI", "NDTI", "T", "DOY"];

const ML_REFS = [
  "Shi et al. (2024). Ecological Informatics 82:102782",
  "Breiman (2001). Random Forests. Machine Learning 45:5–32",
  "Geurts, Ernst & Wehenkel (2006). Extremely randomized trees. Machine Learning 63:3–42",
];

export const REFS: Record<SensorKey, string[]> = {
  temp: ["USGS. Landsat Collection 2 Level-2 Science Products"],
  ph: [...ML_REFS, "Gholizadeh, Melesse & Reddi (2016). Sensors 16(8):1298"],
  do: [
    "Benson & Krause (1984). Limnology and Oceanography 29(3):620–632",
    "APHA (2017). Standard Methods, 23rd ed., Method 4500-O",
    "Beal, Özdoğan & Block (2024)",
    ...ML_REFS,
  ],
  turbidity: [
    "Dogliotti, Ruddick, Nechad, Doxaran & Knaeps (2015). RSE 156:157–168",
    "Nechad, Ruddick & Park (2010). RSE 114:854–866",
  ],
  tds: [...ML_REFS, "Gholizadeh, Melesse & Reddi (2016). Sensors 16(8):1298"],
};
