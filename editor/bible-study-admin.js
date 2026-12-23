import { createStudyEditor, bodyFromHtml, safeHTML } from "./study-editor-schema.js";
import { validateStudyDocument, renderStudyDocument, safeStudyUrl, studyText, escapeStudy } from "../worker/study-document.ts";

const $ = id=>document.getElementById(id);
const metadata=["title","author","category","summary"];
const endpoint="/admin/api/bible-studies", recoveryKey="solomons-porch-study-recovery-v2";
const toolbar=$("toolbar");
const slugify=v=>v.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,120).replace(/-+$/,"");
const validSlug=s=>typeof s==="string"&&s.length<=120&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
let studies=[],state={slug:"",revision:0,published:false,scheduledAt:null},dirty=false,busy=false,preview=false,slugManual=false,timer,recoveryTimer,statsTimer,changeVersion=0,loaded=false,writer,resetting=false,recovery=null,conflict=false,modalAction=null,modalSelection=null;
const status=(message,error=false)=>{$("status").textContent=message;$("status").classList.toggle("error",error)};
const getDoc=()=>({...Object.fromEntries(metadata.map(k=>[k,$(k).value])),body:bodyFromHtml(writer.getHTML())});
function recordRecovery(){
  clearTimeout(recoveryTimer);
  if(!writer||!dirty)return;
  try{sessionStorage.setItem(recoveryKey,JSON.stringify({slug:$("slug").value,revision:state.revision,document:getDoc(),timestamp:Date.now()}))}catch{}
}
function clearRecovery(){clearTimeout(recoveryTimer);try{sessionStorage.removeItem(recoveryKey)}catch{}recovery=null;$("recovery").hidden=true}
function readRecovery(){try{const r=JSON.parse(sessionStorage.getItem(recoveryKey)||"null");return r&&typeof r.document==="object"?r:null}catch{return null}}
function updateWordCount(){
  if(!writer)return;const n=(writer.getText().trim().match(/\S+/g)||[]).length;
  $("wordCount").textContent=n.toLocaleString()+" words · "+(n?Math.max(1,Math.ceil(n/220)):0)+" min read";
}
function drawOutline(){
  const list=$("outline");list.replaceChildren();let found=false;
  writer.state.doc.descendants((node,pos)=>{
    if(node.type.name!=="heading"||!node.textContent.trim())return;
    found=true;const b=document.createElement("button");b.type="button";b.textContent=node.textContent;b.style.marginInlineStart=Math.min(node.attrs.level-1,4)*10+"px";
    b.onclick=()=>{if(preview)showPreview(false);writer.chain().focus().setTextSelection(pos+1).scrollIntoView().run();const dom=writer.view.nodeDOM(pos);if(dom instanceof HTMLElement)dom.scrollIntoView({block:"center",behavior:"smooth"})};list.append(b);
  });
  if(!found){const p=document.createElement("p");p.textContent="Headings appear here as you write.";list.append(p)}
}
function markDirty(){
  if(resetting||!writer)return;dirty=true;changeVersion++;clearTimeout(timer);
  clearTimeout(statsTimer);statsTimer=setTimeout(()=>{updateWordCount();drawOutline()},120);
  clearTimeout(recoveryTimer);recoveryTimer=setTimeout(recordRecovery,350);$("address").textContent=$("slug").value;
  if(!busy&&!conflict)status("Unsaved draft changes");
  $("saveInfo").textContent=conflict?"Conflict — export your draft before reloading.":"Draft not yet saved.";
  if(loaded&&!conflict&&$("title").value.trim()&&validSlug($("slug").value))timer=setTimeout(()=>save("save",true),1800);
  if(preview)renderPreview();
}
function commandAvailable(cmd){try{return !!writer.can()[cmd]?.()}catch{return false}}
function updateToolbar(){
  if(!writer)return;
  const headings=[1,2,3,4,5,6].find(n=>writer.isActive("heading",{level:n}));
  $("block").value=headings?"h"+headings:writer.isActive("codeBlock")?"pre":"p";
  const style=writer.getAttributes("textStyle");
  $("font").value=style.studyFont||"";$("size").value=style.studySize||"";$("tone").value=style.studyTone||"";
  const attrs=writer.getAttributes(headings?"heading":writer.isActive("codeBlock")?"codeBlock":"paragraph");
  $("spacing").value=attrs.spacing||"";$("direction").value=attrs.dir||"auto";
  for(const b of toolbar.querySelectorAll("[data-active]"))b.setAttribute("aria-pressed",String(writer.isActive(b.dataset.active)));
  for(const b of toolbar.querySelectorAll("[data-align]"))b.setAttribute("aria-pressed",String(writer.isActive({textAlign:b.dataset.align})));
  const inTable=writer.isActive("table");$("tableTools").hidden=!inTable;
  for(const b of toolbar.querySelectorAll("[data-cmd]")){
    const name=b.dataset.cmd;
    if(["undo","redo","mergeCells","splitCell","deleteRow","deleteColumn","unsetLink"].includes(name)||b.closest("#tableTools"))b.disabled=!commandAvailable(name);
  }
}
function updateControls(){
  for(const id of ["save","publish","schedule","delete","unpublish","cancelSchedule","new","previewButton","focus"])$(id).disabled=!loaded||busy;
  $("slug").disabled=busy||!!state.revision;
  $("notifySubscribers").disabled=!loaded||busy||state.published;
  $("publicLink").hidden=!state.published;$("publicLink").href="/bible-studies/"+state.slug;
  $("unpublish").hidden=!state.published&&!state.scheduledAt;$("cancelSchedule").hidden=!state.scheduledAt;$("delete").hidden=!state.revision;
  $("mode").textContent=state.revision?(state.scheduledAt?"Scheduled study":state.published?"Published study":"Draft study"):"New Bible study";
  $("previewButton").setAttribute("aria-pressed",String(preview));
}
async function request(method="GET",body=null,slug=""){
  const res=await fetch(endpoint+(slug?"?slug="+encodeURIComponent(slug):""),{method,cache:"no-store",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});
  if(!res.headers.get("content-type")?.includes("application/json"))throw Error("Your admin session expired. Keep this tab open, sign back in at /admin and retry.");
  const out=await res.json();if(!res.ok){const err=Error(out.error||"Unable to complete the request.");err.status=res.status;throw err}return out;
}
function drawList(){
  $("list").replaceChildren();const query=$("search").value.trim().toLowerCase(),filter=$("filter").value;
  for(const s of studies.filter(s=>[s.title,s.author,s.category].filter(Boolean).join(" ").toLowerCase().includes(query)&&(!filter||(filter==="scheduled"?s.scheduledAt:filter==="published"?s.published:!s.published&&!s.scheduledAt)))){
    const b=document.createElement("button"),label=document.createElement("strong"),sub=document.createElement("small");
    label.textContent=s.title;sub.textContent=s.scheduledAt?"Scheduled · "+new Date(s.scheduledAt).toLocaleString():s.published?"Published":"Draft";
    b.type="button";b.append(label,sub);b.setAttribute("aria-current",String(s.slug===state.slug));b.disabled=busy;b.onclick=()=>openStudy(s.slug);$("list").append(b);
  }
  if(!$("list").children.length){const p=document.createElement("p");p.className="help";p.textContent=studies.length?"No matching studies.":"No studies yet."; $("list").append(p)}
  $("categories").replaceChildren(...[...new Set(studies.map(s=>s.category).filter(Boolean))].sort().map(c=>{const option=document.createElement("option");option.value=c;return option}));
}
async function refresh(){const data=await request();studies=data.studies;drawList()}
function reset(study=null, preserveRecovery=false){
  clearTimeout(timer);clearTimeout(recoveryTimer);clearTimeout(statsTimer);dirty=false;changeVersion++;slugManual=!!study;conflict=false;resetting=true;
  state=study||{slug:"",revision:0,published:false,scheduledAt:null};
  for(const k of metadata)$(k).value=study?.[k]||"";
  $("slug").value=state.slug;
  $("address").textContent=state.slug;
  $("notifySubscribers").checked=state.notifySubscribers!==false;
  $("scheduleTime").value="";if(state.scheduledAt){const d=new Date(state.scheduledAt);$("scheduleTime").value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
  showPreview(false);resetting=false;updateWordCount();drawOutline();updateControls();drawList();updateToolbar();
  $("saveInfo").textContent=study?"Draft loaded from storage.":"Drafts autosave after a pause.";
  status(study?(study.scheduledAt?"Scheduled for "+new Date(study.scheduledAt).toLocaleString():"Study loaded"):"Ready to write");
  if(!preserveRecovery)clearRecovery();
}
// Open a new ProseMirror instance per article. This isolates each article's undo history,
// rather than allowing Ctrl+Z to resurrect text from the previously opened article.
function mountEditor(content="<p></p>"){
  if(writer)writer.destroy();
  writer=null;$("editor").replaceChildren();resetting=true;
  writer=createStudyEditor($("editor"),{content,onUpdate:markDirty,onSelectionUpdate:updateToolbar,onTransaction:updateToolbar});
  resetting=false;
}
function loadStudy(study=null,preserveRecovery=false){
  // reset handles metadata and status; the fresh instance establishes independent history.
  reset(study,preserveRecovery);mountEditor(study?.body?.length?safeHTML(study.body):"<p></p>");
  $("metadata").open=!study&&!matchMedia("(max-width: 850px)").matches;
  $("sidebar").classList.remove("expanded");$("sidebarToggle").setAttribute("aria-expanded","false");$("sidebarToggle").textContent="Show studies and outline";
  updateWordCount();drawOutline();updateToolbar();
}
async function openStudy(slug){
  if(busy)return;if(dirty&&!confirm("Discard unsaved changes?"))return;
  busy=true;updateControls();clearTimeout(timer);drawList();
  try{const data=await request("GET",null,slug);loadStudy(data.study);history.replaceState(null,"","/admin/bible-studies?slug="+encodeURIComponent(slug))}
  catch(e){status(e.message,true)}
  finally{busy=false;updateControls();drawList()}
}
async function save(action="save",auto=false){
  if(busy||!loaded)return;
  if(action==="save"&&!dirty&&state.revision)return;
  if(auto&&conflict)return;
  const key=$("slug").value;
  if(!validSlug(key)||!$("title").value.trim()){if(!auto)status("Enter a title and valid web address first.",true);return}
  let doc;try{doc=validateStudyDocument(getDoc())}catch(e){status(e.message,true);return}
  let scheduledAt;
  if(action==="schedule"){const date=new Date($("scheduleTime").value);if(!Number.isFinite(+date)||date<=new Date()){status("Choose a future date and time.",true);return}scheduledAt=date.toISOString()}
  if(["publish","schedule"].includes(action)&&!studyText(doc.body)){status("Write some study content before publishing.",true);return}
  if(action==="delete"&&!confirm("Permanently delete this study, including any published copy?"))return;
  if(action==="unpublish"&&!confirm("Remove this study and any scheduled version from the public website?"))return;
  if(["delete","unpublish","cancel-schedule"].includes(action)&&dirty&&!confirm("This operation does not save your unsaved edits. Continue?"))return;
  busy=true;clearTimeout(timer);updateControls();drawList();const version=changeVersion;
  status(auto?"Autosaving draft…":action==="publish"?"Publishing…":"Saving…");
  try{
    const data=await request("POST",{action,slug:key,revision:state.revision,document:doc,scheduledAt,notifySubscribers:$("notifySubscribers").checked});
    if(action==="delete"){loadStudy();history.replaceState(null,"","/admin/bible-studies");status("Study deleted.")}
    else{
      state=data.study;$("slug").value=state.slug;slugManual=true;conflict=false;
      if(version===changeVersion&&!["unpublish","cancel-schedule"].includes(action)){dirty=false;clearRecovery()}else if(dirty)recordRecovery();
      history.replaceState(null,"","/admin/bible-studies?slug="+encodeURIComponent(state.slug));
      status(action==="publish"?"Published.":action==="schedule"?"Scheduled for "+new Date(state.scheduledAt).toLocaleString():action==="unpublish"?"Unpublished.":action==="cancel-schedule"?"Schedule cancelled.":"Draft saved.");
      $("saveInfo").textContent="Last saved "+new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
    }
    try{await refresh()}catch{status("Saved, but the study list could not refresh.",true)}
  }catch(e){
    conflict=e.status===409;recordRecovery();status(e.message+(conflict?" Export a backup before reopening the study.":""),true);$("saveInfo").textContent="Draft remains in this tab.";
  }finally{
    busy=false;updateControls();drawList();if(dirty&&!conflict&&version!==changeVersion)timer=setTimeout(()=>save("save",true),1800);
  }
}
function renderPreview(){
  const doc=getDoc();$("previewTitle").textContent=doc.title||"Untitled study";$("previewMeta").textContent=[doc.author,doc.category].filter(Boolean).join(" · ");$("previewSummary").textContent=doc.summary;
  try{$("previewBody").innerHTML=safeHTML(doc.body)}catch(e){$("previewBody").textContent=e.message}
}
function showPreview(value){preview=value;$("previewButton").textContent=value?"Resume editing":"Preview";$("previewButton").setAttribute("aria-pressed",String(value));$("preview").hidden=!value;toolbar.hidden=value;$("editor").hidden=value;if(value)renderPreview()}
function run(command,...args){try{const chain=writer.chain().focus();if(typeof chain[command]==="function")chain[command](...args).run();updateToolbar()}catch(e){status("Formatting could not be applied: "+e.message,true)}}
function blockAttribute(name,value,delta=false){
  const {state,view}=writer, {from,to,$from}=state.selection;
  const candidates=new Map();
  if(from===to){
    for(let d=$from.depth;d>0;d--){const node=$from.node(d);if(node.type.spec.attrs&&Object.hasOwn(node.attrs,name)&&["paragraph","heading","blockquote","codeBlock","listItem","studyCitation","studyCaption","studyFigure","tableCell","tableHeader"].includes(node.type.name)){candidates.set($from.before(d),node);break}}
  }else state.doc.nodesBetween(from,to,(node,pos)=>{if(Object.hasOwn(node.attrs,name)&&["paragraph","heading","codeBlock","studyCitation","studyCaption"].includes(node.type.name))candidates.set(pos,node)});
  const tr=state.tr;for(const [pos,node] of candidates){
    const v=delta?Math.max(0,Math.min(5,Number(node.attrs[name]||0)+value)):value;
    tr.setNodeMarkup(pos,undefined,{...node.attrs,[name]:v});
  }
  if(tr.docChanged){view.dispatch(tr);view.focus()}
}
function selectedText(){const {from,to}=writer.state.selection;return writer.state.doc.textBetween(from,to,"\n")}
function promptFields(title,fields,callback,button="Insert"){
  modalSelection={from:writer.state.selection.from,to:writer.state.selection.to};modalAction=callback;
  $("dialogTitle").textContent=title;$("dialogConfirm").textContent=button;$("dialogError").hidden=true;$("dialogFields").replaceChildren();
  for(const field of fields){
    const wrap=document.createElement("div"),label=document.createElement("label");wrap.className="field";label.textContent=field.label;label.htmlFor="dialog-"+field.name;
    const input=document.createElement(field.type==="textarea"?"textarea":field.options?"select":"input");input.name=field.name;input.id=label.htmlFor;
    if(field.options)for(const [value,text] of field.options){const option=document.createElement("option");option.value=value;option.textContent=text;input.append(option)}
    else if(field.type!=="textarea")input.type=field.type||"text";
    input.value=field.value||"";if(field.required)input.required=true;if(field.max)input.maxLength=field.max;if(field.min!=null)input.min=field.min;if(field.maxValue!=null)input.max=field.maxValue;if(field.placeholder)input.placeholder=field.placeholder;
    wrap.append(label,input);$("dialogFields").append(wrap);
  }
  $("dialog").showModal();$("dialogFields").querySelector("input,textarea,select")?.focus();
}
function quoteAction(kind){
  const srcLabel=kind==="scripture"?"Scripture reference (e.g. John 1:1 — KJV)":"Sermon title, date, paragraph";
  promptFields(kind==="scripture"?"Insert Scripture":"Insert sermon quotation",[
    {name:"quote",label:"Quotation",type:"textarea",value:selectedText(),required:true,max:25000},
    {name:"source",label:srcLabel,required:true,max:500}
  ],v=>{
    const paragraphs=v.quote.trim().split(/\n\s*\n/).map(line=>({type:"paragraph",content:line.split("\n").flatMap((t,i)=>[...(i?[{type:"hardBreak"}]:[]),...(t?[{type:"text",text:t}]:[])])}));
    writer.chain().focus().insertContent([{type:"blockquote",attrs:{studyClass:kind==="scripture"?"scripture-quote":"sermon-quote"},content:[...paragraphs,{type:"studyCitation",content:[{type:"text",text:v.source.trim()}]}]},{type:"paragraph"}]).run();
  });
}
function addFootnote(v){
  const note=v.note.trim();if(!note)throw Error("Enter a footnote.");
  const {state,view}=writer,id="fn-"+crypto.randomUUID().slice(0,12);
  let max=0;state.doc.descendants(node=>{if(node.attrs?.studyClass==="study-footnote"){const n=Number(node.textContent.match(/^\[(\d+)\]/)?.[1]||0);max=Math.max(max,n)}});
  const number=max+1,schema=state.schema,{to}=state.selection;
  const ref=schema.text("["+number+"]",[schema.marks.superscript.create(),schema.marks.link.create({href:"#"+id})]);
  const p=schema.nodes.paragraph.create({studyClass:"study-footnote",studyId:id},schema.text("["+number+"] "+note));
  const tr=state.tr.insert(to,ref);tr.insert(tr.doc.content.size,p);view.dispatch(tr);view.focus();
}
function imageAction(){
  promptFields("Insert image",[
    {name:"src",label:"HTTPS image address",required:true,placeholder:"https://…",max:2048},
    {name:"alt",label:"Image description (accessibility)",required:true,max:500},
    {name:"caption",label:"Caption (optional)",max:500},
    {name:"width",label:"Image width",options:[["100","Full width"],["75","75%"],["50","50%"],["25","25%"]],value:"100"}
  ],v=>{
    if(!safeStudyUrl(v.src.trim(),true))throw Error("Use a valid HTTPS image address.");
    const content=[{type:"image",attrs:{src:v.src.trim(),alt:v.alt.trim(),width:v.width}}];
    if(v.caption.trim())content.push({type:"studyCaption",content:[{type:"text",text:v.caption.trim()}]});
    writer.chain().focus().insertContent([{type:"studyFigure",content},{type:"paragraph"}]).run();
  });
}
function tableAction(){promptFields("Insert table",[{name:"rows",label:"Rows (including header)",type:"number",value:"3",min:2,maxValue:20,required:true},{name:"cols",label:"Columns",type:"number",value:"2",min:1,maxValue:9,required:true}],v=>{const rows=Number(v.rows),cols=Number(v.cols);if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<2||rows>20||cols<1||cols>9)throw Error("Use 2–20 rows and 1–9 columns.");run("insertTable",{rows,cols,withHeaderRow:true})})}
function findAction(){
  promptFields("Find and replace",[{name:"find",label:"Find exact text",value:selectedText(),required:true,max:500},{name:"replace",label:"Replace with (leave blank to delete)",max:500}],v=>{
    if(!v.find)throw Error("Enter text to find.");
    const ranges=[];writer.state.doc.descendants((node,pos)=>{if(!node.isText)return;let offset=0,index;while((index=node.text.indexOf(v.find,offset))>=0){ranges.push({from:pos+index,to:pos+index+v.find.length,marks:node.marks});offset=index+v.find.length}});
    if(!ranges.length)throw Error("No exact matches were found within a text run.");
    const tr=writer.state.tr;for(const range of ranges.reverse())if(v.replace)tr.replaceWith(range.from,range.to,writer.state.schema.text(v.replace,range.marks));else tr.delete(range.from,range.to);
    writer.view.dispatch(tr);status("Replaced "+ranges.length+" occurrence"+(ranges.length===1?"":"s")+".");
  },"Replace all");
}
function special(action){
  if(action==="indent"||action==="outdent"){
    if(writer.isActive("listItem"))run(action==="indent"?"sinkListItem":"liftListItem","listItem");else blockAttribute("indent",action==="indent"?1:-1,true);return;
  }
  if(action==="clear"){writer.chain().focus().unsetAllMarks().clearNodes().run();return}
  if(action==="link"){promptFields("Insert or edit link",[{name:"url",label:"Link address",value:writer.getAttributes("link").href||"",required:true,max:2048},{name:"text",label:"Display text",value:selectedText(),max:500}],v=>{
    if(!safeStudyUrl(v.url.trim()))throw Error("Use a valid HTTP(S), email, or site link.");
    if(v.text&&v.text!==selectedText()){writer.chain().focus().insertContent({type:"text",text:v.text,marks:[{type:"link",attrs:{href:v.url.trim()}}]}).run()}
    else if(writer.state.selection.empty&&!writer.isActive("link"))writer.chain().focus().insertContent({type:"text",text:v.url.trim(),marks:[{type:"link",attrs:{href:v.url.trim()}}]}).run();
    else writer.chain().focus().extendMarkRange("link").setLink({href:v.url.trim()}).run()
  });return}
  if(action==="scripture"||action==="sermon"){quoteAction(action);return}
  if(action==="footnote"){promptFields("Insert footnote",[{name:"note",label:"Citation or explanatory note",type:"textarea",required:true,max:2000}],addFootnote);return}
  if(action==="image"){imageAction();return}
  if(action==="table"){tableAction();return}
  if(action==="find")findAction();
}
$("dialogForm").addEventListener("submit",e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));
  try{if(modalSelection)writer.commands.setTextSelection(modalSelection);modalAction?.(values);$("dialog").close();writer.commands.focus()}
  catch(err){$("dialogError").textContent=err.message;$("dialogError").hidden=false}
});
$("dialogCancel").onclick=()=>$("dialog").close();
toolbar.addEventListener("mousedown",e=>{if(e.target.closest("button"))e.preventDefault()});
toolbar.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.cmd)run(b.dataset.cmd);else if(b.dataset.align)run("setTextAlign",b.dataset.align);else if(b.dataset.action)special(b.dataset.action)});
$("block").onchange=e=>{const v=e.target.value;if(v==="p")run("setParagraph");else if(v==="pre")run("toggleCodeBlock");else run("setHeading",{level:Number(v[1])})};
for(const [id,attr] of [["font","studyFont"],["size","studySize"],["tone","studyTone"]])$(id).onchange=e=>{const v=e.target.value;writer.chain().focus().setMark("textStyle",{[attr]:v||null}).removeEmptyTextStyle().run()};
$("spacing").onchange=e=>blockAttribute("spacing",e.target.value||null);$("direction").onchange=e=>blockAttribute("dir",e.target.value);
function exportStudy(format){
  const d=getDoc(),clean=validateStudyDocument({...d,title:d.title||"Untitled study"}),file=$("slug").value||"bible-study";
  let content,mime;
  if(format==="md"){content="# "+clean.title+"\n\n"+(clean.author?"By "+clean.author+"\n\n":"")+writer.getMarkdown();mime="text/markdown"}
  else if(format==="json"){content=JSON.stringify({format:"solomons-porch-study-v1",document:clean},null,2);mime="application/json"}
  else{const rendered=renderStudyDocument(clean);content='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeStudy(clean.title)+'</title><style>body{color:#29251f;background:#fff;margin:0;padding:24px;font:19px/1.75 Georgia,serif}article{max-width:800px;margin:auto;overflow-wrap:anywhere}h1,h2,h3,h4,h5,h6{line-height:1.25}blockquote{border-inline-start:3px solid #805b20;margin:1.5em 0;padding:1em;background:#f8f5ef}blockquote.scripture-quote{font-style:italic}cite,figcaption{display:block;font:14px/1.5 system-ui,sans-serif;color:#69665e}img{max-width:100%;height:auto}table{display:block;overflow:auto;border-collapse:collapse}td,th{border:1px solid #d9d3c6;padding:.5em;vertical-align:top}th{background:#f8f5ef}mark{background:#ffe7a2;color:#322715}a{color:#805b20}pre{white-space:pre-wrap}[data-study-tone=red]{color:#973833}[data-study-tone=blue]{color:#305d87}[data-study-tone=green]{color:#426748}[data-study-tone=gold]{color:#87601f}[data-study-tone=muted],.study-footnote{color:#69665e}@media print{body{padding:0;font-size:12pt}}</style><body><article><h1>'+escapeStudy(clean.title)+'</h1>'+[clean.author,clean.category,clean.summary].filter(Boolean).map(value=>'<p>'+escapeStudy(value)+'</p>').join('')+rendered.html+'</article></body></html>';mime="text/html"}
  const blob=new Blob([content],{type:mime}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);status("Exported "+format.toUpperCase()+" copy.");
}
$("import").onclick=()=>$("file").click();
$("file").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    if(f.size>600000)throw Error("File is too large.");const content=await f.text();
    if(writer.getText().trim()&&!confirm("Replace the current study body with this file?"))return;
    if(/\.json$/i.test(f.name)){
      const backup=JSON.parse(content);if(backup.format!=="solomons-porch-study-v1")throw Error("This is not a Bible Studies backup.");
      const doc=validateStudyDocument(backup.document);for(const k of metadata)$(k).value=doc[k];if(!state.revision&&!slugManual)$("slug").value=slugify(doc.title);writer.commands.setContent(safeHTML(doc.body));
    }else if(/\.html?$/i.test(f.name)){writer.commands.setContent(safeHTML(bodyFromHtml(content)))}
    else if(/\.txt$/i.test(f.name)){writer.commands.setContent(content.split(/\n\s*\n/).map(x=>({type:"paragraph",content:x?[{type:"text",text:x}]:[]})))}
    else writer.commands.setContent(content,{contentType:"markdown"});
    markDirty();status("Imported. Review formatting before publishing.");
  }catch(err){status(err.message,true)}finally{e.target.value=""}
};
$("export").onchange=e=>{try{if(e.target.value)exportStudy(e.target.value)}catch(err){status(err.message,true)}finally{e.target.value=""}};
for(const id of metadata)$(id).addEventListener("input",()=>{if(id==="title"&&!state.revision&&!slugManual)$("slug").value=slugify($("title").value);markDirty()});
$("slug").oninput=()=>{slugManual=true;markDirty()};
$("search").oninput=drawList;$("filter").onchange=drawList;
$("sidebarToggle").onclick=()=>{const open=$("sidebar").classList.toggle("expanded");$("sidebarToggle").setAttribute("aria-expanded",String(open));$("sidebarToggle").textContent=open?"Hide studies and outline":"Show studies and outline"};
$("new").onclick=()=>{if(!dirty||confirm("Discard unsaved changes?")){loadStudy();history.replaceState(null,"","/admin/bible-studies");$("title").focus()}};
$("save").onclick=()=>save("save");$("publish").onclick=()=>save("publish");$("schedule").onclick=()=>save("schedule");$("cancelSchedule").onclick=()=>save("cancel-schedule");$("unpublish").onclick=()=>save("unpublish");$("delete").onclick=()=>save("delete");
$("previewButton").onclick=()=>showPreview(!preview);
$("focus").onclick=()=>{const on=document.body.classList.toggle("focus-mode");$("focus").setAttribute("aria-pressed",String(on));$("focus").textContent=on?"Exit focus mode":"Focus mode"};
function setTheme(dark){document.documentElement.dataset.theme=dark?"dark":"light";$("theme").textContent=dark?"Light mode":"Dark mode";$("theme").setAttribute("aria-pressed",String(dark));try{localStorage.setItem("solomons-porch-study-theme",dark?"dark":"light")}catch{}}
$("theme").onclick=()=>setTheme(document.documentElement.dataset.theme!=="dark");
try{setTheme(localStorage.getItem("solomons-porch-study-theme")==="dark")}catch{}
$("restoreDraft").onclick=async()=>{
  if(!recovery)return;const r=recovery;let saved=null;
  if(r.revision&&validSlug(r.slug)){try{saved=(await request("GET",null,r.slug)).study}catch{}}
  if(saved&&saved.revision===r.revision){loadStudy(saved,true)}
  else if(r.revision||studies.some(s=>s.slug===r.slug)){loadStudy(null,true);r.slug=slugify(r.document.title)+"-recovered-"+Date.now().toString(36);status("The saved study changed. Recovered your edits as a separate draft.")}
  else loadStudy(null,true);
  for(const k of metadata)$(k).value=r.document[k]||"";$("slug").value=r.slug||slugify(r.document.title||"");slugManual=true;
  try{writer.commands.setContent(safeHTML(r.document.body||[]));markDirty();$("recovery").hidden=true}catch(e){status("Recovery unavailable: "+e.message,true)}
};
$("discardDraft").onclick=clearRecovery;
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();save("save")}});window.addEventListener("beforeunload",e=>{if(dirty){recordRecovery();e.preventDefault();e.returnValue=""}});
(async()=>{
  recovery=readRecovery();mountEditor();updateControls();
  try{
    await refresh();loaded=true;
    const prior=recovery,slug=new URLSearchParams(location.search).get("slug");
    if(slug){try{const data=await request("GET",null,slug);loadStudy(data.study,true)}catch{loadStudy(null,true);status("The requested study was not found.",true)}}
    else loadStudy(null,true);
    recovery=prior;$("recovery").hidden=!recovery;
  }catch(e){status(e.message,true)}finally{updateControls()}
})();
