"use client";

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  contentFields,
  editorEndpoint,
  editorPages,
  maxFieldLength,
  type ContentField,
  type ContentState,
  type SiteContent,
} from "./content";

type EditorActions = {
  preview: boolean;
  togglePreview: () => void;
  canSaveDraft: boolean;
  canPublish: boolean;
  save: (action: "save" | "publish") => Promise<void>;
};

type EditorContext = {
  values: SiteContent;
  actions?: EditorActions;
  status?: string;
  failed?: boolean;
  editing?: boolean;
  busy?: boolean;
  update?: (field: ContentField, value: string) => void;
};

const ContentContext = createContext<EditorContext>({ values: {} });

export function useSiteEditMode() {
  return useContext(ContentContext).editing === true;
}

export function useSiteEditorActive() {
  return useContext(ContentContext).actions !== undefined;
}

function SiteEditorButtons() {
  const { actions } = useContext(ContentContext);
  if (!actions) return null;

  return (
    <div className="site-editor-actions">
      <button type="button" aria-pressed={actions.preview} onClick={actions.togglePreview}>
        {actions.preview ? "Resume editing" : "Preview"}
      </button>
      <button type="button" disabled={!actions.canSaveDraft} onClick={() => void actions.save("save")}>
        Save draft
      </button>
      <button
        className="site-editor-publish"
        type="button"
        disabled={!actions.canPublish}
        onClick={() => void actions.save("publish")}
      >
        Publish site changes
      </button>
    </div>
  );
}

function SiteEditorStatus() {
  const { status, failed } = useContext(ContentContext);
  return (
    <p className={failed ? "site-editor-error" : undefined} role="status" aria-live="polite">
      {status}
    </p>
  );
}

export function SiteEditorPopupTools() {
  if (!useSiteEditorActive()) return null;
  return (
    <aside className="site-editor-bar site-editor-bar--popup" aria-label="Popup site editor">
      <SiteEditorButtons />
      <SiteEditorStatus />
    </aside>
  );
}

async function contentRequest(options?: RequestInit): Promise<ContentState> {
  const response = await fetch(editorEndpoint, { cache: "no-store", ...options });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Open Site administration to sign in, then return to the editor.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "The editor could not reach the server.");
  return result;
}

export function SiteContentProvider({
  children,
  published,
}: {
  children: ReactNode;
  published: SiteContent;
}) {
  const [path, setPath] = useState<string | null>(null);
  const [state, setState] = useState<ContentState | null>(null);
  const [working, setWorking] = useState<SiteContent | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const dirty = working !== null && working !== (state?.draft ?? state?.published);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit") !== "1") return;
    const current = window.location.pathname.replace(/\/$/, "") || "/";
    if (!editorPages.some(([route]) => route === current)) return;
    setPath(current);
    const controller = new AbortController();
    contentRequest({ signal: controller.signal }).then(
      (data) => {
        if (controller.signal.aborted) return;
        setState(data);
        setWorking(data.draft ?? data.published);
      },
      (error: Error) => {
        if (controller.signal.aborted) return;
        setNotice(error.message);
        setFailed(true);
      },
    );
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(field: ContentField, value: string) {
    setWorking((current) =>
      current && (current[field] ?? contentFields[field][0]) !== value
        ? { ...current, [field]: value }
        : current,
    );
  }

  async function save(action: "save" | "publish") {
    if (!state || !working || busy) return;
    setBusy(true);
    setNotice("");
    setFailed(false);
    try {
      const result = await contentRequest({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, revision: state.revision, values: working }),
      });
      setState(result);
      setWorking(result.draft ?? result.published);
      setNotice(action === "save" ? "Draft saved." : "Changes published.");
    } catch (error) {
      setFailed(true);
      setNotice(error instanceof Error ? error.message : "The changes could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const status = busy ? "Saving…" : failed ? notice : dirty ? "Unsaved changes." :
    notice || (state ? state.draft ? "Showing saved draft." : "Click outlined text to edit." : "Opening editor…");
  const actions = state ? {
    preview,
    togglePreview: () => setPreview(current => !current),
    canSaveDraft: !busy && dirty,
    canPublish: !busy && (dirty || state.draft !== null),
    save,
  } : undefined;

  return (
    <ContentContext.Provider
      value={{ values: working ?? published, editing: !!state && !preview, busy, update, actions, status, failed }}
    >
      {path && (
        <aside className="site-editor-bar" aria-label="Site editor">
          <div className="site-editor-tools">
            <strong>Site Editor</strong>
            <label className="site-editor-page">
              <span>Page</span>
              <select
                value={path}
                onChange={(event) => {
                  const select = event.currentTarget;
                  const next = select.value;
                  select.value = path;
                  window.location.assign(next + "?edit=1");
                }}
              >
                {editorPages.map(([url, label]) => <option key={url} value={url}>{label}</option>)}
              </select>
            </label>
            <SiteEditorButtons />
            <a href="/admin">Site administration</a>
            <a href={path}>Exit editor</a>
          </div>
          <SiteEditorStatus />
        </aside>
      )}
      {children}
    </ContentContext.Provider>
  );
}

export function EditableText({ field }: { field: ContentField }) {
  const { values, editing, busy, update } = useContext(ContentContext);
  const [fallback, label] = contentFields[field];
  const value = values[field] ?? fallback;
  const target = useRef<HTMLSpanElement>(null);
  const multiline = fallback.length > 72 || fallback.includes("\n");

  useLayoutEffect(() => {
    const element = target.current;
    if (element && element !== document.activeElement) element.textContent = value;
  }, [editing, value]);

  if (!editing) {
    return value.includes("\n") ? value.split("\n").map((line, index) => (
      <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>
    )) : value;
  }

  return (
    <span
      ref={target}
      className="site-editor-text"
      contentEditable={busy ? false : "plaintext-only"}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline}
      aria-readonly={busy || undefined}
      tabIndex={busy ? -1 : 0}
      onClick={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!multiline && event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onInput={(event) => {
        const element = event.currentTarget;
        const text = element.innerText.replace(/\r/g, "");
        const cleaned = (multiline ? text : text.replace(/\n+/g, " ")).slice(0, maxFieldLength);
        if (text !== cleaned) element.textContent = cleaned;
        update?.(field, cleaned);
      }}
    />
  );
}
