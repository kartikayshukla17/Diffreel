import { FooterFloor } from "./footer-floor";
import "./site-footer.css";

const LINKS = [
  {
    title: "Features",
    items: [
      ["#diffs", "Code changes"],
      ["#runs", "Test runs"],
      ["#keys", "Hidden keys"],
      ["#sizes", "Video sizes"],
    ],
  },
  {
    title: "Editor",
    items: [
      ["#editor", "The timeline"],
      ["#steps", "Steps"],
      ["#questions", "Questions"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="footer closing foot" id="contact">
      <div className="wrap">
        <div className="grid foot__top">
          <div className="span-6">
            <h2 id="close-h">Turn a session into a video</h2>
            <p className="footer__lede">Video editor for AI coding sessions.</p>
          </div>
          {LINKS.map(({ title, items }, i) => (
            <div key={title} className={`span-3 footer__col${i === 0 ? " start-7" : ""}`}>
              <h3>{title}</h3>
              <ul>
                {items.map(([href, label]) => (
                  <li key={href}>
                    <a href={href}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer__legal">
          <p>
            <span>© 2026 Diffreel</span>
            <span>Product names are trademarks of their owners</span>
          </p>
          <p className="footer__credit">
            Hero photo, cropped and recolored:{" "}
            <a href="https://commons.wikimedia.org/wiki/File:Emerald_Bay_sunrise_(53085988082).jpg">
              Emerald Bay sunrise
            </a>{" "}
            by John D., <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
          </p>
        </div>
      </div>
      <FooterFloor />
    </footer>
  );
}
