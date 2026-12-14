export function Steps() {
  return (
    <section className="section" id="steps" aria-labelledby="steps-h">
      <div className="wrap">
        <div className="section-head">
          <h2 id="steps-h">Make a video in 3 steps</h2>
        </div>
        <div className="grid">
          <article className="card card--row card--open span-4">
            <span className="step-num">1</span>
            <h3>Open a session</h3>
            <p>Pick one from the list. Diffreel reads the file your agent saved.</p>
            <div className="panel">
              <div className="stage stage--fade-b">
                <div
                  className="at-rise fit"
                  style={{
                    "--fit-max": "360px",
                    "--ax": "24px",
                    "--ay": "32px",
                    "--ay-sm": "20px",
                  }}
                >
                  <div className="ui dk" aria-hidden="true">
                    <div className="dk__bar">
                      <b>Sessions</b>
                      <span>shop/api</span>
                    </div>
                    <ul className="dk__rows">
                      <li className="is-on">
                        Add retry waits<span>2 h 14 min</span>
                      </li>
                      <li>
                        Fix the cart total<span>48 min</span>
                      </li>
                      <li>
                        Move to Node 26<span>3 h 06 min</span>
                      </li>
                      <li>
                        Speed up search<span>1 h 32 min</span>
                      </li>
                      <li>
                        Write the API docs<span>37 min</span>
                      </li>
                      <li>
                        Split the tests<span>55 min</span>
                      </li>
                      <li>
                        Log every refund<span>1 h 11 min</span>
                      </li>
                      <li>
                        Drop the old cron<span>26 min</span>
                      </li>
                      <li>
                        Cache the prices<span>44 min</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </article>
          <article className="card card--row card--open span-4">
            <span className="step-num">2</span>
            <h3>Edit the video by chat</h3>
            <p>Say what to cut, shorten or explain, and the timeline updates.</p>
            <div className="panel">
              <div className="stage stage--fade-b">
                <div
                  className="at-rise fit"
                  style={{
                    "--fit-max": "360px",
                    "--ax": "24px",
                    "--ay": "32px",
                    "--ay-sm": "20px",
                  }}
                >
                  <div className="ui dk" aria-hidden="true">
                    <div className="dr__msgs">
                      <p className="dr__me">Cut the setup. Start on my prompt.</p>
                      <div className="dr__ai">
                        <p>
                          Removed the install and two dead ends. The video now opens on your prompt.
                        </p>
                        <p className="dr__did">0:00 to 0:12</p>
                      </div>
                      <p className="dr__me">Make the test run shorter.</p>
                      <div className="dr__ai">
                        <p>It now runs for 18 seconds and holds on the last line.</p>
                        <p className="dr__did">0:52 to 1:10</p>
                      </div>
                      <p className="dr__me">Explain the wait in one line.</p>
                      <div className="dr__ai">
                        <p>Added a caption: “Now each retry waits longer than the last.”</p>
                        <p className="dr__did">0:30 to 0:52</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
          <article className="card card--row card--open span-4">
            <span className="step-num">3</span>
            <h3>Export the video</h3>
            <p>Choose a size and save an MP4 to your computer.</p>
            <div className="panel">
              <div className="stage">
                <div
                  className="at-rise fit"
                  style={{
                    "--fit-max": "360px",
                    "--ax": "24px",
                    "--ay": "32px",
                    "--ay-sm": "20px",
                  }}
                >
                  <div className="ui dk" aria-hidden="true">
                    <div className="dk__bar">
                      <b>Export</b>
                      <span>1:32</span>
                    </div>
                    <ul className="dk__rows">
                      <li className="is-on">
                        Wide, 16:9<span>1920 × 1080</span>
                      </li>
                      <li>
                        Square, 1:1<span>1080 × 1080</span>
                      </li>
                      <li>
                        Tall, 9:16<span>1080 × 1920</span>
                      </li>
                      <li>
                        Voiceover<span>On</span>
                      </li>
                      <li>
                        Captions<span>On</span>
                      </li>
                    </ul>
                    <div className="dk__btn">Export MP4</div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
