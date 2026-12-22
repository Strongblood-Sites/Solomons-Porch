import type { Metadata } from "next";
import Studies from "../Studies";
import "../studies.css";

export const metadata: Metadata = { title: "Bible Study | Solomon’s Porch" };
export default async function BibleStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Studies slug={slug} />;
}
