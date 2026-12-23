// Fixed admin UI served by the Worker only after Access JWT verification.
export const adminHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Solomon’s Porch | Administration</title>
<style>
:root{color-scheme:light dark;font-family:system-ui,sans-serif;background:Canvas;color:CanvasText}*{box-sizing:border-box}body{margin:0}header,main{max-width:1100px;margin:auto;padding:20px}header{border-bottom:1px solid #8885;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}h1,h2{margin:0 0 12px}a{color:LinkText}button,input,textarea,select{font:inherit;border:1px solid #8888;border-radius:7px;padding:10px;background:Field;color:FieldText}button{cursor:pointer}button.primary{background:#235e82;color:white}button:disabled{opacity:.6}label{display:flex;flex-direction:column;gap:5px;font-size:14px}form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:13px;padding:18px;border:1px solid #8885;border-radius:12px;margin:15px 0}form h2,.wide{grid-column:1/-1}.actions{display:flex;flex-wrap:wrap;gap:8px}.toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.toolbar input{flex:1;min-width:180px}table{width:100%;border-collapse:collapse}th,td{padding:10px;text-align:left;border-bottom:1px solid #8885;vertical-align:top}.table-wrap{overflow:auto}#message{white-space:pre-wrap;min-height:1.5em}#message.error{color:#dc2626}small{opacity:.8}textarea{resize:vertical}[hidden]{display:none!important}#command-console{border:1px solid #8885;border-radius:12px;padding:12px;margin:14px 0}#command-console summary{font-weight:700;cursor:pointer}#console-output{white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;overflow:auto;padding:12px;border-radius:8px;background:CanvasText;color:Canvas;font:13px/1.5 ui-monospace,Consolas,monospace}#review{border:1px solid #8885;border-radius:12px;padding:12px;margin:0 0 18px}#review summary{font-weight:700;cursor:pointer}#feedback-items article{padding:12px 0;border-top:1px solid #8885}#feedback-items p{margin:5px 0;white-space:pre-wrap;overflow-wrap:anywhere}#review-more{margin-top:10px}
</style></head><body>
<header><div><h1>Solomon’s Porch</h1><small>Private site administration</small></div><div class="actions"><a href="/?edit=1">Edit site pages</a><a href="/admin/bible-studies">Bible Studies</a><a href="/directory?edit=1">Edit directory page</a><a href="/directory">Public directory</a><a href="/cdn-cgi/access/logout">Sign out</a></div></header>
<main><h2>Church directory</h2><p>Add, edit or unpublish churches and VGR offices. Changes are stored in D1.</p><div id="message" role="status" aria-live="polite"></div>
<details id="command-console"><summary>Directory command console</summary>
<p>Type one command below, then press Enter or choose <strong>Run command</strong>. Commands update the live directory after any confirmation they require.</p>
<details id="command-guide" open><summary>Quick guide and examples</summary>
<p><strong>Find and inspect</strong></p><ul><li><code>list Idaho</code> — find listings containing “Idaho”. Leave the search words off to list everything.</li><li><code>show 123</code> — display record 123 and its current details.</li></ul>
<p><strong>Edit by record ID</strong></p><ul><li><code>set 123 phone="+1 208 555 0100"</code> — change the phone number for record 123.</li><li><code>set 123 services="Sunday 10:30 AM; Wednesday 7:00 PM"</code> — set its service times. Separate multiple phone numbers or service times with semicolons.</li></ul>
<p><strong>Add a new listing</strong></p><p>Use the exact field names from the example, replacing the sample values. Name, city, country, latitude, and longitude are required.</p><pre>add name="Example Bible Church" city="Sandpoint" state="Idaho" country="United States" latitude=48.2766 longitude=-116.5535 phone="208-555-0100" website="https://example.org"</pre>
<p><strong>Visibility and removal</strong></p><ul><li><code>hide 123</code> — remove a listing from the public directory but keep it in admin.</li><li><code>publish 123</code> — make a hidden listing public again.</li><li><code>remove 123</code> — permanently delete it after a confirmation prompt.</li></ul>
<p><strong>Update from a CSV without adding churches</strong></p><ol><li>Choose your CSV file.</li><li>Select <strong>Update existing only</strong>.</li><li>Choose <strong>Preview CSV</strong> and check the matched, skipped, and invalid row counts.</li><li>Choose <strong>Apply CSV changes</strong> and confirm.</li></ol>
<p>Rows match by <code>id</code> when provided. Without an ID, the importer looks for an exact match on church name, city, and country. Unmatched rows are skipped in update-only mode. Use the exported <code>id</code> column when available. CSV columns left out are preserved; blank cells in included columns clear that value. New listings need latitude and longitude when using <strong>Add new and update matches</strong>.</p>
<p>You can also type <code>import update</code> to preview the selected CSV in update-only mode, then <code>import apply</code> to apply that preview.</p></details>
<div class="toolbar"><input id="command" type="text" placeholder="help" aria-label="Directory command"><button type="button" id="run-command" class="primary">Run command</button></div>
<div class="toolbar"><input id="csv-file" type="file" accept=".csv,text/csv"><select id="csv-mode" aria-label="CSV import mode"><option value="upsert">Add new and update matches</option><option value="update">Update existing only</option></select><button type="button" id="csv-preview">Preview CSV</button><button type="button" id="csv-apply" disabled>Apply CSV changes</button></div>
<pre id="console-output" role="status" aria-live="polite"></pre></details>
<details id="review"><summary id="pending-count">Pending submissions and reports</summary>
<p id="review-status" role="status"></p><div id="feedback-items"></div><button type="button" id="review-more" hidden>Load older items</button></details>
<div class="toolbar"><input id="search" type="search" placeholder="Filter by church, location, pastor or source" aria-label="Filter directory"><button type="button" id="new" class="primary">Add record</button><button type="button" id="export">Export CSV</button></div>
<form id="editor" hidden style="display:none"><h2 id="editorTitle">New listing</h2>
<p class="wide" id="submission-details" hidden></p>
<label>Type<select name="kind"><option value="church">Church</option><option value="office">VGR office</option></select></label>
<label>Name<input name="name" required></label><label>City<input name="city" required></label><label>State / province<input name="state"></label><label>Country<input name="country" required></label><label>Postal code<input name="postal_code"></label><label class="wide">Street address<input name="address"></label>
<label>Latitude<input name="latitude" type="number" min="-90" max="90" step="any" required></label><label>Longitude<input name="longitude" type="number" min="-180" max="180" step="any" required></label>
<p class="wide"><small>Find the address on a map, then copy its latitude and longitude. Verify the location before publishing.</small></p>
<label>Verification status<input name="status" required value="Third-party directory listing"></label><label>Website<input name="website" placeholder="https://"></label><label>Pastor<input name="pastor"></label><label>Assistant pastor<input name="assistant_pastor"></label><label>Associate minister<input name="associate_minister"></label><label>Contact person<input name="contact"></label><label>Email<input name="email" type="text"></label><label>Phone numbers (one per line)<textarea name="phones_json"></textarea></label><label class="wide">Service times (one per line)<textarea name="services_json"></textarea></label><label>Source name<input name="source_name"></label><label>Source hyperlink<input name="source_url" placeholder="https://"></label><label id="listing-visibility">Visibility<select name="is_published"><option value="1">Published</option><option value="0">Draft / unpublished</option></select></label>
<div class="actions wide"><button type="submit" class="primary" id="save">Save record</button><button type="button" id="cancel">Cancel</button></div></form>
<p id="count"></p><div class="table-wrap"><table><thead><tr><th>Listing</th><th>Location</th><th>Visibility</th><th>Action</th></tr></thead><tbody id="rows"></tbody></table></div></main>
<script src="/admin/directory.js" defer></script></body></html>`;

// User-supplied strings never become HTML; textContent and input.value are used.
export const adminScript = `
"use strict";
const $=id=>document.getElementById(id);
let records=[],editing=null,reviewing=null,feedbackBefore=null;
const feedbackApi="/admin/api/directory/feedback";
const editor=$("editor"),fields=["kind","name","city","state","country","postal_code","address","latitude","longitude","status","website","pastor","assistant_pastor","associate_minister","contact","phones_json","email","services_json","source_name","source_url","is_published"];
function message(s,error=false){$("message").textContent=s;$("message").className=error?"error":"";}
async function load(){
 const r=await fetch("/admin/api/directory",{cache:"no-store"});
 const data=await r.json();if(!r.ok)throw Error(data.error||"Could not load directory");
 records=data.entries;render();
}
function render(){
 const query=$("search").value.toLowerCase().trim();const matches=records.filter(r=>[r.name,r.city,r.state,r.country,r.pastor,r.contact,r.source_name].join(" ").toLowerCase().includes(query));
 $("count").textContent=matches.length+" of "+records.length+" records";$("rows").replaceChildren();
 for(const r of matches){const tr=document.createElement("tr");
 for(const s of [r.name,[r.city,r.state,r.country].filter(Boolean).join(", "),r.is_published?"Published":"Draft"]){const td=document.createElement("td");td.textContent=s;tr.append(td);}
 const td=document.createElement("td"),b=document.createElement("button");b.textContent="Edit";b.addEventListener("click",()=>open(r));td.append(b);tr.append(td);$("rows").append(tr);}
}
function open(r){reviewing=null;$("submission-details").hidden=true;$("listing-visibility").hidden=false;$("save").textContent="Save record";editing=r?.id??null;editor.reset();for(const k of fields){if(!r)continue;const v=r[k];editor.elements.namedItem(k).value=Array.isArray(v)?v.join("\\n"):v??"";} $("editorTitle").textContent=r?"Edit listing #"+r.id:"New listing";editor.hidden=false;editor.style.display="grid";editor.scrollIntoView({behavior:"smooth"});editor.elements.namedItem("name").focus();}
function close(){editor.hidden=true;editor.style.display="none";editing=null;reviewing=null;}
function openSubmission(item){
 open({...item.payload,kind:"church",status:"Community submission, reviewed",is_published:1});
 reviewing=item.id;
 $("listing-visibility").hidden=true;
 $("editorTitle").textContent="Review church submission #"+item.id;
 $("save").textContent="Approve and publish";
 const details=$("submission-details");
 details.textContent="Affirmation accepted: "+item.payload.affirmation+
   (item.payload.submitter_email?" • Private submitter email: "+item.payload.submitter_email:"");
 details.hidden=false;
}
async function reviewAction(body){
 const response=await fetch(feedbackApi,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||"Could not update this item.");
 return result;
}
function makeFeedbackRow(item){
 const card=document.createElement("article");card.id="feedback-"+item.id;
 const heading=document.createElement("strong");
 heading.textContent=(item.kind==="report"?"Report: ":"Submission: ")+item.payload.name;
 card.append(heading);
 const detail=document.createElement("p");
 detail.textContent=item.kind==="report"
   ? [item.payload.location,item.payload.reason].filter(Boolean).join("\\n")
   : [item.payload.city,item.payload.state,item.payload.country].filter(Boolean).join(", ");
 card.append(detail);
 const meta=document.createElement("p");
 meta.textContent=item.created_at+" · "+(item.notification==="sent"?"Email sent":item.notification==="failed"?"Email delivery failed":"Email pending");
 card.append(meta);
 const actions=document.createElement("div");actions.className="actions";
 const button=(label,act)=>{
   const b=document.createElement("button");b.type="button";b.textContent=label;
   b.addEventListener("click",act);actions.append(b);return b;
 };
 if(item.kind==="submission")button("Review and edit",()=>openSubmission(item));
 else {
   const link=document.createElement("a");link.textContent="View reported listing";
   link.href="/directory?listing="+item.listing_id;actions.append(link);
 }
 const dismiss=button(item.kind==="submission"?"Decline":"Mark resolved",async ()=>{
   dismiss.disabled=true;
   try{
     await reviewAction({action:"dismiss",id:item.id});
     if(reviewing===item.id)close();
     await loadFeedback();
   }catch(e){$("review-status").textContent=e.message;dismiss.disabled=false;}
 });
 card.append(actions);return card;
}
async function loadFeedback({append=false,focus=null}={}){
 const params=new URLSearchParams();
 if(append&&feedbackBefore)params.set("before",String(feedbackBefore));
 if(focus)params.set("item",String(focus));
 const response=await fetch(feedbackApi+"?"+params,{cache:"no-store"});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||"Could not load pending items.");
 $("pending-count").textContent="Pending submissions and reports ("+data.count+")";
 $("review-status").textContent=data.count?"":"No pending items.";
 const container=$("feedback-items");
 if(!append)container.replaceChildren();
 for(const item of data.items){
   if(!$("feedback-"+item.id))container.append(makeFeedbackRow(item));
 }
 const ids=data.items.map(item=>item.id);
 feedbackBefore=ids.length?Math.min(...ids):null;
 $("review-more").hidden=container.children.length>=data.count||ids.length<50;
 if(focus){
   $("review").open=true;
   const card=$("feedback-"+focus);
   if(card)card.scrollIntoView({block:"center"});
   else $("review-status").textContent="That item has already been reviewed or is no longer available.";
 }
}
$("review-more").addEventListener("click",()=>loadFeedback({append:true}).catch(e=>{$("review-status").textContent=e.message;}));
$("new").addEventListener("click",()=>open(null));$("cancel").addEventListener("click",close);$("search").addEventListener("input",render);
editor.addEventListener("submit",async e=>{
 e.preventDefault();$("save").disabled=true;message("Saving…");
 try{const input={};if(editing!==null)input.id=editing;
 for(const k of fields){const v=editor.elements.namedItem(k).value;input[k]=k==="phones_json"||k==="services_json"?v.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean):k==="is_published"?Number(v):v;}
 if(reviewing!==null){
   const result=await reviewAction({action:"approve",id:reviewing,entry:input});
   close();message("Published church #"+result.id+".");await Promise.all([load(),loadFeedback()]);
 }else{
   const res=await fetch("/admin/api/directory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
   const d=await res.json();if(!res.ok)throw Error(d.error||"Save failed");
   close();message("Saved record #"+d.id+".");await load();
 }
 }catch(e){message(e.message,true);}finally{$("save").disabled=false;}
});
$("export").addEventListener("click",()=>{
 const cols=["id",...fields,"created_at","updated_at"];
 // Prefix potentially executable spreadsheet formulas with an apostrophe.
 const cell=x=>{let s=Array.isArray(x)?x.join("; "):String(x??"");if(/^[\\s]*[=+@-]/.test(s)&&typeof x!=="number")s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const csv=[cols.map(cell).join(","),...records.map(r=>cols.map(k=>cell(r[k])).join(","))].join("\\r\\n");
 const url=URL.createObjectURL(new Blob(["\\uFEFF",csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="solomons-porch-directory.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

const consoleOutput=$("console-output");
let csvPlan=[],csvPlanMode="upsert";
function commandPrint(value){consoleOutput.textContent=typeof value==="string"?value:JSON.stringify(value,null,2);}
function byId(id){return records.find(row=>Number(row.id)===Number(id));}
function csvList(value){
 const text=String(value??"").trim();
 if(!text)return [];
 try{const parsed=JSON.parse(text);if(Array.isArray(parsed))return parsed.map(x=>String(x).trim()).filter(Boolean);}catch{}
 return text.split(/[;|\\r\\n]+/).map(x=>x.trim()).filter(Boolean);
}
const aliases={lat:"latitude",lng:"longitude",zip:"postal_code",postal:"postal_code",phone:"phones_json",phones:"phones_json",service:"services_json",services:"services_json",source:"source_name"};
function fieldName(name){const key=name.trim().toLowerCase().replace(/-/g,"_");return aliases[key]||key;}
function recordPayload(record){
 const out={};
 for(const key of fields){
   const value=record?.[key];
   out[key]=key==="phones_json"||key==="services_json"
     ? (Array.isArray(value)?value:csvList(value))
     : key==="is_published"?Number(value??1):String(value??"");
 }
 return out;
}
function commandPairs(parts){
 const result={};
 for(const token of parts){
   const at=token.indexOf("=");
   if(at<1)throw Error("Use field=value. Put spaces inside values in quotation marks.");
   const key=fieldName(token.slice(0,at));
   let value=token.slice(at+1);
   if(value.startsWith('"')&&value.endsWith('"'))value=value.slice(1,-1);
   if(value.startsWith("'")&&value.endsWith("'"))value=value.slice(1,-1);
   if(!fields.includes(key))throw Error("Unknown field: "+key);
   result[key]=(key==="phones_json"||key==="services_json")?csvList(value):key==="is_published"?Number(value):value;
 }
 return result;
}
function tokenizeCommand(text){
 return (text.match(/(?:[^\\s=]+=(?:"[^"]*"|'[^']*'|[^\\s]+)|"[^"]*"|'[^']*'|[^\\s]+)/g)||[]);
}
async function saveConsoleRecord(input){
 const response=await fetch("/admin/api/directory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||"Save failed.");
 return data;
}
async function runCommand(){
 const parts=tokenizeCommand($("command").value.trim());
 if(!parts.length)return;
 const verb=parts.shift().toLowerCase();
 try{
   if(verb==="help"){
     commandPrint([
       "COMMANDS — type one line and press Enter",
       "",
       "Find:       list Idaho",
       "Inspect:    show 123",
       'Edit:       set 123 phone="+1 208 555 0100"',
       '            set 123 services="Sunday 10:30 AM; Wednesday 7 PM"',
       'Add:        add name="Example Church" city="Sandpoint" state="Idaho" country="United States" latitude=48.2766 longitude=-116.5535',
       "Hide:       hide 123   (keeps the record in admin)",
       "Publish:    publish 123",
       "Remove:     remove 123   (asks before permanent deletion)",
       "",
       "CSV update only:",
       "1. Choose a CSV file and select Update existing only.",
       "2. Preview CSV and review the matched, skipped, and invalid counts.",
       "3. Apply CSV changes and confirm.",
       "Match by ID when available; otherwise exact name + city + country. Unmatched rows are skipped.",
       "You can type 'import update' to preview, then 'import apply' to apply."
     ].join("\\n"));
     return;
   }
   if(verb==="list"||verb==="find"){
     const term=parts.join(" ").toLowerCase();
     const found=records.filter(row=>!term||[row.name,row.city,row.state,row.country,row.pastor,row.contact,row.website].join(" ").toLowerCase().includes(term));
     commandPrint(found.slice(0,100).map(row=>row.id+" | "+row.name+" | "+[row.city,row.state,row.country].filter(Boolean).join(", ")+(row.is_published?" | published":" | draft")).join("\\n")||"No matching listings.");
     return;
   }
   if(verb==="show"){
     const record=byId(parts[0]);
     if(!record)throw Error("No listing with that ID.");
     commandPrint(record);
     return;
   }
   if(verb==="add"){
     const input={...commandPairs(parts)};
     input.kind=input.kind||"church";input.status=input.status||"Self-identified listing";input.is_published=input.is_published??1;
     input.phones_json=input.phones_json||[];input.services_json=input.services_json||[];
     const result=await saveConsoleRecord(input);
     await load();commandPrint("Added listing #"+result.id+".");
     return;
   }
   if(verb==="set"||verb==="update"){
     const id=Number(parts.shift()),record=byId(id);
     if(!record)throw Error("No listing with that ID.");
     if(!Number.isSafeInteger(id)||id<1)throw Error("Enter a valid listing ID.");
     const input={id,...recordPayload(record),...commandPairs(parts)};
     const result=await saveConsoleRecord(input);
     await load();commandPrint("Updated listing #"+result.id+".");
     return;
   }
   if(verb==="hide"||verb==="publish"){
     const id=Number(parts[0]),record=byId(id);
     if(!record)throw Error("No listing with that ID.");
     const result=await saveConsoleRecord({id,...recordPayload(record),is_published:verb==="publish"?1:0});
     await load();commandPrint((verb==="publish"?"Published":"Unpublished")+" listing #"+result.id+".");
     return;
   }
   if(verb==="remove"||verb==="delete"){
     const id=Number(parts[0]),record=byId(id);
     if(!Number.isSafeInteger(id)||id<1||!record)throw Error("Enter an existing listing ID.");
     if(!confirm("Permanently remove "+record.name+" (#"+id+") from the directory?"))return;
     const response=await fetch("/admin/api/directory?id="+encodeURIComponent(id),{method:"DELETE"});
     const data=await response.json();
     if(!response.ok)throw Error(data.error||"Remove failed.");
     await load();commandPrint("Removed listing #"+id+".");
     return;
   }
   if(verb==="import"){
     if(parts[0]?.toLowerCase()==="apply"){await applyCsv();return;}
     const mode=parts[0]?.toLowerCase()==="update"?"update":"upsert";
     await previewCsv(mode);return;
   }
   throw Error("Unknown command. Enter help to see the commands.");
 }catch(error){commandPrint("Error: "+(error instanceof Error?error.message:String(error)));}
}
function parseCsv(text){
 const rows=[];let row=[],cell="",quoted=false;
 text=String(text).replace(/^\\uFEFF/,"");
 for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(quoted){
     if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}
     else if(ch==='"')quoted=false;
     else cell+=ch;
   }else if(ch==='"')quoted=true;
   else if(ch===","){row.push(cell);cell="";}
   else if(ch==="\\n"){row.push(cell);rows.push(row);row=[];cell="";}
   else if(ch!=="\\r")cell+=ch;
 }
 row.push(cell);
 if(row.some(value=>value!=="")||rows.length===0)rows.push(row);
 if(quoted)throw Error("The CSV has an unmatched quotation mark.");
 const headers=rows.shift().map(header=>fieldName(header.replace(/^\\uFEFF/,"").trim()));
 if(!headers.length||!headers.some(header=>header==="name"))throw Error("CSV needs a name column.");
 if(new Set(headers).size!==headers.length)throw Error("CSV has duplicate column names.");
 return rows.filter(values=>values.some(value=>value.trim()!=="")).map(values=>{
   if(values.length!==headers.length)throw Error("CSV row has the wrong number of columns. Check its delimiters and quotes.");
   const result={};
   headers.forEach((header,index)=>{if(fields.includes(header)||header==="id")result[header]=values[index]??"";});
   return result;
 });
}
function csvRecord(row,rowNumber,updateOnly=false){
 const id=String(row.id??"").trim();
 let existing=id?byId(Number(id)):null;
 if(id&&!existing){if(updateOnly)return null;throw Error("Row "+rowNumber+": listing ID "+id+" was not found.");}
 if(!existing&&row.name&&row.city&&row.country){
   const matches=records.filter(item=>item.kind===(row.kind||"church")&&item.name.trim().toLowerCase()===row.name.trim().toLowerCase()&&item.city.trim().toLowerCase()===row.city.trim().toLowerCase()&&item.country.trim().toLowerCase()===row.country.trim().toLowerCase());
   if(matches.length>1)throw Error("Row "+rowNumber+": multiple exact matches; add the listing ID column.");
   if(matches.length===1)existing=matches[0];
 }
 if(updateOnly&&!existing)return null;
 const input=existing?{id:existing.id,...recordPayload(existing)}:{
   kind:"church",name:"",city:"",state:"",country:"",postal_code:"",address:"",latitude:"",longitude:"",status:"Self-identified listing",website:"",pastor:"",assistant_pastor:"",associate_minister:"",contact:"",phones_json:[],email:"",services_json:[],source_name:"",source_url:"",is_published:1
 };
 for(const key of fields){
   if(!Object.prototype.hasOwnProperty.call(row,key))continue;
   const value=row[key];
   if(existing&&(key==="latitude"||key==="longitude")&&String(value).trim()==="")continue;
   input[key]=key==="phones_json"||key==="services_json"?csvList(value):key==="is_published"?Number(String(value).trim()||"1"):value;
 }
 if(!input.name||!input.city||!input.country)throw Error("Row "+rowNumber+": name, city, and country are required.");
 if(!existing&&(input.latitude===""||input.longitude===""))throw Error("Row "+rowNumber+": latitude and longitude are required for new listings.");
 return {input,action:existing?"update":"add",name:input.name};
}
async function previewCsv(mode=$("csv-mode").value){
 csvPlan=[]; $("csv-apply").disabled=true;
 const file=$("csv-file").files?.[0];
 if(!file)throw Error("Choose a CSV file first.");
 if(file.size>5*1024*1024)throw Error("CSV exceeds 5 MiB. Split it into smaller files.");
 csvPlanMode=mode;
 $("csv-mode").value=mode;
 const rows=parseCsv(await file.text());
 if(rows.length>2000)throw Error("CSV exceeds 2,000 records. Split it into smaller files.");
 const plan=[],errors=[];let skipped=0;
 rows.forEach((row,index)=>{try{const item=csvRecord(row,index+2,mode==="update");if(item)plan.push({...item,row:index+2});else skipped++;}catch(error){errors.push(error instanceof Error?error.message:String(error));}});
 csvPlan=plan;
 $("csv-apply").disabled=!plan.length;
 const adds=plan.filter(item=>item.action==="add").length,updates=plan.filter(item=>item.action==="update").length;
 commandPrint("CSV preview ("+(mode==="update"?"update existing only":"add new and update matches")+"): "+adds+" new, "+updates+" updates, "+skipped+" unmatched skipped, "+errors.length+" invalid rows.\\n"+plan.slice(0,40).map(item=>"Row "+item.row+": "+item.action+" — "+item.name).concat(errors.slice(0,40)).join("\\n")+(plan.length>40?"\\n…and "+(plan.length-40)+" more valid rows.":""));
}
async function applyCsv(){
 if(!csvPlan.length)throw Error("Preview a CSV before applying it.");
 if(!confirm(csvPlanMode==="update"?"Apply "+csvPlan.length+" updates to existing listings only? No new listings will be created.":"Apply "+csvPlan.length+" CSV row changes to the live directory?"))return;
 $("csv-apply").disabled=true;
 const errors=[];let saved=0;
 for(const item of csvPlan){
   try{await saveConsoleRecord(item.input);saved++;}
   catch(error){errors.push("Row "+item.row+" ("+item.name+"): "+(error instanceof Error?error.message:String(error)));}
 }
 csvPlan=[];await load();
 commandPrint("CSV import finished. Saved "+saved+" rows; "+errors.length+" failed."+(errors.length?"\\n"+errors.join("\\n"):""));
}
$("run-command").addEventListener("click",runCommand);
$("command").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();runCommand();}});
$("csv-preview").addEventListener("click",()=>previewCsv().catch(error=>commandPrint("Error: "+error.message)));
$("csv-apply").addEventListener("click",()=>applyCsv().catch(error=>commandPrint("Error: "+error.message)));
$("csv-mode").addEventListener("change",()=>{csvPlan=[];$("csv-apply").disabled=true;commandPrint("CSV mode changed. Preview the file again.");});

const queryParams=new URLSearchParams(location.search);
const focusFeedback=Number(queryParams.get("feedback"));
loadFeedback({focus:Number.isSafeInteger(focusFeedback)&&focusFeedback>0?focusFeedback:null})
 .catch(e=>{$("review-status").textContent=e.message;});
load().then(()=>{
 const id=Number(queryParams.get("listing"));
 if(!Number.isSafeInteger(id)||id<1)return;
 const record=records.find(row=>row.id===id);
 if(record)open(record);
 else message("That directory record could not be found.",true);
}).catch(e=>message(e.message,true));
`;

