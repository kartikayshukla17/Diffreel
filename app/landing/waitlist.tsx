import { WaitlistForm } from "./waitlist-form";

export function Waitlist() {
  return (
    <section className="section g2m" id="waitlist" aria-labelledby="waitlist-h">
      <div className="wrap grid grid--top">
        <div className="span-5">
          <h2 id="waitlist-h">Diffreel waitlist</h2>
          <div className="faq" id="questions" style={{ marginTop: "var(--s-7)" }}>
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
        <div className="span-6 start-7">
          <WaitlistForm />
        </div>
      </div>
    </section>
  );
}
