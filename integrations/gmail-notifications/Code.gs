// Solomon's Porch, Bible Studies notifications.
// Install only in the dedicated church Gmail account. Do not deploy as a web app.
// Script Properties are private; this script has no public doGet/doPost endpoint.
const STUDY_BRIDGE_URL = "https://solomonsporchchurch.com/api/study-notifications/gmail-bridge";
const SENDER_DEFAULT = "solomonsporchmessagechurch@gmail.com";

function prepareStudyMail() {
  const props=PropertiesService.getScriptProperties();
  if (!props.getProperty("STUDY_GMAIL_FROM")) props.setProperty("STUDY_GMAIL_FROM",SENDER_DEFAULT);
  sender_(props);
  // Two independent Google UUIDs; never print the secret in the execution log.
  if (!props.getProperty("STUDY_GMAIL_BRIDGE_SECRET")) {
    props.setProperty("STUDY_GMAIL_BRIDGE_SECRET",Utilities.getUuid().replace(/-/g,"")+Utilities.getUuid().replace(/-/g,""));
  }
  console.log("Prepared. Copy the private bridge secret from Project Settings → Script Properties into the Cloudflare Worker secret.");
}
function installStudyMailTrigger() {
  const props=PropertiesService.getScriptProperties();
  const sender=sender_(props);
  // Verify secret and exact church sender with Cloudflare before creating the trigger.
  bridge_(props,sender,{action:"ping"});
  MailApp.getRemainingDailyQuota(); // Authorize send-only MailApp access.
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if(trigger.getHandlerFunction()==="processStudyMail") ScriptApp.deleteTrigger(trigger);
  }
  ScriptApp.newTrigger("processStudyMail").timeBased().everyMinutes(5).create();
  console.log("Installed the five-minute Bible Studies mail trigger.");
}
function processStudyMail() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try {
    const props=PropertiesService.getScriptProperties(),sender=sender_(props);
    bridge_(props,sender,{action:"ping"});
    // The Worker imposes an independent hard daily cap of 80; MailApp also
    // enforces Google's actual remaining quota. No paid service is requested.
    for(let i=0;i<4&&MailApp.getRemainingDailyQuota()>0;i++) {
      const response=bridge_(props,sender,{action:"claim"});
      const job=response.job;
      if(!job)break;
      let status="unknown";
      try {
        // Exactly one confirmed recipient per claimed announcement; the Worker
        // also supplies a double-opt-in confirmation where appropriate.
        if(typeof job.to!=="string" || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z0-9-]+$/i.test(job.to) || typeof job.subject!=="string" || typeof job.text!=="string" || typeof job.html!=="string") {
          status="failed";
        } else {
          MailApp.sendEmail({to:job.to,subject:job.subject,body:job.text,htmlBody:job.html,name:"Solomon’s Porch"});
          status="accepted";
        }
      } catch (error) {
        // An ambiguous failure is not resent: never log recipient data.
        console.warn("MailApp could not confirm acceptance of a message.");
      }
      // An acknowledgement failure must not cause another send. The queue marks
      // stale claims unknown; it never automatically replays a claimed email.
      bridge_(props,sender,{action:"ack",id:job.id,claimToken:job.claimToken,status});
    }
  } finally {lock.releaseLock();}
}
function sender_(props) {
  const configured=(props.getProperty("STUDY_GMAIL_FROM")||"").trim().toLowerCase();
  const actual=(Session.getEffectiveUser().getEmail()||"").toLowerCase();
  if(!configured||!/@gmail\.com$/.test(configured)||actual!==configured) {
    throw new Error("Sign in to the dedicated church Gmail account. Set STUDY_GMAIL_FROM to its exact address in Script Properties, then retry.");
  }
  return configured;
}
function bridge_(props,sender,data) {
  const secret=props.getProperty("STUDY_GMAIL_BRIDGE_SECRET")||"";
  if(!/^[A-Za-z0-9_-]{43,128}$/.test(secret))throw new Error("Prepare the private bridge secret first.");
  const res=UrlFetchApp.fetch(STUDY_BRIDGE_URL,{
    method:"post",contentType:"application/json",headers:{Authorization:"Bearer "+secret},
    payload:JSON.stringify(Object.assign({},data,{sender})),muteHttpExceptions:true,followRedirects:false
  });
  if(res.getResponseCode()!==200)throw new Error("Church mail bridge returned status "+res.getResponseCode()+". Check the Worker secret and sender settings.");
  return JSON.parse(res.getContentText());
}
