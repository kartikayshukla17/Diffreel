import { LaptopIcon, MoonIcon, PaintBrushIcon, SunIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { useEffect, useRef } from "react";
import { DEFAULT_THEME, MODES, PALETTES, useTheme } from "./theme";
import "./theme-picker.css";

const MODE = {
  system: { name: "System", icon: LaptopIcon },
  light: { name: "Light", icon: SunIcon },
  dark: { name: "Dark", icon: MoonIcon },
};
const PALETTE = { sky: "Sky", ink: "Ink", lagoon: "Lagoon", honey: "Honey" };

export function ThemeButton() {
  return (
    <button type="button" className="theme-btn" popoverTarget="theme-panel">
      <PikaIcon icon={PaintBrushIcon} size={20} />
      <span>Change theme</span>
    </button>
  );
}

/**
 * The panel the button opens. The script in theme.ts does the switching. A native popover, so Escape, outside clicks and focus just work. It sits
 * outside the header, because the header's script takes the focus away from anything in it on Escape.
 */
export function ThemePanel() {
  const { mode, palette } = useTheme();
  const panel = useRef<HTMLDivElement>(null);

  // React puts the first choices back when it starts, so mark the real ones again
  useEffect(() => {
    for (const input of panel.current?.querySelectorAll("input") ?? [])
      input.checked = input.value === mode || input.value === palette;
  }, [mode, palette]);

  return (
    <div
      ref={panel}
      id="theme-panel"
      className="theme-panel"
      popover="auto"
      role="dialog"
      aria-label="Change theme"
    >
      <fieldset>
        <legend>Appearance</legend>
        <div className="theme-modes">
          {MODES.map((id) => (
            <label key={id} className="theme-choice">
              <input
                type="radio"
                name="theme-mode"
                value={id}
                defaultChecked={id === DEFAULT_THEME.mode}
              />
              <PikaIcon icon={MODE[id].icon} size={20} />
              {MODE[id].name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Color</legend>
        <div className="theme-palettes">
          {PALETTES.map((id) => (
            <label key={id} className="theme-choice">
              <input
                type="radio"
                name="theme-palette"
                value={id}
                defaultChecked={id === DEFAULT_THEME.palette}
              />
              <span className="theme-swatch" data-palette={id} aria-hidden="true" />
              {PALETTE[id]}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
