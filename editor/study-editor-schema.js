import { Editor, Extension, Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { safeStudyUrl, studyFonts, studySizes, studyColors, studySpacing, validateStudyDocument, renderStudyDocument } from "../worker/study-document.ts";

const safeClass = new Set(["scripture-quote", "sermon-quote", "study-footnote", "study-highlight"]);
const safeId = id => /^fn-[a-z0-9-]{1,50}$/.test(id || "") ? id : null;
const choice = (value, values) => values.includes(value) ? value : null;
const fontFromCSS = value => {
  const family = String(value || "").toLowerCase();
  if (/arial|sans-serif|calibri|helvetica/.test(family)) return "sans";
  if (/mono|courier|consolas/.test(family)) return "mono";
  if (/georgia|times|serif/.test(family)) return "serif";
  return null;
};
const sizeFromCSS = value => {
  const m = String(value || "").match(/^(\d+(?:\.\d+)?)(px|pt)$/);
  if (!m) return null;
  const size = Number(m[1]) * (m[2] === "pt" ? 4/3 : 1);
  return studySizes.reduce((closest, current) => Math.abs(Number(current)-size)<Math.abs(Number(closest)-size)?current:closest, studySizes[0]);
};
const indentFromHTML = el => {
  const value = el.style.marginInlineStart || el.style.marginLeft || el.style.paddingLeft;
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? Math.min(5, Math.max(1, Math.round(n/(value.endsWith("em")?1.5:40)))) : 0;
};
const StudyFormatting = Extension.create({
  name: "studyFormatting",
  addGlobalAttributes() {
    return [
      { types: ["paragraph", "heading", "blockquote", "codeBlock", "listItem", "tableCell", "tableHeader", "studyCitation", "studyCaption", "studyFigure"],
        attributes: {
          indent: { default: 0, parseHTML: indentFromHTML, renderHTML: a => a.indent ? { style: "margin-inline-start:"+Math.min(5,Number(a.indent))*1.5+"em" } : {} },
          spacing: { default: null, parseHTML: el => choice(el.dataset.studySpacing || el.style.lineHeight, studySpacing), renderHTML: a => choice(a.spacing,studySpacing)?{"data-study-spacing":a.spacing,style:"line-height:"+a.spacing}:{} },
          studyClass: { default: null, parseHTML: el=>[...el.classList].find(c=>safeClass.has(c))||null, renderHTML: a => safeClass.has(a.studyClass)?{class:a.studyClass}:{} },
          studyId: { default: null, parseHTML: el=>safeId(el.id), renderHTML: a => safeId(a.studyId)?{id:a.studyId}:{} }
        }
      },
      { types: ["textStyle"], attributes: {
        studyFont: { default: null, parseHTML: el=>choice(el.dataset.studyFont,Object.keys(studyFonts))||fontFromCSS(el.style.fontFamily), renderHTML: a=>a.studyFont&&Object.hasOwn(studyFonts,a.studyFont)?{"data-study-font":a.studyFont,style:"font-family:"+studyFonts[a.studyFont]}:{} },
        studySize: { default: null, parseHTML: el=>choice(el.dataset.studySize,studySizes)||sizeFromCSS(el.style.fontSize), renderHTML: a=>choice(a.studySize,studySizes)?{"data-study-size":a.studySize,style:"font-size:"+a.studySize+"px"}:{} },
        studyTone: { default: null, parseHTML: el=>choice(el.dataset.studyTone,studyColors), renderHTML: a=>choice(a.studyTone,studyColors)?{"data-study-tone":a.studyTone}:{} },
      } }
    ];
  },
});
const StudyImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), width: {
      default: null,
      parseHTML: el => choice(el.style.width.replace("%","") || el.dataset.studyWidth, ["25","50","75","100"]),
      renderHTML: a => choice(a.width,["25","50","75","100"])?{style:"width:"+a.width+"%"}:{},
    }};
  },
  parseHTML() { return [{tag:"img[src]",getAttrs:el=>safeStudyUrl(el.getAttribute("src")||"",true)?{}:false}]; }
}).configure({allowBase64:false});
const StudyCitation = Node.create({
  name:"studyCitation", group:"block", content:"inline*", defining:true,
  parseHTML:()=>[{tag:"cite"}], renderHTML:({HTMLAttributes})=>["cite",HTMLAttributes,0],
  renderMarkdown:(node,h)=>"\n*"+h.renderChildren(node)+"*\n",
});
const StudyCaption = Node.create({
  name:"studyCaption", content:"inline*", defining:true,
  parseHTML:()=>[{tag:"figcaption"}],renderHTML:({HTMLAttributes})=>["figcaption",HTMLAttributes,0],
  renderMarkdown:(node,h)=>"\n*"+h.renderChildren(node)+"*\n",
});
const StudyFigure = Node.create({
  name:"studyFigure",group:"block",content:"image studyCaption?",defining:true,
  parseHTML:()=>[{tag:"figure"}],renderHTML:({HTMLAttributes})=>["figure",HTMLAttributes,0],
  renderMarkdown:(node,h)=>h.renderChildren(node),
});
const StudyHighlight = Highlight.extend({
  parseHTML(){return [{tag:"mark"},{tag:"span.study-highlight"}];},
  renderHTML({HTMLAttributes}){return ["mark",mergeAttributes(HTMLAttributes,{class:"study-highlight"}),0];}
});
const voidTags=new Set(["br","hr","img"]);
const allowed=new Set("p div h1 h2 h3 h4 h5 h6 strong b em i u s strike del sub sup span mark blockquote cite ul ol li hr br a img table thead tbody tfoot tr th td pre code figure figcaption".split(" "));
const discard=new Set(["script","style","iframe","object","embed","svg","math","template","noscript","form","input","button"]);
export function treeFromElement(parent) {
  return [...parent.childNodes].flatMap(n=>{
    if(n.nodeType===3)return [{text:n.textContent||""}];
    if(n.nodeType!==1)return [];
    let tag=n.tagName.toLowerCase(),attrs={};
    if(discard.has(tag))return [];
    if(tag==="font")tag="span";
    // Ignore the table layout wrappers; the cell widths themselves are retained.
    if(tag==="div"&&n.classList.contains("tableWrapper"))return treeFromElement(n);
    if(!allowed.has(tag))return treeFromElement(n);
    if(tag==="a"&&safeStudyUrl(n.getAttribute("href")||""))attrs.href=n.getAttribute("href");
    if(tag==="img"){
      const src=n.getAttribute("src")||""; if(!safeStudyUrl(src,true))return [];
      attrs.src=src;attrs.alt=n.getAttribute("alt")||"";
      const width=choice(n.style.width.replace("%",""),["25","50","75","100"]);if(width)attrs.width=width;
    }
    if(tag==="ol"&&/^\d+$/.test(n.getAttribute("start")||""))attrs.start=n.getAttribute("start");
    if(["td","th"].includes(tag))for(const name of ["rowspan","colspan","colwidth"])if(n.hasAttribute(name))attrs[name]=n.getAttribute(name);
    const align=choice(n.style.textAlign||n.getAttribute("align"),["left","center","right","justify"]);if(align)attrs.align=align;
    const indent=indentFromHTML(n);if(indent)attrs.indent=String(indent);
    if(choice(n.dir,["ltr","rtl","auto"]))attrs.dir=n.dir;
    const spacing=choice(n.dataset.studySpacing||n.style.lineHeight,studySpacing);if(spacing)attrs.spacing=spacing;
    const cls=[...n.classList].find(c=>safeClass.has(c));if(cls)attrs.class=cls;
    if(safeId(n.id))attrs.id=n.id;
    if(tag==="span"){
      const font=choice(n.dataset.studyFont,Object.keys(studyFonts))||fontFromCSS(n.style.fontFamily);if(font)attrs.font=font;
      const size=choice(n.dataset.studySize,studySizes)||sizeFromCSS(n.style.fontSize);if(size)attrs.size=size;
      const tone=choice(n.dataset.studyTone,studyColors);if(tone)attrs.tone=tone;
      if(n.style.backgroundColor)attrs.class="study-highlight";
    }
    let children=voidTags.has(tag)?[]:treeFromElement(n);
    if(tag==="span"&&n.style.fontWeight==="bold")children=[{tag:"strong",children}];
    if(tag==="span"&&n.style.fontStyle==="italic")children=[{tag:"em",children}];
    if(tag==="span"&&!Object.keys(attrs).length)return children;
    return [{tag,attrs,children}];
  });
}
export const bodyFromHtml = html => treeFromElement(new DOMParser().parseFromString(html,"text/html").body);
export const safeHTML = body => renderStudyDocument(validateStudyDocument({title:"Draft",author:"",category:"",summary:"",body})).html;
export function createStudyEditor(element, { onUpdate=()=>{}, onSelectionUpdate=()=>{}, onTransaction=()=>{}, onCreate=()=>{}, content="<p></p>" }={}) {
  return new Editor({
    element, content, textDirection:"auto",
    extensions:[
      StarterKit.configure({heading:{levels:[1,2,3,4,5,6]},link:{openOnClick:false,autolink:true,linkOnPaste:true,isAllowedUri:(url)=>safeStudyUrl(url)},dropcursor:{color:"#a47d38"},trailingNode:false}),
      TextAlign.configure({types:["heading","paragraph","blockquote","studyCitation","studyCaption"]}),
      TextStyle, StudyFormatting, StudyHighlight, Subscript, Superscript, StudyImage,
      StudyCitation, StudyCaption, StudyFigure,
      TableKit.configure({table:{resizable:true,cellMinWidth:48,allowTableNodeSelection:true}}),
      Placeholder.configure({placeholder:"Begin writing your study…",showOnlyCurrent:false}),
      Markdown.configure({markedOptions:{gfm:true,breaks:false}}),
    ],
    editorProps:{
      attributes:{class:"study-body",role:"textbox","aria-label":"Bible study content","aria-multiline":"true",spellcheck:"true"},
      transformPastedHTML(html){try{return safeHTML(bodyFromHtml(html));}catch{return ""}},
      handleDrop(_view,event){if(event.dataTransfer?.files?.length){event.preventDefault();return true}return false;},
    },
    onUpdate,onSelectionUpdate,onTransaction,onCreate,
  });
}
