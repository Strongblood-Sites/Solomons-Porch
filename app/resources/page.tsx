import { EditableText } from "../site-editor/SiteContent";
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
        <p className="eyebrow"><EditableText field="resources.eyebrow" /></p>
        <h1><EditableText field="resources.title" /></h1>
        <p><EditableText field="resources.intro" /></p>
      </section>
      <section className="resources-list">
        <div className="resource-grid">
          <a className="resource-card" href="/bible-studies">
            <span className="resource-icon"><BookOpenText /></span>
            <div>
              <h3>Bible Studies</h3>
              <p>Read Bible studies published by Solomon’s Porch.</p>
              <strong>Browse Bible Studies →</strong>
            </div>
          </a>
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
              <p className="section-number"><EditableText field="resources.branhamLabel" /></p>
              <h3><EditableText field="resources.branhamTitle" /></h3>
              <p><EditableText field="resources.branhamDescription" /></p>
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
              <p className="section-number"><EditableText field="resources.messageHubLabel" /></p>
              <h3><EditableText field="resources.messageHubTitle" /></h3>
              <p><EditableText field="resources.messageHubDescription" /></p>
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
              <p className="section-number"><EditableText field="resources.tableLabel" /></p>
              <h3><EditableText field="resources.tableTitle" /></h3>
              <p><EditableText field="resources.tableDescription" /></p>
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
              <p className="section-number"><EditableText field="resources.testimoniesLabel" /></p>
              <h3><EditableText field="resources.testimoniesTitle" /></h3>
              <p><EditableText field="resources.testimoniesDescription" /></p>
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

