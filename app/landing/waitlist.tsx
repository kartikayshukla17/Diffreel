import { WaitlistForm } from "./waitlist-form";

/** The form follows its heading, so on a phone "Join the waitlist" lands on it and not on the questions */
export function Waitlist() {
  return (
    <section className="section" id="waitlist" aria-labelledby="waitlist-h">
      <div className="wrap grid">
        <h2 id="waitlist-h">Diffreel waitlist</h2>
        <WaitlistForm />
        <div className="faq" id="questions">
          <div className="faq__item">
            <h3>Can I use it today?</h3>
            <p>Not yet. Diffreel is being built, and the waitlist hears first.</p>
          </div>
          <div className="faq__item">
            <h3>Which agents does it read?</h3>
            <p>Claude Code, Cursor, Codex, Devin and Kiro.</p>
          </div>
          <div className="faq__item">
            <h3>Do I need a screen recording?</h3>
            <p>
              No. The video is drawn from the session file, so the text stays sharp at any size.
            </p>
          </div>
          <div className="faq__item">
            <h3>Can I edit the video by hand?</h3>
            <p>Yes. Drag clips on the timeline, or ask the agent to do it.</p>
          </div>
          <div className="faq__item">
            <h3>What will it cost?</h3>
            <p>We have not set a price yet.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
