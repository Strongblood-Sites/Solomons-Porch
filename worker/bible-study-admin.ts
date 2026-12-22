// Protected, standalone editor: no third-party scripts or editor service.
export const studyAdminHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Bible Studies | Solomon’s Porch administration</title>
<style>
:root{color-scheme:light;--paper:#fff;--ink:#282620;--muted:#6b645a;--gold:#a47d38;--line:#d9d2c5;--back:#f5f2ec}*{box-sizing:border-box}body{margin:0;background:var(--back);color:var(--ink);font:15px/1.5 system-ui,sans-serif}header{background:#222320;color:#fff;padding:17px clamp(15px,4vw,50px);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}header h1{font:normal 25px Georgia,serif;margin:0}header a{color:#fff;text-decoration:none;border-bottom:1px solid #a47d38;margin-right:15px}main{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:24px;max-width:1500px;margin:auto;padding:24px clamp(12px,3vw,40px)}aside,article{min-width:0}aside{background:white;border:1px solid var(--line);border-radius:8px;padding:16px;align-self:start}h2,h3,p{margin-top:0}h2{font-size:19px}button,select,input,textarea{font:inherit;color:inherit}button,select{border:1px solid var(--line);border-radius:5px;background:#fff;padding:8px 12px;cursor:pointer}button:hover:not(:disabled){background:#f1e9da}button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible,[contenteditable]:focus-visible{outline:2px solid #8a652c;outline-offset:2px}button:disabled{opacity:.5;cursor:not-allowed}.primary{background:#292923;color:white;border-color:#292923}.primary:hover:not(:disabled){background:#474337}.danger{color:#9c2727}label{display:block;font-size:13px;font-weight:600;margin-bottom:4px}input:not([type=file]),textarea{width:100%;padding:10px;border:1px solid var(--line);border-radius:5px;background:white}textarea{resize:vertical;min-height:65px}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.top{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.search{margin:12px 0}.list{display:grid;gap:5px;max-height:65vh;overflow:auto}.list button{text-align:left;width:100%;white-space:normal}.list button[aria-current=true]{border-color:var(--gold);background:#faf2e4}.list small{display:block;color:var(--muted)}.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:white;padding:18px;border:1px solid var(--line);border-radius:8px;margin-bottom:14px}.wide{grid-column:1/-1}#title{font:normal 27px Georgia,serif}#slug{font-family:monospace}.help{font-size:12px;color:var(--muted);margin:5px 0 0}.workspace{background:white;border:1px solid var(--line);border-radius:8px;overflow:visible}.toolbar{display:flex;flex-wrap:wrap;gap:5px;position:sticky;top:0;background:#faf8f4;border-bottom:1px solid var(--line);padding:10px;z-index:5;border-radius:8px 8px 0 0}.toolbar button,.toolbar select{font-size:13px;padding:6px 9px;min-height:34px}.toolbar .group{display:flex;flex-wrap:wrap;gap:3px;padding-right:6px;border-right:1px solid var(--line)}.toolbar button[aria-pressed=true]{background:#e9d5af;border-color:#aa8546}.study-body{min-height:360px;max-width:850px;margin:auto;padding:clamp(18px,4vw,52px);overflow-wrap:anywhere;font:18px/1.75 Georgia,serif}.study-body:empty:before{content:attr(data-placeholder);color:#8f887b;pointer-events:none}.study-body p,.study-body div{margin:0 0 .85em}.study-body h1,.study-body h2,.study-body h3,.study-body h4,.study-body h5,.study-body h6{line-height:1.25;margin:1.05em 0 .45em}.study-body h1{font-size:2em}.study-body h2{font-size:1.65em}.study-body h3{font-size:1.4em}.study-body h4{font-size:1.2em}.study-body h5,.study-body h6{font-size:1em}.study-body ul,.study-body ol{padding-inline-start:1.5em}.study-body blockquote{border-inline-start:3px solid #b18e4a;margin:1.4em 0;padding:.8em 1em;background:#f8f4ec}.study-body blockquote.scripture-quote{font-style:italic}.study-body blockquote.sermon-quote{border-color:#777}.study-body cite,.study-body figcaption{display:block;color:#696155;font:14px/1.5 system-ui,sans-serif;margin-top:12px}.study-body a{color:#815c22;text-decoration:underline}.study-body img{max-width:100%;height:auto}.study-body table{border-collapse:collapse;max-width:100%;font-size:16px}.study-body td,.study-body th{border:1px solid #bfb6a6;padding:8px;min-width:38px}.study-body th{background:#f1ece2}.study-body code,.study-body pre{font-family:monospace;background:#f3f0e9}.study-body pre{padding:12px;white-space:pre-wrap}.study-body hr{border:0;border-top:1px solid #bfb6a6;margin:1.5em 0}.study-highlight{background:#ffedb2}.study-footnote{font-size:.85em}.footer{display:flex;justify-content:space-between;gap:12px;padding:12px 16px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}.status{min-height:24px;margin:12px 0;color:#5f594c}.status.error{color:#a12222}.publish{margin-top:14px;padding:16px;background:white;border:1px solid var(--line);border-radius:8px}.publish .row{margin-top:8px}#scheduleTime{width:auto;max-width:100%}#preview{padding:12px 0}#preview h1{font:normal 34px Georgia,serif;margin:24px 24px 5px}#previewMeta{margin:0 24px;color:var(--muted)}[hidden]{display:none!important}@media(max-width:780px){main{grid-template-columns:1fr;padding:12px;gap:14px}.list{max-height:220px}.meta{grid-template-columns:1fr}.toolbar{position:relative}.study-body{min-height:280px;padding:18px;font-size:17px}.top{align-items:flex-start}}
</style></head><body>
<header><h1>Solomon’s Porch · Bible Studies</h1><nav><a href="/admin">Administration</a><a href="/bible-studies">Public Bible Studies</a></nav></header>
<main><aside><div class="top"><h2>Studies</h2><button id="new" class="primary">+ New study</button></div><input id="search" class="search" type="search" placeholder="Search your studies" aria-label="Search your studies"><div class="list" id="list" aria-label="Studies"></div></aside>
<article><div class="top"><h2 id="mode">New Bible study</h2><div class="row"><button id="previewButton" type="button">Preview</button><button id="save" type="button">Save draft</button><button id="publish" class="primary" type="button">Publish</button></div></div>
<div id="status" role="status" aria-live="polite" class="status">Loading studies…</div>
<div class="meta" id="metadata">
<div class="wide"><label for="title">Study title</label><input id="title" maxlength="200" placeholder="Title of your Bible study"></div>
<div class="wide"><label for="slug">Web address</label><input id="slug" maxlength="120" placeholder="your-study-title" pattern="[a-z0-9]+(-[a-z0-9]+)*"><p class="help">/bible-studies/<span id="address"></span> · The address is fixed once saved.</p></div>
<div><label for="author">Author</label><input id="author" maxlength="140" placeholder="Author’s name"></div>
<div><label for="category">Category</label><input id="category" maxlength="100" list="categories" placeholder="e.g. Church History"><datalist id="categories"></datalist></div>
<div class="wide"><label for="summary">Short description (optional)</label><textarea id="summary" maxlength="1000" placeholder="A brief description for the Bible Studies page"></textarea></div>
</div>
<div class="workspace">
<div id="toolbar" class="toolbar" role="toolbar" aria-label="Text formatting">
<div class="group"><select id="block" aria-label="Paragraph style"><option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="h4">Heading 4</option><option value="h5">Heading 5</option><option value="h6">Heading 6</option><option value="pre">Preformatted</option></select></div>
<div class="group"><button data-cmd="bold" title="Bold (Ctrl+B)"><b>B</b></button><button data-cmd="italic" title="Italic (Ctrl+I)"><i>I</i></button><button data-cmd="underline" title="Underline (Ctrl+U)"><u>U</u></button><button data-cmd="strikeThrough" title="Strikethrough"><s>S</s></button><button data-cmd="superscript" title="Superscript">x²</button><button data-cmd="subscript" title="Subscript">x₂</button><button data-action="highlight" title="Highlight">Highlight</button></div>
<div class="group"><button data-cmd="justifyLeft" title="Align left">Left</button><button data-cmd="justifyCenter" title="Center">Center</button><button data-cmd="justifyRight" title="Align right">Right</button><button data-cmd="justifyFull" title="Justify">Justify</button><button data-cmd="outdent" title="Decrease indentation">Outdent</button><button data-cmd="indent" title="Increase indentation">Indent</button><button data-action="direction" title="Toggle text direction">RTL/LTR</button></div>
<div class="group"><button data-cmd="insertUnorderedList" title="Bulleted list">• List</button><button data-cmd="insertOrderedList" title="Numbered list">1. List</button><button data-action="quote">Quote</button><button data-action="scripture">Scripture</button><button data-action="sermon">Sermon quote</button><button data-action="footnote">Footnote</button></div>
<div class="group"><button data-action="link">Link</button><button data-cmd="unlink">Unlink</button><button data-action="image">Image</button><button data-action="table">Table</button><button data-action="row">+ Row</button><button data-action="column">+ Column</button><button data-action="remove-row">− Row</button><button data-action="remove-column">− Column</button><button data-cmd="insertHorizontalRule">Divider</button></div>
<div class="group"><button data-cmd="undo">Undo</button><button data-cmd="redo">Redo</button><button data-cmd="removeFormat">Clear style</button><button id="import">Import .md</button><button id="export">Export .md</button><input id="file" type="file" accept=".md,.markdown,text/markdown,text/plain" hidden></div>
</div>
<div id="editor" class="study-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Bible study content" dir="auto" data-placeholder="Begin writing your study…"></div>
<div id="preview" hidden><h1 id="previewTitle"></h1><p id="previewMeta"></p><div id="previewBody" class="study-body"></div></div>
<div class="footer"><span id="wordCount">0 words</span><span>Drafts autosave after a pause.</span></div>
</div>
<div class="publish">
<div class="row"><label for="scheduleTime">Schedule publication</label><input id="scheduleTime" type="datetime-local"><button id="schedule">Schedule</button><button id="cancelSchedule" hidden>Cancel schedule</button></div>
<p class="help">Publication time uses your device’s local time zone. Saving a draft never updates the public article.</p>
<div class="row"><a id="publicLink" hidden target="_blank" rel="noopener">View public study</a><button id="unpublish" hidden>Unpublish</button><button id="delete" class="danger" hidden>Delete study</button></div>
</div>
</article></main><script src="/admin/bible-studies.js" defer></script></body></html>`;

export const studyAdminScript = String.raw`
"use strict";
const $ = id => document.getElementById(id);
const editor = $("editor"), toolbar = $("toolbar");
const endpoint = "/admin/api/bible-studies";
const metadata = ["title","author","category","summary"];
const allowed = new Set("p div h1 h2 h3 h4 h5 h6 strong b em i u s strike del sub sup span blockquote cite ul ol li hr br a img table thead tbody tfoot tr th td pre code figure figcaption".split(" "));
const voidTags = new Set(["br","hr","img"]);
const classes = new Set(["scripture-quote","sermon-quote","study-footnote","study-highlight"]);
const esc = v => String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const slugify = v => v.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,120).replace(/-+$/,"");
const validSlug = s => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length<=120;
function safeUrl(v,img=false){
  if(!v||v.length>2048||/[\x00-\x20\x7f\\]/.test(v))return false;
  if(!img&&(/^#(?:fn|heading)-[a-z0-9-]+$/.test(v)||/^\/(?!\/)/.test(v)))return true;
  try{const u=new URL(v);return !u.username&&!u.password&&(img?u.protocol==="https:":["http:","https:","mailto:"].includes(u.protocol))}catch{return false}
}
function serialize(parent){
  return [...parent.childNodes].flatMap(n=>{
    if(n.nodeType===3)return [{text:n.textContent||""}];
    if(n.nodeType!==1)return [];
    let tag=n.tagName.toLowerCase(), attrs={};
    if(["script","style","iframe","object","embed","svg","math","template","noscript"].includes(tag))return [];
    if(tag==="font")tag="span";
    // Chromium's indentation command commonly creates a styled blockquote.
    // Treat that layout wrapper as an indent rather than a quoted source.
    if(tag==="blockquote"&&!n.className&&(n.style.marginLeft||n.style.marginInlineStart))tag="div";
    if(!allowed.has(tag))return serialize(n);
    if(tag==="a"&&safeUrl(n.getAttribute("href")||""))attrs.href=n.getAttribute("href");
    if(tag==="img"){
      const src=n.getAttribute("src")||"";if(!safeUrl(src,true))return [];
      attrs.src=src;attrs.alt=n.getAttribute("alt")||"";
      const w=n.style.width.match(/^(25|50|75|100)%$/);if(w)attrs.width=w[1];
    }
    if(["td","th"].includes(tag))for(const name of ["rowspan","colspan"])if(/^[1-9]$/.test(n.getAttribute(name)||""))attrs[name]=n.getAttribute(name);
    const align=n.style.textAlign||n.getAttribute("align");if(["left","center","right","justify"].includes(align))attrs.align=align;
    const indent=n.style.marginInlineStart||n.style.marginLeft||n.style.paddingLeft;
    if(indent){const parsed=parseFloat(indent);if(Number.isFinite(parsed)&&parsed>0)attrs.indent=String(Math.min(5,Math.max(1,Math.round(parsed/(indent.endsWith("em")?1.5:40)))))}
    if(["ltr","rtl","auto"].includes(n.dir))attrs.dir=n.dir;
    if(classes.has(n.className))attrs.class=n.className;
    if(/^fn-[a-z0-9-]{1,50}$/.test(n.id))attrs.id=n.id;
    if(n.style.backgroundColor&&tag==="span")attrs.class="study-highlight";
    let children=voidTags.has(tag)?[]:serialize(n);
    // Browsers and rich clipboard sources may use CSS instead of semantic inline tags.
    const wrap=t=>{children=[{tag:t,attrs:{},children}]};
    if(tag==="span"){if(n.style.fontWeight==="bold"||Number(n.style.fontWeight)>=600)wrap("strong");if(n.style.fontStyle==="italic")wrap("em");if(n.style.textDecoration.includes("underline"))wrap("u");if(n.style.textDecoration.includes("line-through"))wrap("s");}
    return [{tag,attrs,children}];
  });
}
function html(nodes){
  return nodes.map(n=>{
    if(n.text!==undefined)return esc(n.text);
    const a=n.attrs||{}, attrs=[];
    for(const k of ["href","src","alt","class","id","dir","colspan","rowspan"])if(a[k])attrs.push(k+'="'+esc(a[k])+'"');
    const style=[a.align?"text-align:"+a.align:"",a.indent?"margin-inline-start:"+Number(a.indent)*1.5+"em":"",a.width?"width:"+a.width+"%":""].filter(Boolean).join(";");
    if(style)attrs.push('style="'+style+'"');
    return "<"+n.tag+(attrs.length?" "+attrs.join(" "):"")+">"+(voidTags.has(n.tag)?"":html(n.children||[])+"</"+n.tag+">");
  }).join("");
}
let studies=[], state={slug:"",revision:0,published:false,scheduledAt:null}, dirty=false, busy=false, preview=false, slugManual=false, timer, savedRange=null, changeVersion=0, loaded=false;
function status(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error)}
function getDoc(){return {...Object.fromEntries(metadata.map(k=>[k,$(k).value])),body:serialize(editor)}}
function markDirty(){
  dirty=true;changeVersion++;clearTimeout(timer);
  $("wordCount").textContent=(editor.innerText.trim().match(/\S+/g)||[]).length+" words";
  $("address").textContent=$("slug").value;
  if(!busy)status("Unsaved draft changes");
  if(loaded&&$("title").value.trim()&&validSlug($("slug").value))timer=setTimeout(()=>save("save",true),1800);
  updateControls();
}
function updateControls(){
  $("previewButton").setAttribute("aria-pressed",String(preview));
  for(const id of ["save","publish","schedule","delete","unpublish","cancelSchedule","new","previewButton"])$(id).disabled=!loaded||busy;
  $("slug").disabled=busy||!!state.revision;
  $("publicLink").hidden=!state.published;$("publicLink").href="/bible-studies/"+state.slug;
  $("unpublish").hidden=!state.published&&!state.scheduledAt;$("cancelSchedule").hidden=!state.scheduledAt;$("delete").hidden=!state.revision;
  $("mode").textContent=state.revision?(state.published?"Published study":state.scheduledAt?"Scheduled study":"Draft study"):"New Bible study";
}
async function request(method="GET",body=null,slug=""){
  const res=await fetch(endpoint+(slug?"?slug="+encodeURIComponent(slug):""),{method,cache:"no-store",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});
  if(!res.headers.get("content-type")?.includes("application/json"))throw Error("Your admin session expired. Sign back in at /admin, then try again.");
  const out=await res.json();if(!res.ok)throw Error(out.error||"Unable to complete the request.");return out;
}
function drawList(){
  $("list").replaceChildren();const query=$("search").value.toLowerCase();
  for(const s of studies.filter(s=>s.title.toLowerCase().includes(query))){
    const b=document.createElement("button"), label=document.createElement("span"), sub=document.createElement("small");
    label.textContent=s.title;sub.textContent=s.scheduledAt?"Scheduled · "+new Date(s.scheduledAt).toLocaleString():s.published?"Published":"Draft";
    b.append(label,sub);b.setAttribute("aria-current",String(s.slug===state.slug));b.disabled=busy;b.onclick=()=>openStudy(s.slug);$("list").append(b);
  }
  if(!$("list").children.length)$("list").textContent=studies.length?"No matching studies.":"No studies yet.";
}
async function refresh(){const data=await request();studies=data.studies;drawList()}
function reset(study=null){
  clearTimeout(timer);dirty=false;changeVersion++;savedRange=null;slugManual=!!study;preview=false;
  state=study||{slug:"",revision:0,published:false,scheduledAt:null};
  for(const k of metadata)$(k).value=study?.[k]||"";
  $("slug").value=state.slug;editor.innerHTML=study?.html||"";$("address").textContent=state.slug;
  $("scheduleTime").value="";if(state.scheduledAt){const d=new Date(state.scheduledAt);$("scheduleTime").value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
  $("wordCount").textContent=(editor.innerText.trim().match(/\S+/g)||[]).length+" words";
  showPreview(false);updateControls();drawList();status(study?(study.scheduledAt?"Scheduled for "+new Date(study.scheduledAt).toLocaleString(): "Study loaded"):"Ready to write");
}
async function openStudy(slug){
  if(busy)return;
  if(dirty&&!confirm("Discard unsaved changes?"))return;
  busy=true;updateControls();clearTimeout(timer);
  try{const data=await request("GET",null,slug);reset(data.study)}catch(e){status(e.message,true)}
  finally{busy=false;updateControls()}
}
async function save(action="save",auto=false){
  if(busy||!loaded)return;
  if(action==="save"&&!dirty&&state.revision)return;
  const key=$("slug").value, doc=getDoc();
  if(!validSlug(key)||!doc.title.trim()){if(!auto)status("Enter a title and valid web address first.",true);return}
  let scheduledAt;
  if(action==="schedule"){const date=new Date($("scheduleTime").value);if(!Number.isFinite(+date)||date<=new Date()){status("Choose a future date and time.",true);return}scheduledAt=date.toISOString()}
  if(action==="delete"&&!confirm("Permanently delete this study, including any published copy?"))return;
  if(action==="unpublish"&&!confirm("Remove this study and any scheduled version from the public website?"))return;
  if(["delete","unpublish","cancel-schedule"].includes(action)&&dirty&&!confirm("Unsaved edits will not be included in this operation. Continue?"))return;
  busy=true;clearTimeout(timer);updateControls();drawList();const version=changeVersion;
  status(auto?"Autosaving draft…":"Saving…");
  try{
    const data=await request("POST",{action,slug:key,revision:state.revision,document:doc,scheduledAt});
    if(action==="delete"){reset();status("Study deleted.")}
    else{
      state=data.study;$("slug").value=state.slug;slugManual=true;
      if(version===changeVersion&&!["unpublish","cancel-schedule"].includes(action))dirty=false;
      status(action==="publish"?"Published.":action==="schedule"?"Scheduled for "+new Date(state.scheduledAt).toLocaleString():action==="unpublish"?"Unpublished.":action==="cancel-schedule"?"Schedule cancelled.": "Draft saved.");
    }
    try{await refresh()}catch{status("Saved, but the study list could not refresh.",true)}
  }catch(e){status(e.message,true)}
  finally{busy=false;updateControls();drawList();if(dirty&&version!==changeVersion)timer=setTimeout(()=>save("save",true),1800)}
}
function showPreview(value){
  preview=value;$("previewButton").setAttribute("aria-pressed",String(preview));$("previewButton").textContent=preview?"Resume editing":"Preview";
  $("preview").hidden=!preview;toolbar.hidden=preview;editor.hidden=preview;
  if(preview){const doc=getDoc();$("previewTitle").textContent=doc.title||"Untitled study";$("previewMeta").textContent=[doc.author,doc.category].filter(Boolean).join(" · ");$("previewBody").innerHTML=html(doc.body)}
}
document.addEventListener("selectionchange",()=>{
  const sel=window.getSelection();if(!sel?.rangeCount||!editor.contains(sel.anchorNode)||!editor.contains(sel.focusNode))return;
  savedRange=sel.getRangeAt(0).cloneRange();
  for(const b of toolbar.querySelectorAll("[data-cmd]")){
    if(["bold","italic","underline","strikeThrough","superscript","subscript","insertOrderedList","insertUnorderedList","justifyLeft","justifyCenter","justifyRight","justifyFull"].includes(b.dataset.cmd)){
      try{b.setAttribute("aria-pressed",String(document.queryCommandState(b.dataset.cmd)))}catch{}
    }
  }
  try{const block=document.queryCommandValue("formatBlock").toLowerCase();$("block").value=[...$("block").options].some(o=>o.value===block)?block:"p"}catch{}
});
function restore(){editor.focus();if(savedRange&&editor.contains(savedRange.commonAncestorContainer)){const s=window.getSelection();s.removeAllRanges();s.addRange(savedRange)}}
function command(cmd,value=null){
  restore();
  if(cmd==="indent"||cmd==="outdent"){
    const sel=window.getSelection(), range=sel?.rangeCount?sel.getRangeAt(0):null;
    const element=currentElement(), listItem=element?.closest("li");
    if(!listItem){
      let blocks=[...editor.querySelectorAll("p,h1,h2,h3,h4,h5,h6,pre,blockquote,div,td,th")].filter(n=>range?.intersectsNode(n)&&!n.querySelector("p,h1,h2,h3,h4,h5,h6,pre,blockquote,div,td,th"));
      if(!blocks.length){document.execCommand("formatBlock",false,"p");const block=currentElement()?.closest("p");if(block&&editor.contains(block))blocks=[block]}
      for(const block of blocks){const old=parseFloat(block.style.marginInlineStart)||0;block.style.marginInlineStart= Math.max(0,Math.min(7.5,old+(cmd==="indent"?1.5:-1.5)))+"em"}
      if(blocks.length){markDirty();return}
    }
  }
  document.execCommand(cmd,false,value);markDirty()
}
function insert(h){command("insertHTML",h)}
function currentElement(){const n=window.getSelection()?.anchorNode;return n?.nodeType===1?n:n?.parentElement}
function tableAction(action){
  restore();const cell=currentElement()?.closest("td,th");if(!cell||!editor.contains(cell)){status("Place the cursor inside a table first.",true);return}
  const table=cell.closest("table"), row=cell.parentElement, index=cell.cellIndex;
  if(action==="row"){
    const next=document.createElement("tr");for(let i=0;i<row.cells.length;i++){const td=document.createElement("td");td.append(document.createElement("br"));next.append(td)}row.after(next);
  }else if(action==="column")for(const r of table.rows){const td=document.createElement(r.cells[0]?.tagName==="TH"?"th":"td");td.append(document.createElement("br"));r.cells[index]?.after(td)}
  else if(action==="remove-row"){if(table.rows.length<=1){if(confirm("Remove the entire table?"))table.remove()}else row.remove()}
  else if(action==="remove-column"){if(row.cells.length<=1){if(confirm("Remove the entire table?"))table.remove()}else for(const r of table.rows)r.cells[index]?.remove()}
  savedRange=null;markDirty()
}
function special(action){
  restore();const selected=window.getSelection()?.toString()||"";
  if(action==="highlight"){command("hiliteColor","#ffedb2");return}
  if(action==="direction"){const n=currentElement()?.closest("p,div,h1,h2,h3,h4,h5,h6,li,blockquote,td,th");if(n&&n!==editor&&editor.contains(n)){n.dir=n.dir==="rtl"?"ltr":"rtl";markDirty()}else{document.execCommand("formatBlock",false,"p");const p=currentElement()?.closest("p");if(p)p.dir="rtl";markDirty()}return}
  if(["row","column","remove-row","remove-column"].includes(action)){tableAction(action);return}
  if(action==="link"){const value=prompt("Link URL (https://, http://, mailto:, or site-relative)");if(value===null)return;if(!safeUrl(value)){status("Enter a valid link address.",true);return}if(selected)command("createLink",value);else insert('<a href="'+esc(value)+'">'+esc(value)+'</a>');return}
  if(action==="image"){const src=prompt("HTTPS image URL");if(src===null)return;if(!safeUrl(src,true)){status("An HTTPS image URL is required.",true);return}const alt=prompt("Image description (for accessibility)");if(alt===null)return;const caption=prompt("Caption (optional)")||"";const size=prompt("Image width: 25, 50, 75, or 100 percent","100")||"100";insert('<figure><img src="'+esc(src)+'" alt="'+esc(alt)+'" style="width:'+(/^(25|50|75|100)$/.test(size)?size:"100")+'%">'+(caption?'<figcaption>'+esc(caption)+'</figcaption>':"")+'</figure><p><br></p>');return}
  if(action==="table"){const rows=Number(prompt("Number of rows (including header)","3")),cols=Number(prompt("Number of columns","2"));if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<2||rows>20||cols<1||cols>10){status("Choose 2–20 rows and 1–10 columns.",true);return}let result="<table><thead><tr>"+Array.from({length:cols},()=>"<th>Heading</th>").join("")+"</tr></thead><tbody>";for(let r=1;r<rows;r++)result+="<tr>"+Array.from({length:cols},()=>"<td><br></td>").join("")+"</tr>";insert(result+"</tbody></table><p><br></p>");return}
  if(action==="footnote"){const note=prompt("Footnote or citation");if(!note)return;const id="fn-"+crypto.randomUUID().slice(0,12);const number=editor.querySelectorAll(".study-footnote").length+1;insert((selected?esc(selected):"")+'<sup><a href="#'+id+'">['+number+']</a></sup>');const p=document.createElement("p");p.className="study-footnote";p.id=id;p.textContent="["+number+"] "+note;editor.append(p);markDirty();return}
  if(["quote","scripture","sermon"].includes(action)){
    const quote=selected||prompt("Quotation text");if(!quote)return;
    const source=prompt(action==="scripture"?"Scripture reference (e.g. John 1:1 — KJV)":action==="sermon"?"Sermon title, date and paragraph":"Source (optional)")||"";
    insert('<blockquote'+(action==="scripture"?' class="scripture-quote"':action==="sermon"?' class="sermon-quote"':"")+'><p>'+esc(quote).replace(/\n/g,"<br>")+'</p>'+(source?'<cite>'+esc(source)+'</cite>':"")+'</blockquote><p><br></p>');
  }
}
toolbar.addEventListener("mousedown",e=>{if(e.target.closest("button"))e.preventDefault()});
toolbar.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.cmd)command(b.dataset.cmd);else if(b.dataset.action)special(b.dataset.action)});
$("block").onchange=e=>command("formatBlock",e.target.value);
editor.addEventListener("input",markDirty);
editor.addEventListener("paste",e=>{
  e.preventDefault();const rich=e.clipboardData?.getData("text/html"),text=e.clipboardData?.getData("text/plain")||"";
  if(rich){const doc=new DOMParser().parseFromString(rich,"text/html");const cleaned=html(serialize(doc.body));if(cleaned)insert(cleaned);else command("insertText",text)}
  else command("insertText",text);
});
editor.addEventListener("drop",e=>{e.preventDefault();status("Paste text or use the Image button to insert content.",true)});
function markdownInline(text){
  return esc(text).replace(/\[([^\]]+)\]\(([^ )]+)\)/g,(m,label,url)=>safeUrl(url.replace(/&amp;/g,"&"))?'<a href="'+url+'">'+label+'</a>':m).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>").replace(/~~(.+?)~~/g,"<s>$1</s>").replace(/\x60([^\x60]+)\x60/g,"<code>$1</code>");
}
function markdownToHtml(text){
  let out="", list="", paragraph=[];
  const flush=()=>{if(paragraph.length){out+="<p>"+markdownInline(paragraph.join(" "))+"</p>";paragraph=[]}if(list){out+="</"+list+">";list=""}};
  for(const line of text.replace(/\r/g,"").split("\n")){
    if(!line.trim()){flush();continue}
    let m=line.match(/^(#{1,6})\s+(.+)$/);if(m){flush();out+="<h"+m[1].length+">"+markdownInline(m[2])+"</h"+m[1].length+">";continue}
    m=line.match(/^\s*([-*+] |\d+\. )(.+)$/);if(m){const kind=/^\d/.test(m[1])?"ol":"ul";if(kind!==list){flush();out+="<"+kind+">";list=kind}out+="<li>"+markdownInline(m[2])+"</li>";continue}
    if(/^>\s?/.test(line)){flush();out+="<blockquote><p>"+markdownInline(line.replace(/^>\s?/,""))+"</p></blockquote>";continue}
    if(/^(-{3,}|\*{3,})$/.test(line.trim())){flush();out+="<hr>";continue}
    if(list)flush();paragraph.push(line);
  }flush();return out;
}
function toMarkdown(nodes){
  return nodes.map(n=>{
    if(n.text!==undefined)return n.text;const v=toMarkdown(n.children||[]),a=n.attrs||{},t=n.tag;
    if(/^h[1-6]$/.test(t))return "\n"+"#".repeat(+t[1])+" "+v.trim()+"\n\n";
    if(["p","div","figure","figcaption","cite"].includes(t))return v+"\n\n";
    if(["b","strong"].includes(t))return "**"+v+"**";if(["i","em"].includes(t))return "*"+v+"*";if(["s","strike","del"].includes(t))return "~~"+v+"~~";
    if(t==="a")return "["+v+"]("+a.href+")";if(t==="img")return "!["+a.alt+"]("+a.src+")";
    if(t==="br")return "  \n";if(t==="hr")return "\n---\n";
    if(t==="blockquote")return "\n"+v.trim().split("\n").map(l=>"> "+l).join("\n")+"\n\n";
    if(t==="ul"||t==="ol")return "\n"+(n.children||[]).filter(x=>x.tag==="li").map((x,i)=>(t==="ol"?i+1+". ":"- ")+toMarkdown(x.children||[]).trim()).join("\n")+"\n\n";
    if(t==="table")return "\n"+html([n])+"\n\n";
    if(t==="code")return "\x60"+v+"\x60";
    if(["u","sub","sup","pre"].includes(t))return html([n]);
    return v;
  }).join("");
}
$("import").onclick=()=>$("file").click();
$("file").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>400000)throw Error("Markdown file is too large.");const content=await f.text();if(editor.innerText.trim()&&!confirm("Replace the current study body with this Markdown file?"))return;editor.innerHTML=markdownToHtml(content);savedRange=null;markDirty();status("Markdown imported. Review the formatting before publishing.")}catch(err){status(err.message,true)}finally{e.target.value=""}};
$("export").onclick=()=>{const d=getDoc(),data=new Blob(["# "+d.title+"\n\n"+(d.author?"By "+d.author+"\n\n":"")+toMarkdown(d.body)],{type:"text/markdown"}),a=document.createElement("a");a.href=URL.createObjectURL(data);a.download=($("slug").value||"bible-study")+".md";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};
for(const id of metadata)$(id).addEventListener("input",()=>{if(id==="title"&&!state.revision&&!slugManual)$("slug").value=slugify($("title").value);markDirty()});
$("slug").oninput=()=>{slugManual=true;markDirty()};
$("search").oninput=drawList;
$("new").onclick=()=>{if(!dirty||confirm("Discard unsaved changes?"))reset()};
$("save").onclick=()=>save("save");
$("publish").onclick=()=>save("publish");
$("schedule").onclick=()=>save("schedule");
$("cancelSchedule").onclick=()=>save("cancel-schedule");
$("unpublish").onclick=()=>save("unpublish");
$("delete").onclick=()=>save("delete");
$("previewButton").onclick=()=>showPreview(!preview);
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
(async()=>{updateControls();try{await refresh();loaded=true;reset();const slug=new URLSearchParams(location.search).get("slug");if(slug)await openStudy(slug)}catch(e){status(e.message,true)}finally{updateControls()}})();
`;
