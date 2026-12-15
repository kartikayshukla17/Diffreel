import { MoonIcon, SunIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import "./theme-button.css";

/**
 * Switches between dark and light. The script in theme.ts does the work. Both icons and both labels are
 * here and the theme on <html> shows the right pair, so the button is correct before React has started.
 */
export function ThemeButton() {
  return (
    <button type="button" className="theme-btn">
      <span className="theme-btn__icons">
        <PikaIcon icon={SunIcon} size={20} />
        <PikaIcon icon={MoonIcon} size={20} />
      </span>
      <span className="theme-btn__name" data-when="dark">
        Switch to light mode
      </span>
      <span className="theme-btn__name" data-when="light">
        Switch to dark mode
      </span>
    </button>
  );
}
