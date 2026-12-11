import { EditableText } from "./site-editor/SiteContent";
import { BookOpen, CalendarDays, Clock3, Info, MapPin, Mic2, Search } from "lucide-react";
import YouTubeRibbon from "./YouTubeRibbon";

// The home page is mostly static content written in JSX (HTML-like syntax in
// TypeScript). Each <section> below is one visible block of the page.
export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="Solomon’s Porch home">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Inland Northwest, USA</small>
          </span>
        </a>
        <nav aria-label="Primary navigation">
          <a href="#about">About</a>
          <a href="/team">Our Team</a>
          <a href="/sermons">Sermons</a>
          <a href="/resources">Resources</a>
          <a href="/directory">Church Directory</a>
        </nav>
        <a className="nav-visit" href="#visit">
          Plan a visit
        </a>
      </header>
      <YouTubeRibbon />
      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow"><EditableText field="home.eyebrow" /></p>
          <h1><EditableText field="home.title" /></h1>
          <p className="hero-lede"><EditableText field="home.intro" /></p>
          <div className="hero-actions">
            <a className="button button-gold" href="#visit">
              Join us Sunday
            </a>
            <a className="text-link" href="#about">
              What we believe <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
        <aside className="service-card" aria-label="Weekly services">
          <div className="card-kicker">
            <CalendarDays size={18} /> Weekly gatherings
          </div>
          <div className="service-row">
            <div>
              <strong><EditableText field="services.sundayName" /></strong>
              <span><EditableText field="home.everySunday" /></span>
            </div>
            <time><EditableText field="services.sundayTime" /></time>
          </div>
          <div className="service-row">
            <div>
              <strong><EditableText field="services.wednesdayName" /></strong>
              <span><EditableText field="home.everyWednesday" /></span>
            </div>
            <time><EditableText field="services.wednesdayTime" /></time>
          </div>
          <div className="service-location">
            <MapPin size={17} /> Inland Northwest, USA
            <br />
            <span><EditableText field="home.locationPrompt" />{" "}</span>
            <a href="tel:+12089200990">208-920-0990</a>
          </div>
        </aside>
      </section>
      <section className="scripture-band" aria-label="Scripture">
        <span><EditableText field="home.scripture" /></span>
        <cite><EditableText field="home.scriptureReference" /></cite>
      </section>
      <section className="split-section about-section" id="about">
        <div>
          <p className="section-number"><EditableText field="home.aboutLabel" /></p>
          <blockquote>
            <EditableText field="home.aboutScripture" /><cite><EditableText field="home.aboutReference" /></cite>
          </blockquote>
        </div>
        <div className="prose about-prose">
          <p><EditableText field="home.beliefsChurch" /></p>
          <p><EditableText field="home.beliefsScripture" /></p>
          <p><EditableText field="home.beliefsFaith" /></p>
          <p><EditableText field="home.beliefsMessage" /></p>
          <p>
            <EditableText field="home.resourcesLead" />{" "}
            <a href="/resources">click here</a>.
          </p>
        </div>
      </section>
      <section className="services-section" id="services">
        <p className="section-number light"><EditableText field="home.servicesLabel" /></p>
        <div className="section-heading-row">
          <h2>
            <EditableText field="home.servicesTitle" />
          </h2>
          <p><EditableText field="home.servicesIntro" /></p>
        </div>
        <div className="service-grid">
          <article>
            <span className="service-icon">
              <BookOpen />
            </span>
            <p>Sunday ·{" "}<EditableText field="services.sundayTime" /></p>
            <h3><EditableText field="services.sundayName" /></h3>
            <p><EditableText field="home.sundayDescription" /></p>
          </article>
          <article>
            <span className="service-icon">
              <Mic2 />
            </span>
            <p>Wednesday ·{" "}<EditableText field="services.wednesdayTime" /></p>
            <h3><EditableText field="services.wednesdayName" /></h3>
            <p><EditableText field="home.wednesdayDescription" /></p>
          </article>
        </div>
      </section>
      <section className="leadership" id="leadership">
        <div>
          <p className="section-number"><EditableText field="home.ministryLabel" /></p>
          <h2>
            <EditableText field="home.ministryTitle" />
          </h2>
          <p><EditableText field="home.ministryIntro" /></p>
          <a className="inline-arrow" href="/team">
            Meet our team →
          </a>
        </div>
        <div className="leader-list">
          <a href="/team/eagle-wohali">
            <span>EW</span>
            <div>
              <h3><EditableText field="team.eagleName" /></h3>
              <p>Minister · View profile →</p>
            </div>
          </a>
          <a href="/team/job-wohali">
            <span>JW</span>
            <div>
              <h3><EditableText field="team.jobName" /></h3>
              <p>Minister · View profile →</p>
            </div>
          </a>
        </div>
      </section>
      <section className="directory-callout">
        <div className="globe-mark" aria-hidden="true">
          <Search />
          <i></i>
          <b></b>
        </div>
        <div>
          <p className="section-number light"><EditableText field="home.directoryLabel" /></p>
          <h2>
            <EditableText field="home.directoryTitle" />
          </h2>
          <p><EditableText field="home.directoryIntro" /></p>
          <a className="button button-gold" href="/directory">
            Explore the directory
          </a>
        </div>
        <div className="trust-note">
          <Info />
          <p>
            <strong><EditableText field="home.directoryNoticeTitle" /></strong>
            <br /><EditableText field="home.directoryNotice" />
          </p>
        </div>
      </section>
      <section className="visit" id="visit">
        <div>
          <p className="section-number"><EditableText field="home.visitLabel" /></p>
          <h2>
            <EditableText field="home.visitTitle" />
          </h2>
        </div>
        <div className="visit-details">
          <p>
            <Clock3 />
            <span>
              <strong><EditableText field="services.sundayName" /></strong>
              <br />
              <EditableText field="services.sundayTime" />{" "}every Sunday
            </span>
          </p>
          <p>
            <Mic2 />
            <span>
              <strong><EditableText field="services.wednesdayName" /></strong>
              <br />
              <EditableText field="services.wednesdayTime" />{" "}every Wednesday
            </span>
          </p>
          <p>
            <MapPin />
            <span>
              <strong>Inland Northwest, USA</strong>
              <br />
              For location details, call or text <a href="tel:+12089200990">208-920-0990</a>
            </span>
          </p>
          <a className="button button-dark" href="tel:+12089200990">
            Call or text for location details
          </a>
        </div>
      </section>
      <footer>
        <div className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="" />
          <span>
            Solomon’s Porch <small>Inland Northwest, USA</small>
          </span>
        </div>
        <p>
          Inland Northwest, USA
          <br />
          <a href="tel:+12089200990">Call or text 208-920-0990 for location details</a>
        </p>
        <p>
          Sunday{" "}<EditableText field="services.sundayTime" />
          <br />
          Wednesday{" "}<EditableText field="services.wednesdayTime" />
        </p>
      </footer>
    </main>
  );
}
