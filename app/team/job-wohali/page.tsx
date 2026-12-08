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
          <p className="eyebrow">Minister</p>
          <h1>Job Wohali</h1>
          <p className="profile-intro">
            Job Wohali is a minister serving the congregation of Solomon’s Porch and regularly
            preaches during Sunday services.
          </p>
          <div className="bio-placeholder">
            <h2>Biography</h2>
            <div className="bio-scripture">
              <p className="bio-reference">Jeremiah 1:5a</p>
              <blockquote>
                Before I formed thee in the belly I knew thee; and before thou camest forth out of
                the womb I sanctified thee…
              </blockquote>
            </div>
            <div className="bio-scripture">
              <p className="bio-reference">Isaiah 38:20</p>
              <blockquote>
                The LORD was ready to save me: therefore we will sing my songs to the stringed
                instruments all the days of our life in the house of the LORD.
              </blockquote>
            </div>
            <p>
              Before I was born, the ultrasound revealed a large emptiness in my skull, where there
              should have been developed brain tissue. The doctor did not give my parents a
              diagnosis, but looking back, the symptoms point to a 100% mortality rate disease:
              <em> anencephaly</em>. What the doctor did tell my parents was, “If you’re praying
              people, I’d start praying.”
            </p>
            <p>
              Praise the Lord, my parents are praying people. It was in this moment on his knees
              that my father said, “He may have trials, and me already have gone through his first,
              but he will be a man of faith; his name is Job.” On July 12, 2007, I was born
              perfectly whole.
            </p>
            <p>
              You can read the full testimony of my healing{" "}
              <a href="https://www.thegodwhoanswersback.org/prenatal-brain-issue">here</a>.
            </p>
            <p>
              There have been numerous times in which God has spared me from death, and much more
              spiritual death than physical. I should neither be alive nor saved. But praise God, I
              am both and want to spend the rest of my life serving Him.
            </p>
            <p>
              I am nothing more than a trophy of God’s unending Grace, and I know if He could choose
              and love me, He can do the same for you.
            </p>
            <p>
              I invite you to <a href="/#visit">visit us</a> for service; you’d be more than
              welcome.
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
