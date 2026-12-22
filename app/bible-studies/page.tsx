import type { Metadata } from "next";
import Studies from "./Studies";
import "./studies.css";

export const metadata: Metadata = {
  title: "Bible Studies | Solomon’s Porch",
  description: "Read Bible studies from Solomon’s Porch.",
};
export default function BibleStudiesPage() {
  return <Studies />;
}
