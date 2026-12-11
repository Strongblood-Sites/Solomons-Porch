import { EditableText } from "../../site-editor/SiteContent";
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
          <p className="eyebrow"><EditableText field="team.eagleRole" /></p>
          <h1><EditableText field="team.eagleName" /></h1>
          <p className="profile-intro"><EditableText field="eagle.intro" /></p>
          <div className="bio-placeholder">
            <h2><EditableText field="eagle.biographyTitle" /></h2>
            <p><EditableText field="eagle.biography" /></p>
          </div>
          <a className="button button-gold" href="/sermons">
            Hear recent sermons
          </a>
        </div>
      </section>
    </main>
  );
}
