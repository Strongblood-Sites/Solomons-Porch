import { ArrowLeft } from "lucide-react";

// This route is Eagle's biography page. A fuller biography can be added inside
// the biography section without changing the shared page layout.
export default function EagleProfile() {
  return (
    <main className="inner-page">
      <header className="directory-header">
        <a href="/" className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Minister Profile</small>
          </span>
        </a>
        <a href="/team">
          <ArrowLeft size={16} /> Our Team
        </a>
      </header>
      <section className="profile">
        <div className="profile-photo profile-photo--image">
          <img
            src="/eagle-junior-wohali.jpeg"
            alt="Eagle Wohali Jr. preaching at Solomon’s Porch"
          />
        </div>
        <div>
          <p className="eyebrow">Minister</p>
          <h1>Eagle Wohali Jr.</h1>
          <p className="profile-intro">
            Eagle Wohali Jr. is a minister serving the congregation of Solomon’s Porch and regularly
            preaches during Sunday services.
          </p>
          <div className="bio-placeholder">
            <h2>Biography</h2>
            <p>
              A fuller biography will be added here with details about his testimony, ministry, and
              service to the local church.
            </p>
          </div>
          <a className="button button-gold" href="/sermons">
            Hear recent sermons
          </a>
        </div>
      </section>
    </main>
  );
}
