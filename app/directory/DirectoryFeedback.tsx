"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { churchAffirmation, directoryBeliefs, feedbackEndpoint } from "./feedback";

export type FeedbackForm = { kind: "submission" } | { kind: "report"; id: number; name: string };

const fields = [
  { name: "name", label: "Church name", max: 200, required: true },
  { name: "city", label: "City or locality", max: 120, required: true },
  { name: "country", label: "Country", max: 120, required: true },
  { name: "state", label: "State or province", max: 120 },
  { name: "postal_code", label: "Postal code", max: 35 },
  { name: "address", label: "Public meeting address", max: 300 },
  { name: "pastor", label: "Pastor", max: 150 },
  { name: "contact", label: "Public contact name", max: 150 },
  { name: "website", label: "Church website", max: 2000, type: "url" },
  { name: "email", label: "Public church email", max: 254, type: "email" },
  { name: "phone", label: "Public church phone", max: 100, type: "tel" },
  { name: "submitter_email", label: "Your email (for questions, kept private)", max: 254, type: "email" },
] as const;

function Required() {
  return <span className="feedback-required" aria-hidden="true">*</span>;
}

export default function DirectoryFeedback({ request, close }: { request: FeedbackForm; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const report = request.kind === "report" ? request : null;

  useEffect(() => {
    const element = dialog.current;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    return () => {
      element?.close();
      previousFocus.current?.focus();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    if (!report && !["website", "email", "phone"].some(field => String(values.get(field) ?? "").trim())) {
      setError("Enter a church website, email, or phone number.");
      event.currentTarget.querySelector<HTMLInputElement>('[name="website"]')?.focus();
      return;
    }
    setError("");
    setBusy(true);
    try {
      const response = await fetch(feedbackEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(values),
          kind: request.kind,
          listing_id: report?.id,
          affirmation: values.has("affirmation"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit. Please try again.");
      setSent(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="feedback-dialog"
      aria-labelledby="feedback-title"
      onCancel={event => { event.preventDefault(); if (!busy) close(); }}
    >
      <div className="feedback-dialog-heading">
        <h2 id="feedback-title">{report ? "Report listing" : "Submit a church"}</h2>
        <button type="button" aria-label="Close form" className="feedback-close" disabled={busy} onClick={close}>
          <X size={20} />
        </button>
      </div>
      {sent ? (
        <div>
          <p role="status">{report ? "Thank you. Your report was received." : "Thank you. Your church is pending review."}</p>
          <button type="button" className="button button-gold" onClick={close}>Done</button>
        </div>
      ) : (
        <form onSubmit={submit} className="feedback-form">
          <div className="feedback-hidden" aria-hidden="true">
            <label>Leave this field blank<input name="extra" tabIndex={-1} autoComplete="off" /></label>
          </div>
          {report ? (
            <>
              <p className="feedback-wide">{report.name}</p>
              <div className="feedback-wide feedback-report-fields">
                <label htmlFor="feedback-reason">
                  <span>Why are you reporting this church? <Required /></span>
                </label>
                <p id="feedback-reason-help">
                  Please include your reasons you believe it should be taken down (i.e. does not believe the Message, holds to strange doctrines). We do not want to judge anyone but also do not want to endorse things we do not believe in.
                </p>
                <p>{directoryBeliefs}</p>
                <p>
                  We believe these Doctrines, and (to the best of our knowledge), so do the churches listed in our directory. If your church is listed in this directory but does not ascribe to our Doctrines, please include that in your report and we will remove the church from our directory if you so desire.
                </p>
                <textarea
                  id="feedback-reason"
                  name="reason"
                  rows={5}
                  required
                  maxLength={2000}
                  aria-describedby="feedback-reason-help"
                />
              </div>
            </>
          ) : (
            <>
              <p className="feedback-wide" id="feedback-contact-help">
                Provide at least one public church contact <Required /> (website, email, or phone). We review each submission before listing it.
              </p>
              {fields.map(field => (
                <label key={field.name}>
                  <span>{field.label} {"required" in field && <Required />}</span>
                  <input
                    name={field.name}
                    type={"type" in field ? field.type : "text"}
                    maxLength={field.max}
                    required={"required" in field}
                    aria-describedby={["website", "email", "phone"].includes(field.name) ? "feedback-contact-help" : undefined}
                  />
                </label>
              ))}
              <label className="feedback-wide">
                <span>Service times (one per line)</span>
                <textarea name="services" rows={3} maxLength={2000} />
              </label>
              <p className="feedback-wide">{directoryBeliefs}</p>
              <label className="feedback-wide feedback-affirmation">
                <input name="affirmation" type="checkbox" required />
                <span>{churchAffirmation} <Required /></span>
              </label>
            </>
          )}
          {error && <p className="feedback-wide feedback-error" role="alert">{error}</p>}
          <div className="feedback-wide">
            <button type="submit" className="button button-gold" disabled={busy}>
              {busy ? "Sending…" : report ? "Send report" : "Submit for approval"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
