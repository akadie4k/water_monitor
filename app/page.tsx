import { redirect } from "next/navigation";
import { DEFAULT_SITE } from "@/lib/sites";

/** หน้าแรก: ไปที่พื้นที่หลัก */
export default function Home() {
  redirect(`/${DEFAULT_SITE}`);
}
