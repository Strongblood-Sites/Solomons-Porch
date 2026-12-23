import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Studies from "../Studies";
import { getPublicArticle } from "../server-data";
import "../studies.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const {slug}=await params;
  const {study}=await getPublicArticle(slug);
  if (!study) return {title:"Bible Study | Solomon’s Porch",robots:{index:false,follow:true}};
  const canonical="https://solomonsporchchurch.com/bible-studies/"+study.slug;
  return {
    manifest:"/study-notifications.webmanifest",
    title:study.title+" | Solomon’s Porch",
    description:study.description,
    alternates:{canonical},
    openGraph:{title:study.title,description:study.description,url:canonical,type:"article",...(study.date?{publishedTime:study.date}:{}),...(study.author?{authors:[study.author]}:{})},
  };
}
export default async function BibleStudyPage({ params }: Props) {
  const {slug}=await params;
  const result=await getPublicArticle(slug);
  if (result.available&&!result.study) notFound();
  return <Studies slug={slug} initialStudy={result.study} />;
}
