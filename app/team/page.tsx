import { EditableText } from "../site-editor/SiteContent";
import { ArrowLeft, Briefcase } from "lucide-react";

// A short array of office names drives the repeated cards near the bottom.
// `.map` is like a Python list comprehension or a C++ loop that builds output.
const offices = [["team.pastor","team.pastorStatus"],["team.assistantPastor","team.assistantPastorStatus"],["team.deacon","team.deaconStatus"],["team.trustee","team.trusteeStatus"],["team.secretaryTreasurer","team.secretaryTreasurerStatus"]] as const;
export default function Team() {
  return (
    <main className="inner-page">
      <header className="directory-header">
        <a href="/" className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Our Team</small>
          </span>
        </a>
        <a href="/">
          <ArrowLeft size={16} /> Church home
        </a>
      </header>
      <section className="inner-hero">
        <p className="eyebrow"><EditableText field="team.eyebrow" /></p>
        <h1><EditableText field="team.title" /></h1>
        <p><EditableText field="team.intro" /></p>
      </section>
      <section className="team-section">
        <p className="section-number"><EditableText field="team.ministryLabel" /></p>
        <div className="team-grid current">
          <a className="team-card" href="/team/eagle-wohali">
            <div className="portrait-placeholder team-photo">
              <img
                src="/eagle-junior-wohali.jpeg"
                alt="Eagle Wohali Jr. preaching at Solomon’s Porch"
              />
            </div>
            <div>
              <h2><EditableText field="team.eagleName" /></h2>
              <p><EditableText field="team.eagleRole" /></p>
              <span>Read biography →</span>
            </div>
          </a>
          <a className="team-card" href="/team/job-wohali">
            <div className="portrait-placeholder team-photo job-photo">
              <img src="/job-wohali.jpeg" alt="Job Wohali preaching at Solomon’s Porch" />
            </div>
            <div>
              <h2><EditableText field="team.jobName" /></h2>
              <p><EditableText field="team.jobRole" /></p>
              <span>Read biography →</span>
            </div>
          </a>
        </div>
      </section>
      <section className="team-section offices">
        <p className="section-number"><EditableText field="team.officesLabel" /></p>
        <h2><EditableText field="team.officesTitle" /></h2>
        <div className="office-grid">
          {offices.map(([name, status]) => (
            <article key={name}>
              <Briefcase />
              <div>
                <h3><EditableText field={name} /></h3>
                <p><EditableText field={status} /></p>
              </div>
            </article>
          ))}
        </div>
        <p className="office-note"><EditableText field="team.officesNote" /></p>
      </section>
    </main>
  );
}
