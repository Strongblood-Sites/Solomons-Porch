import type { Metadata } from "next";
import Studies from "./Studies";
import { getPublicArchive } from "./server-data";
import "./studies.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  manifest: "/study-notifications.webmanifest",
  title: "Bible Studies | Solomon’s Porch",
  description: "Read Bible studies from Solomon’s Porch.",
  alternates:{canonical:"https://solomonsporchchurch.com/bible-studies"},
};
export default async function BibleStudiesPage() {
  const studies=await getPublicArchive();
  return <Studies initialStudies={studies} />;
}
