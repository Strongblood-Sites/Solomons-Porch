import { ArrowLeft, Briefcase } from "lucide-react";

// A short array of office names drives the repeated cards near the bottom.
// `.map` is like a Python list comprehension or a C++ loop that builds output.
const offices = ["Pastor", "Assistant Pastor", "Deacon", "Trustee", "Secretary-Treasurer"];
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
        <p className="eyebrow">Leadership & service</p>
        <h1>Our Team</h1>
        <p>
          Those who minister and serve the local fellowship, together with the offices established
          for the church.
        </p>
      </section>
      <section className="team-section">
        <p className="section-number">Current ministry</p>
        <div className="team-grid current">
          <a className="team-card" href="/team/eagle-wohali">
            <div className="portrait-placeholder team-photo">
              <img
                src="/eagle-junior-wohali.jpeg"
                alt="Eagle Wohali Jr. preaching at Solomon’s Porch"
              />
            </div>
            <div>
              <h2>Eagle Wohali Jr.</h2>
              <p>Minister</p>
              <span>Read biography →</span>
            </div>
          </a>
          <a className="team-card" href="/team/job-wohali">
            <div className="portrait-placeholder team-photo job-photo">
              <img src="/job-wohali.jpeg" alt="Job Wohali preaching at Solomon’s Porch" />
            </div>
            <div>
              <h2>Job Wohali</h2>
              <p>Minister</p>
              <span>Read biography →</span>
            </div>
          </a>
        </div>
      </section>
      <section className="team-section offices">
        <p className="section-number">Church offices</p>
        <h2>Positions of service</h2>
        <div className="office-grid">
          {offices.map((o) => (
            <article key={o}>
              <Briefcase />
              <div>
                <h3>{o}</h3>
                <p>Vacant</p>
              </div>
            </article>
          ))}
        </div>
        <p className="office-note">
          These positions are shown now so the page is ready to reflect future appointments.
        </p>
      </section>
    </main>
  );
}
