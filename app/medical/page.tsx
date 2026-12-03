import type { Metadata } from "next";
import SiteDashboard from "@/components/dashboard/SiteDashboard";

export const metadata: Metadata = {
  title: "Smart Water Buoy · ศูนย์การแพทย์ มวล.",
  description: "ติดตามความขุ่นและคลอโรฟิลล์ของสระในศูนย์การแพทย์มหาวิทยาลัยวลัยลักษณ์ ด้วยภาพดาวเทียม Sentinel-2",
};

export default function Page() {
  return <SiteDashboard site="medical" />;
}
