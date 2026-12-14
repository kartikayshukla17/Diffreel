import { BurgerMenuThreeIcon, ChevronDownIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { ButtonBeam } from "./button-beam";
import { ThemeButton, ThemePanel } from "./theme-picker";

export function SiteHeader() {
  return (
    <>
      <header className="nav">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            Skip to content
          </a>{" "}
          <a className="nav__logo" href="#top">
            <span className="mark" data-mark="dots" aria-hidden="true" />
            Diffreel
          </a>
          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="#features">
                {"Features "}
                <PikaIcon icon={ChevronDownIcon} className="chev" size={18} />
              </a>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-3">
                    <p className="t-label">On screen</p>
                    <a href="#diffs">
                      Code changes<span>Typed out line by line</span>
                    </a>{" "}
                    <a href="#runs">
                      Test runs<span>Replayed from your terminal</span>
                    </a>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">Before you share</p>
                    <a href="#keys">
                      Hidden keys<span>Secrets covered in every frame</span>
                    </a>{" "}
                    <a href="#sizes">
                      Video sizes<span>Wide, square and tall</span>
                    </a>
                  </div>
                  <a className="menu-card span-3 start-10" href="#editor">
                    <div className="panel">
                      <div className="sizes dkv" aria-hidden="true">
                        <div>
                          <div>
                            <div className="z z-w">
                              <div className="sc">
                                <span className="sc__l ">if (res.ok) return res;</span>
                                <span className="sc__l is-del">- return deliver(hook);</span>
                                <span className="sc__l is-add">
                                  + await sleep(backoff(attempt));
                                </span>
                                <span className="sc__l is-add">
                                  + return deliver(hook, attempt + 1);
                                </span>
                              </div>
                              <p className="sc__cap">Each retry waits longer</p>
                            </div>
                            <div className="z z-s">
                              <div className="sc">
                                <span className="sc__l is-del">- return deliver(hook);</span>
                                <span className="sc__l is-add">+ await sleep(</span>
                                <span className="sc__l is-add">{"+   backoff(attempt)"}</span>
                                <span className="sc__l is-add">+ );</span>
                              </div>
                              <p className="sc__cap">Each retry waits longer</p>
                            </div>
                          </div>
                          <div className="z z-t">
                            <div className="sc">
                              <span className="sc__l is-del">- return deliver(</span>
                              <span className="sc__l is-del">{"-   hook"}</span>
                              <span className="sc__l is-del">- );</span>
                              <span className="sc__l is-add">+ await sleep(</span>
                              <span className="sc__l is-add">{"+   backoff(n)"}</span>
                              <span className="sc__l is-add">+ );</span>
                            </div>
                            <p className="sc__cap">
                              Each retry
                              <br />
                              waits longer
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <span className="t-card">The editor</span>
                    <span className="t-small muted">Drag the playhead yourself</span>
                  </a>
                </div>
              </div>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#editor">
                Editor
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#steps">
                Steps
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#questions">
                Questions
              </a>
            </div>
          </nav>
          <div className="nav__actions">
            <ThemeButton />
            <a className="btn btn--primary" href="#waitlist">
              <ButtonBeam outside />
              Join the waitlist
            </a>
          </div>
          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
            <PikaIcon icon={BurgerMenuThreeIcon} size={20} />
          </button>
        </div>
      </header>
      <ThemePanel />
    </>
  );
}
