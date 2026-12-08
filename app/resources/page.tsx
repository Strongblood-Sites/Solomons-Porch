import {
  ArrowLeft,
  BookOpenText,
  ExternalLink,
  HeartHandshake,
  Languages,
  UserRound,
} from "lucide-react";

// This page is a set of resource cards. The links and descriptions live here;
// CSS controls their grid layout and styling.
export default function Resources() {
  return (
    <main className="inner-page resources-page">
      <header className="directory-header">
        <a href="/" className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Resources</small>
          </span>
        </a>
        <a href="/">
          <ArrowLeft size={16} /> Church home
        </a>
      </header>
      <section className="inner-hero resources-hero">
        <p className="eyebrow">Study & listen</p>
        <h1>Resources</h1>
        <p>
          Helpful places to read, search, and study the Message. More resources will be added here
          as they become available.
        </p>
      </section>
      <section className="resources-list">
        <div className="resource-grid">
          <a
            className="resource-card"
            href="https://branham.org/en/williambranham"
            target="_blank"
            rel="noreferrer"
          >
            <span className="resource-icon">
              <UserRound />
            </span>
            <div>
              <p className="section-number">Life & ministry</p>
              <h3>William Branham</h3>
              <p>
                Read the official Voice of God Recordings introduction to William Branham&apos;s
                life and worldwide ministry.
              </p>
              <strong>
                Learn about William Branham <ExternalLink size={16} />
              </strong>
            </div>
          </a>
          <a
            className="resource-card"
            href="https://www.messagehub.info/"
            target="_blank"
            rel="noreferrer"
          >
            <span className="resource-icon">
              <Languages />
            </span>
            <div>
              <p className="section-number">William Branham sermons</p>
              <h3>MessageHub</h3>
              <p>
                Read and search translated sermons from the ministry of William Marrion Branham in
                many languages, along with Bible cross references.
              </p>
              <strong>
                Open MessageHub <ExternalLink size={16} />
              </strong>
            </div>
          </a>
          <a
            className="resource-card"
            href="https://table.branham.org/"
            target="_blank"
            rel="noreferrer"
          >
            <span className="resource-icon">
              <BookOpenText />
            </span>
            <div>
              <p className="section-number">Complete sermon library</p>
              <h3>The Table</h3>
              <p>Search, read, listen to, and download William Branham&apos;s recorded sermons.</p>
              <strong>
                Open The Table <ExternalLink size={16} />
              </strong>
            </div>
          </a>
          <a
            className="resource-card"
            href="https://www.thegodwhoanswersback.org/"
            target="_blank"
            rel="noreferrer"
          >
            <span className="resource-icon">
              <HeartHandshake />
            </span>
            <div>
              <p className="section-number">Stories of God at work</p>
              <h3>The God Who Answers Back</h3>
              <p>
                Read testimonies of answered prayer, healing, deliverance, and lives changed by the
                Lord Jesus Christ.
              </p>
              <strong>
                Read testimonies <ExternalLink size={16} />
              </strong>
            </div>
          </a>
        </div>
      </section>
    </main>
  );
}
