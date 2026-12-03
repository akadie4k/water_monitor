import type { Metadata } from "next";
import SiteDashboard from "@/components/dashboard/SiteDashboard";

export const metadata: Metadata = {
  title: "Smart Water Buoy · Walailak Botanic Park",
  description: "ติดตามความขุ่นและคลอโรฟิลล์ของสระในสวนพฤกษศาสตร์วลัยลักษณ์ ด้วยภาพดาวเทียม Sentinel-2",
};

export default function Page() {
  return <SiteDashboard site="botanic" />;
}
