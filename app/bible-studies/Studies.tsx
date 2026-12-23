"use client";

import { useEffect, useMemo, useState } from "react";
import StudySubscriptions from "./StudySubscriptions";

import type { PublicStudy as Study } from "../../worker/study-reader";
function dateLabel(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Los_Angeles" });
}
export default function Studies({ slug, initialStudies, initialStudy }: { slug?: string; initialStudies?: Study[] | null; initialStudy?: Study | null }) {
  const [studies, setStudies] = useState<Study[]>(initialStudies ?? []);
  const [study, setStudy] = useState<Study | null>(initialStudy ?? null);
  const [status, setStatus] = useState(initialStudies || initialStudy ? "ready" : "loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [retry, setRetry] = useState(0);
  const [searchResults,setSearchResults] = useState<Study[] | null>(null);
  const [searching,setSearching] = useState(false);
  const [searchError,setSearchError] = useState(false);
  const [copyStatus,setCopyStatus] = useState("Copy study link");
  useEffect(() => {
    if (!retry && (initialStudies || initialStudy)) return;
    const controller = new AbortController();
    setStatus("loading");
    fetch("/api/bible-studies" + (slug ? "?slug=" + encodeURIComponent(slug) : ""), { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (response.status === 404) { setStatus("not-found"); return; }
        if (!response.ok) throw Error("Unable to load studies");
        const data = await response.json();
        if (slug) { setStudy(data.study); document.title = data.study.title + " | Solomon’s Porch"; }
        else setStudies(data.studies);
        setStatus("ready");
      })
      .catch(error => { if (error.name !== "AbortError") setStatus("error"); });
    return () => controller.abort();
  }, [slug, retry, initialStudies, initialStudy]);
  useEffect(() => {
    if (slug||!query.trim()) {setSearchResults(null);setSearching(false);setSearchError(false);return;}
    const controller=new AbortController();
    setSearching(true);setSearchError(false);setSearchResults(null);
    const timer=setTimeout(async()=>{
      try{
        const response=await fetch("/api/bible-studies?q="+encodeURIComponent(query.trim()),{cache:"no-store",signal:controller.signal});
        if(!response.ok)throw Error("Search unavailable");
        const result=await response.json();setSearchResults(result.studies);
      }catch(e){if(!controller.signal.aborted)setSearchError(true);}
      finally{if(!controller.signal.aborted)setSearching(false);}
    },300);
    return()=>{clearTimeout(timer);controller.abort();};
  },[slug,query]);
  const categories = useMemo(() => [...new Set(studies.map(s => s.category).filter(Boolean))].sort(), [studies]);
  const filtered = (searchResults ?? studies.filter(s => [s.title,s.author,s.category,s.summary].join(" ").toLowerCase().includes(query.toLowerCase().trim()))).filter(s=>!category||s.category===category);
  const date = (s: Study) => [s.author, dateLabel(s.date),s.readMinutes?s.readMinutes+" min read":""].filter(Boolean).join(" · ");
  return (
    <main className="inner-page bible-studies-page">
      {!slug && <section className="inner-hero studies-hero">
        <p className="eyebrow">Solomon’s Porch</p>
        <h1>Bible Studies</h1>
        <p>Study the Scriptures with us.</p>
      </section>}
      <section className="studies-content">
        {slug && <a className="studies-back" href="/bible-studies">← All Bible Studies</a>}
        {status === "loading" && <p role="status">Loading Bible Studies…</p>}
        {status === "error" && <div role="alert"><p>Bible Studies is temporarily unavailable.</p><button className="studies-button" onClick={() => setRetry(n => n + 1)}>Try again</button></div>}
        {status === "not-found" && <div><h1>Study not found</h1><p>This study may have been removed or is not yet published.</p></div>}
        {status === "ready" && !slug && <>
          {studies.length ? <>
            <div className="studies-filters">
              <label>Search studies<input type="search" placeholder="Search titles, authors, and article text" maxLength={160} value={query} onChange={e => setQuery(e.target.value)} /></label>
              <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
            </div>
            {searching&&<p role="status" className="study-meta">Searching article text…</p>}
            {searchError&&<p role="status" className="study-meta">Full-text search is unavailable. Showing matching titles and descriptions.</p>}
            <div className="studies-list">
              {filtered.map(s => <article key={s.slug} className="study-card">
                {s.category && <p className="study-category">{s.category}</p>}
                <h2><a href={"/bible-studies/" + s.slug}>{s.title}</a></h2>
                {date(s) && <p className="study-meta">{date(s)}</p>}
                {s.summary && <p className="study-description">{s.summary}</p>}
                <a className="study-read" href={"/bible-studies/" + s.slug}>Read study →</a>
              </article>)}
            </div>
            {!searching&&!filtered.length && <p>No studies match your search.</p>}
          </> : <div className="studies-empty"><h2>No published studies yet</h2><p>Bible studies will appear here as they are published.</p></div>}
        </>}
        {status === "ready" && study && slug && <article className="study-article">
          <header className="study-article-header">
            {study.category && <p className="study-category">{study.category}</p>}
            <h1>{study.title}</h1>
            {date(study) && <p className="study-meta">{date(study)}</p>}
            {study.summary && <p className="study-abstract">{study.summary}</p>}
            <div className="study-actions">
              <button className="studies-button study-print" onClick={() => window.print()}>Print study</button>
              <button className="studies-button study-print" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.href);setCopyStatus("Link copied")}catch{setCopyStatus("Unable to copy link")}}}>{copyStatus}</button>
            </div>
          </header>
          {!!study.headings?.length && <nav className="study-toc" aria-label="Table of contents"><h2>Contents</h2><ul>{study.headings.map(h => <li key={h.id} style={{ marginInlineStart: Math.min(h.level - 1, 4) * 12 }}><a href={"#" + h.id}>{h.label}</a></li>)}</ul></nav>}
          {/* HTML is generated by the Worker from a closed, validated document tree.
              Neither the editor's raw HTML nor arbitrary attributes are persisted. */}
          <div className="public-study-body" dangerouslySetInnerHTML={{ __html: study.html ?? "" }} />
        </article>}
        {status === "ready" && <StudySubscriptions />}
      </section>
    </main>
  );
}
