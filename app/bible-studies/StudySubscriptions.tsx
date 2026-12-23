"use client";
import { useEffect, useState } from "react";

const endpoint = "/api/study-notifications";
type Capabilities = { pushPublicKey: string; emailEnabled: boolean };
function keyBytes(value: string) {
  const padded = (value + "=".repeat((4 - value.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}
async function send(body: object) {
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Unable to update your subscription.");
  return data;
}
export default function StudySubscriptions() {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [pushStatus, setPushStatus] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [supported, setSupported] = useState(false);
  const [iosInstall, setIosInstall] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    setIosInstall(appleMobile && !standalone);
    const canPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(canPush);
    if (canPush) navigator.serviceWorker.getRegistration("/").then(async reg => {
      if (reg?.active?.scriptURL.endsWith("/study-notifications-sw.js")) {
        const sub=await reg.pushManager.getSubscription();
        if (sub) setSubscribed((await send({action:"push-status",subscription:sub.toJSON()})).active===true);
      }
    }).catch(() => {});
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async res => {
      if (!res.ok) throw Error();
      setCapabilities(await res.json());
    }).catch(() => { if (!controller.signal.aborted) setPushStatus("Subscriptions are temporarily unavailable. Please try again later."); });
    return () => controller.abort();
  }, []);
  async function togglePush() {
    if (!capabilities || !supported || pushBusy) return;
    setPushBusy(true); setPushStatus("");
    try {
      if (subscribed) {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await send({ action: "remove-push", subscription: sub.toJSON() });
          await sub.unsubscribe();
        }
        setSubscribed(false); setPushStatus("Device notifications turned off.");
      } else {
        // Ask permission directly from a user's button press; never on page load.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") { setPushStatus("Notifications weren't enabled. You can change this in your browser settings."); return; }
        const existing = await navigator.serviceWorker.getRegistration("/");
        if (existing?.active && !existing.active.scriptURL.endsWith("/study-notifications-sw.js")) throw Error("This device has another website service worker. Please use email or try another browser.");
        const reg = await navigator.serviceWorker.register("/study-notifications-sw.js", { scope: "/" });
        const ready = reg.active ? reg : await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_, reject) => setTimeout(() => reject(Error("Notifications are still starting. Please try again.")), 10000)),
        ]);
        const old = await ready.pushManager.getSubscription();
        const sub = old || await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(capabilities.pushPublicKey) });
        await send({ action: "push", subscription: sub.toJSON() });
        setSubscribed(true); setPushStatus("Device notifications enabled.");
      }
    } catch (err) { setPushStatus(err instanceof Error ? err.message : "Unable to update device notifications."); }
    finally { setPushBusy(false); }
  }
  async function subscribeEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailBusy(true);setEmailStatus("");
    try { const result = await send({action:"email",email:email.trim()});setEmailStatus(result.message);setEmail(""); }
    catch(err) { setEmailStatus(err instanceof Error?err.message:"Email signup is temporarily unavailable."); }
    finally { setEmailBusy(false); }
  }
  return <aside className="study-subscriptions" aria-labelledby="study-subscription-heading">
    <h2 id="study-subscription-heading">New study notifications</h2>
    <p>Get notified when a new Bible study is published. Subscribe by email, on your device, or both.</p>
    <div className="study-subscription-options">
      <form onSubmit={subscribeEmail}>
        <label htmlFor={capabilities?.emailEnabled?"study-email":undefined}>Email updates</label>
        {capabilities?.emailEnabled ? <>
          <div className="study-subscription-form"><input id="study-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@example.com"/>
          <button className="studies-button" type="submit" disabled={emailBusy}>{emailBusy?"Submitting…":"Subscribe"}</button></div>
          <small>Confirm your address by email. Unsubscribe any time.</small>
        </> : <small>{capabilities?"Email signup is not available yet.":"Checking email availability…"}</small>}
        {emailStatus&&<p role="status" className="study-subscription-status">{emailStatus}</p>}
      </form>
      <div>
        <label htmlFor="study-push-button">Device notifications</label>
        {iosInstall ? <small>On iPhone or iPad, open this page in Safari, choose Share → Add to Home Screen, then open the new icon to enable notifications.</small>
         : supported ? <button id="study-push-button" className="studies-button" type="button" disabled={!capabilities||pushBusy} onClick={togglePush}>{pushBusy?"Please wait…":subscribed?"Turn off device notifications":"Enable device notifications"}</button>
         : <small>This browser does not support device notifications. You can subscribe by email instead.</small>}
        {pushStatus&&<p role="status" className="study-subscription-status">{pushStatus}</p>}
      </div>
    </div>
  </aside>;
}
