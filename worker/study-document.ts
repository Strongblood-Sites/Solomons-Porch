// A small, closed document format. No administrator-supplied HTML is ever
// persisted or rendered directly. Both the editor and public pages receive
// HTML generated here from validated nodes and narrowly allowed attributes.
export interface StudyNode {
  tag?: string;
  text?: string;
  attrs?: Record<string, string>;
  children?: StudyNode[];
}
export interface StudyDocument {
  title: string;
  author: string;
  category: string;
  summary: string;
  body: StudyNode[];
}
const tags = new Set("p div h1 h2 h3 h4 h5 h6 strong b em i u s strike del sub sup span mark blockquote cite ul ol li hr br a img table thead tbody tfoot tr th td pre code figure figcaption".split(" "));
const voidTags = new Set(["br", "hr", "img"]);
const blockTags = new Set("p div h1 h2 h3 h4 h5 h6 blockquote li th td pre figure figcaption cite".split(" "));
const classes = new Set(["scripture-quote", "sermon-quote", "study-footnote", "study-highlight"]);
export const studyFonts = { serif: "Georgia,serif", sans: "Arial,sans-serif", mono: "monospace" } as const;
export const studySizes = ["12","14","16","18","20","22","24","28","32","36","42","48"] as const;
export const studyColors = ["muted","red","blue","green","gold"] as const;
export const studySpacing = ["1.2","1.5","1.75","2"] as const;
const fits = (value: string, set: readonly string[]) => set.includes(value);
export const escapeStudy = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function safeStudyUrl(value: string, image = false): boolean {
  if (value.length > 2048 || /[\x00-\x20\x7f\\]/.test(value)) return false;
  if (!image && /^#(?:fn|heading)-[a-z0-9-]+$/.test(value)) return true;
  if (!image && /^\/(?!\/)/.test(value)) return true;
  try {
    const url = new URL(value);
    return !url.username && !url.password && (image ? url.protocol === "https:" : ["https:", "http:", "mailto:"].includes(url.protocol));
  } catch { return false; }
}
function safeAttrs(tag: string, raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const attrs = raw as Record<string, unknown>;
  const clean: Record<string, string> = {};
  const get = (name: string) => typeof attrs[name] === "string" ? attrs[name] as string : "";
  if (tag === "a" && safeStudyUrl(get("href"))) clean.href = get("href");
  if (tag === "img" && safeStudyUrl(get("src"), true)) clean.src = get("src");
  if (tag === "img") clean.alt = get("alt").slice(0, 500);
  if (tag === "img" && /^(?:25|50|75|100)$/.test(get("width"))) clean.width = get("width");
  if (tag === "ol" && /^\d{1,4}$/.test(get("start")) && Number(get("start")) >= 1) clean.start = get("start");
  if (tag === "span") {
    if (fits(get("font"), Object.keys(studyFonts))) clean.font = get("font");
    if (fits(get("size"), studySizes)) clean.size = get("size");
    if (fits(get("tone"), studyColors)) clean.tone = get("tone");
  }
  if ((tag === "td" || tag === "th") && /^(?:[1-9]|[1-4][0-9]|50)$/.test(get("colspan"))) clean.colspan = get("colspan");
  if ((tag === "td" || tag === "th") && /^(?:[1-9]|[1-4][0-9]|50)$/.test(get("rowspan"))) clean.rowspan = get("rowspan");
  if (tag === "td" || tag === "th") {
    const widths = get("colwidth").split(",");
    if (widths.length === Number(clean.colspan || 1) && widths.every(w => /^\d{1,4}$/.test(w) && Number(w) <= 1200)) clean.colwidth = widths.join(",");
  }
  if (blockTags.has(tag)) {
    if (["left", "center", "right", "justify"].includes(get("align"))) clean.align = get("align");
    if (/^[1-5]$/.test(get("indent"))) clean.indent = get("indent");
    if (["ltr","rtl","auto"].includes(get("dir"))) clean.dir = get("dir");
    if (fits(get("spacing"), studySpacing)) clean.spacing = get("spacing");
  }
  if (classes.has(get("class"))) clean.class = get("class");
  if (/^fn-[a-z0-9-]{1,50}$/.test(get("id"))) clean.id = get("id");
  return clean;
}
export function validateStudyDocument(input: unknown): StudyDocument {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Invalid study.");
  const row = input as Record<string, unknown>;
  const field = (name: string, max: number) => {
    if (typeof row[name] !== "string" || row[name].length > max) throw Error("Invalid " + name + ".");
    return row[name].trim();
  };
  let count = 0, chars = 0;
  function nodes(raw: unknown, depth = 0): StudyNode[] {
    if (!Array.isArray(raw) || depth > 30) throw Error("Invalid or excessively nested formatting.");
    return raw.map((value: unknown): StudyNode => {
      if (++count > 15000 || !value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid or oversized document.");
      const node = value as Record<string, unknown>;
      if (typeof node.text === "string") {
        chars += node.text.length;
        if (chars > 250000) throw Error("Study is too long.");
        return { text: node.text };
      }
      if (typeof node.tag !== "string" || !tags.has(node.tag)) throw Error("Unsupported formatting element.");
      const attrs = safeAttrs(node.tag, node.attrs);
      if (node.tag === "img" && !attrs.src) throw Error("Images require a valid HTTPS address.");
      return { tag: node.tag, attrs, children: voidTags.has(node.tag) ? [] : nodes(node.children ?? [], depth + 1) };
    });
  }
  const doc = { title: field("title", 200), author: field("author", 140), category: field("category", 100), summary: field("summary", 1000), body: nodes(row.body) };
  if (!doc.title) throw Error("A study title is required.");
  return doc;
}
export function studyText(nodes: StudyNode[]): string {
  function plain(items: StudyNode[]): string {
    return items.map(n => n.text !== undefined ? n.text : (n.tag === "img" ? n.attrs?.alt ?? "" : plain(n.children ?? [])) + (n.tag && (blockTags.has(n.tag) || n.tag === "br") ? " " : "")).join("");
  }
  return plain(nodes).replace(/\s+/g, " ").trim();
}
export function renderStudyDocument(doc: StudyDocument) {
  const headings: { id: string; label: string; level: number }[] = [];
  let headingCount = 0;
  function render(nodes: StudyNode[]): string {
    return nodes.map(node => {
      if (node.text !== undefined) return escapeStudy(node.text);
      const tag = node.tag!;
      const a = node.attrs ?? {};
      const attrs: string[] = [];
      for (const key of ["href","src","alt","class","id","dir","colspan","rowspan","colwidth","start"]) {
        if (a[key] && !(/^h[1-6]$/.test(tag) && key === "id")) attrs.push(key + '="' + escapeStudy(a[key]) + '"');
      }
      if (a.font) attrs.push('data-study-font="' + a.font + '"');
      if (a.size) attrs.push('data-study-size="' + a.size + '"');
      if (a.tone) attrs.push('data-study-tone="' + a.tone + '"');
      if (a.spacing) attrs.push('data-study-spacing="' + a.spacing + '"');
      const width = a.colwidth?.split(",").reduce((sum, value) => sum + Number(value), 0);
      const style = [
        a.align ? "text-align:" + a.align : "",
        a.indent ? "margin-inline-start:" + Number(a.indent)*1.5 + "em" : "",
        tag === "img" && a.width ? "width:" + a.width + "%" : "",
        a.font ? "font-family:" + studyFonts[a.font as keyof typeof studyFonts] : "",
        a.size ? "font-size:" + a.size + "px" : "",
        a.spacing ? "line-height:" + a.spacing : "",
        width ? "min-width:" + width + "px" : ""
      ].filter(Boolean).join(";");
      if (style) attrs.push('style="' + style + '"');
      if (tag === "img") attrs.push('loading="lazy"', 'referrerpolicy="no-referrer"');
      if (tag === "a") attrs.push('rel="noopener noreferrer"');
      if (/^h[1-6]$/.test(tag)) {
        const id = "heading-" + ++headingCount;
        const label = studyText(node.children ?? []);
        if (label) headings.push({ id, label, level: Number(tag[1]) });
        attrs.push('id="' + id + '"');
      }
      const start = "<" + tag + (attrs.length ? " " + attrs.join(" ") : "") + ">";
      return voidTags.has(tag) ? start : start + render(node.children ?? []) + "</" + tag + ">";
    }).join("");
  }
  return { html: render(doc.body), headings };
}
