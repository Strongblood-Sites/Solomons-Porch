import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  MonitorDown,
  Play,
  Radio,
  Smartphone,
} from "lucide-react";
import SermonArchive from "./SermonArchive";

// Saved entries are the archive's offline fallback. SermonArchive merges them
// with YouTube's current feed when the network request succeeds.
const channel = "https://www.youtube.com/channel/UCRv0cynzjFgP-VIpN0n4yPA";
const sermons = [
  {
    title: "The Tongue",
    speaker: "Bro. Job Wohali",
    date: "9/27/2026",
    url: "https://www.youtube.com/watch?v=zxrzsTfCue0",
  },
  {
    title: "Seeking Confidence, Not Comfort",
    speaker: "Bro. Eagle Wohali",
    date: "9/20/2026",
    url: "https://www.youtube.com/watch?v=N78rFfOY8RE",
  },
  {
    title: "Waters of Affliction",
    speaker: "Bro. Job Wohali",
    date: "9/13/2026",
    url: "https://www.youtube.com/watch?v=jXGthoJEcoY",
  },
  {
    title: "Testimony",
    speaker: "Bro. Job Wohali",
    date: "August 30, 2026",
    url: "https://www.youtube.com/watch?v=tQUDVUy3YWg",
  },
  {
    title: "Taking a Step with God",
    speaker: "Bro. Eagle Wohali",
    date: "August 23, 2026",
    url: "https://www.youtube.com/watch?v=k6xrcOvytr4",
  },
  {
    title: "Placing All Sin in the Sea of God’s Forgetfulness: Part 2",
    speaker: "Bro. Job Wohali",
    date: "August 16, 2026",
    url: "https://www.youtube.com/watch?v=lf-u2H1tL4E",
  },
  {
    title: "Now, But Then",
    speaker: "Bro. Eagle Wohali",
    date: "August 9, 2026",
    url: "https://www.youtube.com/watch?v=OkcAQniuhFY",
  },
  {
    title: "Placing All Sin in the Sea of God's Forgetfulness: Part 1",
    speaker: "Bro. Job Wohali",
    date: "July 26, 2026",
    url: "https://www.youtube.com/watch?v=-pQ-ak6ibm4",
  },
  {
    title: "Will You Take the Side of Popularity or Will You Stand with Elijah?",
    speaker: "Bro. Job Wohali",
    date: "July 12, 2026",
    url: "https://www.youtube.com/watch?v=Up_Sl5RAYko",
  },
  {
    title: "God Gave You Spiritual Armor for a Spiritual Battle",
    speaker: "Bro. Eagle Wohali",
    date: "July 5, 2026",
    url: "https://www.youtube.com/watch?v=ZCGYxZMDW34",
  },
  {
    title: "Peace, Peace",
    speaker: "Bro. Job Wohali",
    date: "June 28, 2026",
    url: "https://www.youtube.com/watch?v=6051cmkkrms",
  },
  {
    title: "What Name Have You Chosen?",
    speaker: "Bro. Eagle Wohali",
    date: "June 14, 2026",
    url: "https://www.youtube.com/watch?v=5ifJuRn-6PY",
  },
  {
    title: "In Our Father's Loins",
    speaker: "Bro. Job Wohali",
    date: "June 7, 2026",
    url: "https://www.youtube.com/watch?v=nGQBs_h5rss",
  },
  {
    title: "Spiritual Drought: Elijah's Food",
    speaker: "Bro. Job Wohali",
    date: "May 26, 2026",
    url: "https://www.youtube.com/watch?v=INUjKdQrOTA",
  },
];
export default function Sermons() {
  return (
    <main className="inner-page">
      <header className="directory-header">
        <a href="/" className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Sermons & Livestreams</small>
          </span>
        </a>
        <a href="/">
          <ArrowLeft size={16} /> Church home
        </a>
      </header>
      <section className="inner-hero sermon-hero">
        <div>
          <p className="eyebrow">Watch & listen</p>
          <h1>
            Sermons &<br />
            Livestreams
          </h1>
          <p>
            The complete Message of William Branham, followed by sermons and saved livestreams from
            Solomon’s Porch.
          </p>
        </div>
        <a className="youtube-card" href={channel} target="_blank" rel="noreferrer">
          <Play fill="currentColor" />
          <span>
            <strong>Solomon’s Porch</strong>
            <small>YouTube channel</small>
          </span>
          <ExternalLink />
        </a>
      </section>
      <section className="branham-library">
        <div className="library-icon">
          <BookOpen />
        </div>
        <div>
          <p className="section-number light">Begin with the Message</p>
          <h2>William Branham Sermon Library</h2>
          <p>
            Read, search, listen to, or download the complete collection of William Branham&apos;s
            recorded sermons through The Table.
          </p>
        </div>
        <div className="table-downloads">
          <a
            className="button button-gold"
            href="https://table.branham.org/"
            target="_blank"
            rel="noreferrer"
          >
            Web <ExternalLink size={16} />
          </a>
          <a
            className="button table-download"
            href="https://apps.apple.com/us/app/the-table-mobile/id589296925"
            target="_blank"
            rel="noreferrer"
          >
            <Smartphone size={16} /> iOS
          </a>
          <a
            className="button table-download"
            href="https://branham.org/en/apps"
            target="_blank"
            rel="noreferrer"
          >
            <MonitorDown size={16} /> Desktop
          </a>
          <a
            className="button table-download"
            href="https://play.google.com/store/apps/details?id=org.branham.table.app"
            target="_blank"
            rel="noreferrer"
          >
            <Smartphone size={16} /> Android
          </a>
        </div>
      </section>
      <section className="streams-callout">
        <div className="live-icon">
          <Radio />
        </div>
        <div>
          <p className="section-number">Live & previously streamed</p>
          <h2>Church livestreams</h2>
          <p>
            Every saved livestream replay is included individually in the archive below. You can
            also open the complete Live tab on YouTube.
          </p>
        </div>
        <a
          className="button button-dark"
          href={`${channel}/streams`}
          target="_blank"
          rel="noreferrer"
        >
          YouTube Live tab <ExternalLink size={16} />
        </a>
      </section>
      <div className="archive-label">
        <p className="section-number">Sermons, videos & saved livestreams</p>
        <h2>Local message archive</h2>
      </div>
      <SermonArchive initialSermons={sermons} />
      <section className="archive-footer">
        <p>
          New uploaded sermons and saved livestreams are added automatically from the church&apos;s
          YouTube channel.
        </p>
        <div className="archive-actions">
          <a
            className="button button-dark"
            href={`${channel}/streams`}
            target="_blank"
            rel="noreferrer"
          >
            All livestreams
          </a>
          <a
            className="button button-gold"
            href={`${channel}/videos`}
            target="_blank"
            rel="noreferrer"
          >
            All videos
          </a>
        </div>
      </section>
    </main>
  );
}
