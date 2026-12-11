import { EditableText } from "../../site-editor/SiteContent";
import { ArrowLeft } from "lucide-react";

// This route is Job's biography page. The JSX below describes the page content;
// shared visual rules come from the app stylesheets.
export default function JobProfile() {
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
        <div className="profile-photo profile-photo--image job-profile-photo">
          <img src="/job-wohali.jpeg" alt="Job Wohali preaching at Solomon’s Porch" />
        </div>
        <div>
          <p className="eyebrow"><EditableText field="team.jobRole" /></p>
          <h1><EditableText field="team.jobName" /></h1>
          <p className="profile-intro"><EditableText field="job.intro" /></p>
          <div className="bio-placeholder">
            <h2><EditableText field="job.biographyTitle" /></h2>
            <div className="bio-scripture">
              <p className="bio-reference"><EditableText field="job.scriptureOneReference" /></p>
              <blockquote><EditableText field="job.scriptureOne" /></blockquote>
            </div>
            <div className="bio-scripture">
              <p className="bio-reference"><EditableText field="job.scriptureTwoReference" /></p>
              <blockquote><EditableText field="job.scriptureTwo" /></blockquote>
            </div>
            <p>
              <EditableText field="job.biographyOne" />
              <em> anencephaly</em>.{" "}<EditableText field="job.biographyOneEnd" />
            </p>
            <p><EditableText field="job.biographyTwo" /></p>
            <p>
              <EditableText field="job.testimonyLead" />{" "}
              <a href="https://www.thegodwhoanswersback.org/prenatal-brain-issue">here</a>.
            </p>
            <p><EditableText field="job.biographyThree" /></p>
            <p><EditableText field="job.biographyFour" /></p>
            <p>
              <EditableText field="job.visitLead" />{" "}<a href="/#visit">visit us</a>{" "}<EditableText field="job.visitEnd" />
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
