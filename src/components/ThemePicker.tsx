import { useEffect, useId, useState } from "react";
import {
  CUSTOM_THEME_FIELDS,
  HEX_COLOR_PATTERN,
  THEME_PRESETS,
  resolveTheme,
  type ThemeColors,
  type ThemePresetId,
  type ThemePreference,
} from "../theme";
import { IconCheck } from "./Icons";

const CUSTOM_OPTION = {
  id: "custom" as const,
  name: "Custom",
  description: "Pick your own background, surface, and accent.",
};

function colorDrafts(colors: ThemeColors): Record<keyof ThemeColors, string> {
  return { ...colors };
}

export default function ThemePicker({
  value,
  onChange,
}: {
  value: ThemePreference;
  onChange: (next: ThemePreference) => void;
}) {
  const ids = useId();
  const resolved = resolveTheme(value);
  const [drafts, setDrafts] = useState<Record<keyof ThemeColors, string>>(() =>
    colorDrafts(resolved.colors),
  );

  useEffect(() => {
    setDrafts(colorDrafts(resolved.colors));
    // Only resync drafts when the resolved palette actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved.colors.bg, resolved.colors.surface, resolved.colors.foreground, resolved.colors.muted, resolved.colors.accent]);

  const selectPreset = (id: ThemePresetId) => {
    if (id === "custom") {
      onChange({ preset: "custom", custom: { ...resolved.colors } });
      return;
    }
    onChange({ preset: id });
  };

  const updateCustom = (key: keyof ThemeColors, raw: string) => {
    const clean = raw.trim().toLowerCase();
    setDrafts((current) => ({ ...current, [key]: raw }));
    if (!HEX_COLOR_PATTERN.test(clean)) return;
    onChange({
      preset: "custom",
      custom: { ...resolved.colors, ...(value.preset === "custom" ? value.custom : {}), [key]: clean },
    });
  };

  const optionClass = (active: boolean) =>
    `theme-option${active ? " is-active" : ""}`;

  return (
    <div className="theme-picker">
      <div className="theme-presets" role="radiogroup" aria-label="Theme preset">
        {THEME_PRESETS.map((preset) => {
          const active = value.preset === preset.id;
          const inputId = `${ids}-${preset.id}`;
          return (
            <label key={preset.id} htmlFor={inputId} className={optionClass(active)}>
              <input
                id={inputId}
                type="radio"
                name={`${ids}-theme`}
                value={preset.id}
                checked={active}
                onChange={() => selectPreset(preset.id)}
              />
              <span
                className="theme-swatch"
                style={{
                  background: preset.colors.bg,
                  borderColor: `${preset.colors.accent}55`,
                }}
                aria-hidden="true"
              >
                <span
                  className="theme-swatch-surface"
                  style={{ background: preset.colors.surface, borderColor: "rgba(255,255,255,0.08)" }}
                >
                  <span
                    className="theme-swatch-line"
                    style={{ background: preset.colors.foreground }}
                  />
                  <span
                    className="theme-swatch-line theme-swatch-line--short"
                    style={{ background: preset.colors.muted }}
                  />
                  <span
                    className="theme-swatch-dot"
                    style={{ background: preset.colors.accent }}
                  />
                </span>
              </span>
              <span className="theme-option-copy">
                <span className="theme-option-name">
                  {preset.name}
                  {active ? (
                    <IconCheck width={12} height={12} className="theme-option-check" />
                  ) : null}
                </span>
                <span className="theme-option-desc">{preset.description}</span>
              </span>
            </label>
          );
        })}

        <label
          htmlFor={`${ids}-custom`}
          className={`${optionClass(value.preset === "custom")} theme-option--custom`}
        >
          <input
            id={`${ids}-custom`}
            type="radio"
            name={`${ids}-theme`}
            value="custom"
            checked={value.preset === "custom"}
            onChange={() => selectPreset("custom")}
          />
          <span
            className="theme-swatch theme-swatch--custom"
            style={{
              background: `linear-gradient(135deg, ${resolved.colors.bg} 0 48%, ${resolved.colors.surface} 48% 100%)`,
              borderColor: `${resolved.colors.accent}88`,
            }}
            aria-hidden="true"
          >
            <span
              className="theme-swatch-dot"
              style={{ background: resolved.colors.accent }}
            />
          </span>
          <span className="theme-option-copy">
            <span className="theme-option-name">
              {CUSTOM_OPTION.name}
              {value.preset === "custom" ? (
                <IconCheck width={12} height={12} className="theme-option-check" />
              ) : null}
            </span>
            <span className="theme-option-desc">{CUSTOM_OPTION.description}</span>
          </span>
        </label>
      </div>

      {value.preset === "custom" ? (
        <div className="theme-custom" aria-label="Custom theme colors">
          <div className="theme-custom-head">
            <p className="theme-custom-title">Custom colors</p>
            <p className="settings-hint">Changes preview live. Save to keep them.</p>
          </div>
          <div className="theme-color-grid">
            {CUSTOM_THEME_FIELDS.map((field) => {
              const key = field.key;
              const actual = resolved.colors[key];
              const draft = drafts[key];
              const valid = HEX_COLOR_PATTERN.test(draft.trim());
              const inputId = `${ids}-color-${key}`;
              const textId = `${ids}-hex-${key}`;
              return (
                <div className="theme-color-field" key={key}>
                  <label htmlFor={textId}>{field.label}</label>
                  <div className={`theme-color-control${valid ? "" : " is-invalid"}`}>
                    <input
                      id={inputId}
                      type="color"
                      value={actual}
                      aria-label={`${field.label} color picker`}
                      onChange={(event) => updateCustom(key, event.target.value)}
                    />
                    <input
                      id={textId}
                      type="text"
                      className="mono"
                      value={draft}
                      maxLength={7}
                      spellCheck={false}
                      autoComplete="off"
                      aria-invalid={valid ? undefined : true}
                      onChange={(event) => updateCustom(key, event.target.value)}
                      onBlur={() => setDrafts((current) => ({ ...current, [key]: actual }))}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
