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
          <p className="eyebrow">A Bible-believing church serving the Inland Northwest, USA</p>
          <h1>Solomon&apos;s Porch</h1>
          <p className="hero-lede">
            Come join us as we gather for singing, good old-fashioned Gospel preaching, and prayer.
            Visitors welcome.
          </p>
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
              <strong>Sunday Service</strong>
              <span>Every Sunday</span>
            </div>
            <time>11:00 AM</time>
          </div>
          <div className="service-row">
            <div>
              <strong>Tape Service</strong>
              <span>Every Wednesday</span>
            </div>
            <time>6:30 PM</time>
          </div>
          <div className="service-location">
            <MapPin size={17} /> Inland Northwest, USA
            <br />
            <span>For location details, call or text </span>
            <a href="tel:+12089200990">208-920-0990</a>
          </div>
        </aside>
      </section>
      <section className="scripture-band" aria-label="Scripture">
        <span>
          “And they continued stedfastly in the apostles&apos; doctrine and fellowship...”
        </span>
        <cite>Acts 2:42 · KJV</cite>
      </section>
      <section className="split-section about-section" id="about">
        <div>
          <p className="section-number">01 · About us</p>
          <blockquote>
            “And by the hands of the apostles were many signs and wonders wrought among the people;
            (and they were all with one accord in Solomon&apos;s porch.”<cite>Acts 5:12</cite>
          </blockquote>
        </div>
        <div className="prose about-prose">
          <p>
            Solomon’s Porch is a non-denominational Christian church. We have no creed but Christ,
            no law but Love, and no book but the Bible (Proverbs 30:6, Revelation 22:18-19).
          </p>
          <p>
            We believe that the Word of God is the Absolute and that “All scripture is given by
            inspiration of God, and is profitable for doctrine, for reproof, for correction, for
            instruction in righteousness:” (2 Timothy 3:16).
          </p>
          <p>
            We believe in the Apostolic “Faith which was once delivered unto the saints” (Jude 3) as
            the Word of God is unchanging (Malachi 3:6, Hebrews 13:8, John 1:1, 14, Galatians 1:6-9,
            1 Timothy 1:3).
          </p>
          <p>
            We believe that we are in the End Times, and God is preparing a Bride for the Rapture
            (Matthew 25:1-13, 2 Corinthians 11:2, Revelation 21:2, Joel 2:16, 2 John 1:1) via the
            Message given by William Branham. His Message was simple: return to the Word of God; if
            it doesn’t line up with the Word, leave it alone. The Message’s purpose is to restore
            the original Church Doctrine according to the Bible (Malachi 4:5-6, Revelation 10:7)
          </p>
          <p>
            For more information about William Branham and his Message,{" "}
            <a href="/resources">click here</a>.
          </p>
        </div>
      </section>
      <section className="services-section" id="services">
        <p className="section-number light">02 · Gather with us</p>
        <div className="section-heading-row">
          <h2>
            Two services.
            <br />
            One foundation.
          </h2>
          <p>
            Both gatherings are open to visitors. Come as you are, bring your Bible, and worship
            with us.
          </p>
        </div>
        <div className="service-grid">
          <article>
            <span className="service-icon">
              <BookOpen />
            </span>
            <p>Sunday · 11:00 AM</p>
            <h3>Sunday Service</h3>
            <p>Congregational worship, prayer, and preaching from the Word of God.</p>
          </article>
          <article>
            <span className="service-icon">
              <Mic2 />
            </span>
            <p>Wednesday · 6:30 PM</p>
            <h3>Tape Service</h3>
            <p>We gather to hear a recorded sermon from the ministry of William Branham.</p>
          </article>
        </div>
      </section>
      <section className="leadership" id="leadership">
        <div>
          <p className="section-number">03 · Ministry</p>
          <h2>
            Serving the
            <br />
            congregation.
          </h2>
          <p>
            We do not currently have a pastor. Our regular services are led by two ministers who
            serve the local fellowship.
          </p>
          <a className="inline-arrow" href="/team">
            Meet our team →
          </a>
        </div>
        <div className="leader-list">
          <a href="/team/eagle-wohali">
            <span>EW</span>
            <div>
              <h3>Eagle Wohali Jr.</h3>
              <p>Minister · View profile →</p>
            </div>
          </a>
          <a href="/team/job-wohali">
            <span>JW</span>
            <div>
              <h3>Job Wohali</h3>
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
          <p className="section-number light">Message church directory</p>
          <h2>
            Find fellowship,
            <br />
            wherever you are.
          </h2>
          <p>
            Search by ZIP code or church name, or explore by region. Listings include location,
            contact, and service information when available.
          </p>
          <a className="button button-gold" href="/directory">
            Explore the directory
          </a>
        </div>
        <div className="trust-note">
          <Info />
          <p>
            <strong>Directory notice</strong>
            <br />A church’s presence in this directory is informational, not an endorsement.
          </p>
        </div>
      </section>
      <section className="visit" id="visit">
        <div>
          <p className="section-number">04 · Visit</p>
          <h2>
            We would be glad
            <br />
            to worship with you.
          </h2>
        </div>
        <div className="visit-details">
          <p>
            <Clock3 />
            <span>
              <strong>Sunday Service</strong>
              <br />
              11:00 AM every Sunday
            </span>
          </p>
          <p>
            <Mic2 />
            <span>
              <strong>Tape Service</strong>
              <br />
              6:30 PM every Wednesday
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
          Sunday 11:00 AM
          <br />
          Wednesday 6:30 PM
        </p>
      </footer>
    </main>
  );
}
