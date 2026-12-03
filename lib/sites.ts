/**
 * พื้นที่ศึกษา — ต้องตรงกับ SITES ใน backend/app/config.py
 * slug ใช้ทั้งเป็นหน้าเว็บ (/botanic) และ endpoint (/api/botanic/...)
 */
export type SiteSlug = "botanic" | "medical";

export interface SiteInfo {
  slug: SiteSlug;
  /** ชื่อหลักบนแถบบน */
  name: string;
  /** บรรทัดรองใต้ชื่อ */
  subtitle: string;
  buoyId: string;
  /** [lon, lat] ใช้ตอนยังโหลดข้อมูลไม่เสร็จ */
  center: [number, number];
}

export const SITES: Record<SiteSlug, SiteInfo> = {
  botanic: {
    slug: "botanic",
    name: "Walailak Botanic Park",
    subtitle: "สระน้ำ ต.หัวตะพาน อ.ท่าศาลา จ.นครศรีธรรมราช",
    buoyId: "WBP-01",
    center: [99.88226, 8.638917],
  },
  medical: {
    slug: "medical",
    name: "ศูนย์การแพทย์ มวล.",
    subtitle: "สระน้ำ ศูนย์การแพทย์มหาวิทยาลัยวลัยลักษณ์ อ.ท่าศาลา จ.นครศรีธรรมราช",
    buoyId: "WUMC-01",
    center: [99.915904, 8.63225],
  },
};

export const SITE_LIST: SiteInfo[] = Object.values(SITES);
export const DEFAULT_SITE: SiteSlug = "botanic";
