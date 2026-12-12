// Fixed admin UI served by the Worker only after Access JWT verification.
export const adminHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Solomon’s Porch | Administration</title>
<style>
:root{color-scheme:light dark;font-family:system-ui,sans-serif;background:Canvas;color:CanvasText}*{box-sizing:border-box}body{margin:0}header,main{max-width:1100px;margin:auto;padding:20px}header{border-bottom:1px solid #8885;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}h1,h2{margin:0 0 12px}a{color:LinkText}button,input,textarea,select{font:inherit;border:1px solid #8888;border-radius:7px;padding:10px;background:Field;color:FieldText}button{cursor:pointer}button.primary{background:#235e82;color:white}button:disabled{opacity:.6}label{display:flex;flex-direction:column;gap:5px;font-size:14px}form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:13px;padding:18px;border:1px solid #8885;border-radius:12px;margin:15px 0}form h2,.wide{grid-column:1/-1}.actions{display:flex;flex-wrap:wrap;gap:8px}.toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.toolbar input{flex:1;min-width:180px}table{width:100%;border-collapse:collapse}th,td{padding:10px;text-align:left;border-bottom:1px solid #8885;vertical-align:top}.table-wrap{overflow:auto}#message{white-space:pre-wrap;min-height:1.5em}#message.error{color:#dc2626}small{opacity:.8}textarea{resize:vertical}[hidden]{display:none!important}#review{border:1px solid #8885;border-radius:12px;padding:12px;margin:0 0 18px}#review summary{font-weight:700;cursor:pointer}#feedback-items article{padding:12px 0;border-top:1px solid #8885}#feedback-items p{margin:5px 0;white-space:pre-wrap;overflow-wrap:anywhere}#review-more{margin-top:10px}
</style></head><body>
<header><div><h1>Solomon’s Porch</h1><small>Private site administration</small></div><div class="actions"><a href="/?edit=1">Edit site pages</a><a href="/directory?edit=1">Edit directory page</a><a href="/directory">Public directory</a><a href="/cdn-cgi/access/logout">Sign out</a></div></header>
<main><h2>Church directory</h2><p>Add, edit or unpublish churches and VGR offices. Changes are stored in D1.</p><div id="message" role="status" aria-live="polite"></div>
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
 if(item.notification!=="sent"){
   const retry=button("Retry email",async ()=>{
     retry.disabled=true;
     try{
       await reviewAction({action:"retry-email",id:item.id});
       await loadFeedback();
     }catch(e){$("review-status").textContent=e.message;retry.disabled=false;}
   });
 }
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
