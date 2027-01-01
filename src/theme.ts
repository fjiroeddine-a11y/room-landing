export type ThemePresetId = "warm" | "cold" | "moss" | "dusk" | "custom";

export type ThemeColors = {
  bg: string;
  surface: string;
  foreground: string;
  muted: string;
  accent: string;
};

export type ThemePreference = {
  preset: ThemePresetId;
  custom?: Partial<ThemeColors>;
};

export type ThemePreset = {
  id: Exclude<ThemePresetId, "custom">;
  name: string;
  description: string;
  colors: ThemeColors;
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "warm",
    name: "Warm",
    description: "Charcoal and apricot. The original.",
    colors: {
      bg: "#0d0d0f",
      surface: "#131316",
      foreground: "#f2f0eb",
      muted: "#a5a5ae",
      accent: "#e6b58c",
    },
  },
  {
    id: "cold",
    name: "Cold",
    description: "Deep blue and frost.",
    colors: {
      bg: "#0a0f17",
      surface: "#111a26",
      foreground: "#eef3fa",
      muted: "#9aacc2",
      accent: "#8fc0f2",
    },
  },
  {
    id: "moss",
    name: "Moss",
    description: "Dark green and sage.",
    colors: {
      bg: "#0b100d",
      surface: "#121a15",
      foreground: "#eef3ee",
      muted: "#9eafa2",
      accent: "#a8cfa8",
    },
  },
  {
    id: "dusk",
    name: "Dusk",
    description: "Plum and soft lavender.",
    colors: {
      bg: "#100d16",
      surface: "#191321",
      foreground: "#f3eef9",
      muted: "#b3a3c4",
      accent: "#cbaee8",
    },
  },
];

export const DEFAULT_THEME: ThemePreference = { preset: "warm" };
export const WARM_COLORS = THEME_PRESETS[0].colors;

export const CUSTOM_THEME_FIELDS: { key: keyof ThemeColors; label: string }[] = [
  { key: "bg", label: "Background" },
  { key: "surface", label: "Surface" },
  { key: "foreground", label: "Foreground" },
  { key: "muted", label: "Secondary text" },
  { key: "accent", label: "Accent" },
];

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function normalizeHex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().toLowerCase();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : undefined;
}

function parseHex(hex: string): [number, number, number] {
  const clean = normalizeHex(hex) ?? "#000000";
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function toHex(rgb: [number, number, number]) {
  return `#${rgb
    .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function mixColors(a: string, b: string, amount: number) {
  const first = parseHex(a);
  const second = parseHex(b);
  const t = Math.max(0, Math.min(1, amount));
  return toHex([
    first[0] + (second[0] - first[0]) * t,
    first[1] + (second[1] - first[1]) * t,
    first[2] + (second[2] - first[2]) * t,
  ]);
}

export function hexToRgba(hex: string, alpha: number) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function luminance(hex: string) {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbChannels(hex: string) {
  const [r, g, b] = parseHex(hex);
  return `${r}, ${g}, ${b}`;
}

function accentInk(accent: string) {
  const dark = "#19130e";
  const light = "#fffaf4";
  return contrastRatio(dark, accent) >= contrastRatio(light, accent) ? dark : light;
}

export function contrastRatio(a: string, b: string) {
  const first = luminance(a);
  const second = luminance(b);
  const light = Math.max(first, second);
  const dark = Math.min(first, second);
  return (light + 0.05) / (dark + 0.05);
}

/** Nudge a color toward black or white until it reads clearly on a background. */
export function ensureContrast(color: string, background: string, minRatio = 4.5) {
  if (contrastRatio(color, background) >= minRatio) return color;
  const target = luminance(background) > 0.5 ? "#000000" : "#ffffff";
  let low = 0;
  let high = 1;
  for (let index = 0; index < 14; index += 1) {
    const mid = (low + high) / 2;
    if (contrastRatio(mixColors(color, target, mid), background) >= minRatio) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return mixColors(color, target, high);
}

export function getPreset(id: Exclude<ThemePresetId, "custom">): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}

export function sanitizeThemePreference(value: unknown): ThemePreference | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as { preset?: unknown; custom?: unknown };
  const preset =
    raw.preset === "warm" ||
    raw.preset === "cold" ||
    raw.preset === "moss" ||
    raw.preset === "dusk" ||
    raw.preset === "custom"
      ? raw.preset
      : undefined;
  if (!preset) return undefined;
  const next: ThemePreference = { preset };
  if (raw.custom && typeof raw.custom === "object") {
    const custom: Partial<ThemeColors> = {};
    for (const field of CUSTOM_THEME_FIELDS) {
      const color = normalizeHex((raw.custom as Record<string, unknown>)[field.key]);
      if (color) custom[field.key] = color;
    }
    if (Object.keys(custom).length > 0) next.custom = custom;
  }
  return next;
}

export function resolveTheme(pref?: ThemePreference | null): {
  preset: ThemePresetId;
  colors: ThemeColors;
} {
  const clean = sanitizeThemePreference(pref) ?? DEFAULT_THEME;
  if (clean.preset === "custom") {
    const custom = sanitizeThemePreference(clean)?.custom;
    return {
      preset: "custom",
      colors: {
        bg: normalizeHex(custom?.bg) ?? WARM_COLORS.bg,
        surface: normalizeHex(custom?.surface) ?? WARM_COLORS.surface,
        foreground: normalizeHex(custom?.foreground) ?? WARM_COLORS.foreground,
        muted: normalizeHex(custom?.muted) ?? WARM_COLORS.muted,
        accent: normalizeHex(custom?.accent) ?? WARM_COLORS.accent,
      },
    };
  }
  const preset = getPreset(clean.preset);
  return { preset: preset.id, colors: preset.colors };
}

export function themeColorsOf(pref?: ThemePreference | null): ThemeColors {
  return resolveTheme(pref).colors;
}

export function applyTheme(pref?: ThemePreference | null) {
  if (typeof document === "undefined") return;
  const { preset, colors } = resolveTheme(pref);
  const root = document.documentElement;
  const style = root.style;
  const white = "#ffffff";

  const lightBg = luminance(colors.bg) > 0.5;
  const strongTarget = lightBg ? "#000000" : white;
  const contrastBase = lightBg ? mixColors(colors.bg, "#000000", 0.06) : colors.bg;
  const accentText = ensureContrast(colors.accent, contrastBase, 4.5);
  const accentStrong = lightBg
    ? ensureContrast(mixColors(colors.accent, strongTarget, 0.12), contrastBase, 4.5)
    : mixColors(colors.accent, strongTarget, 0.28);
  const accentStronger = lightBg
    ? ensureContrast(mixColors(colors.accent, strongTarget, 0.22), contrastBase, 4.5)
    : mixColors(colors.accent, strongTarget, 0.42);
  const text2 = lightBg ? ensureContrast(colors.muted, contrastBase, 5.2) : colors.muted;
  const text3 = lightBg
    ? ensureContrast(mixColors(colors.muted, colors.bg, 0.14), contrastBase, 4.8)
    : mixColors(colors.muted, colors.bg, 0.24);
  const text4 = lightBg
    ? ensureContrast(mixColors(colors.muted, colors.bg, 0.26), contrastBase, 4.6)
    : mixColors(colors.muted, colors.bg, 0.34);

  style.setProperty("--bg", colors.bg);
  style.setProperty("--bg-rgb", rgbChannels(colors.bg));
  style.setProperty("--bg-deep", mixColors(colors.bg, "#000000", lightBg ? 0.06 : 0.32));
  style.setProperty("--surface", colors.surface);
  style.setProperty("--surface-rgb", rgbChannels(colors.surface));
  style.setProperty("--surface-elevated", mixColors(colors.surface, colors.foreground, 0.015));
  style.setProperty("--surface-high", mixColors(colors.surface, colors.foreground, 0.04));
  style.setProperty("--surface-higher", mixColors(colors.surface, colors.foreground, 0.085));
  style.setProperty("--fg-rgb", rgbChannels(colors.foreground));
  style.setProperty("--text", colors.foreground);
  style.setProperty("--text-strong", mixColors(colors.foreground, strongTarget, 0.6));
  style.setProperty("--text-2", text2);
  style.setProperty("--text-3", text3);
  style.setProperty("--text-4", text4);
  style.setProperty("--accent", colors.accent);
  style.setProperty("--accent-rgb", rgbChannels(colors.accent));
  style.setProperty("--accent-text", accentText);
  style.setProperty("--accent-strong", accentStrong);
  style.setProperty("--accent-stronger", accentStronger);
  style.setProperty("--accent-ink", accentInk(colors.accent));
  style.setProperty("--danger", lightBg ? "#9a2a20" : "#ffb4aa");
  style.setProperty("--danger-rgb", lightBg ? "154, 42, 32" : "255, 130, 115");
  style.setProperty("--accent-tint", hexToRgba(colors.accent, 0.09));
  style.setProperty("--accent-border", hexToRgba(colors.accent, 0.2));
  style.setProperty("--border", `rgba(${rgbChannels(colors.foreground)}, ${lightBg ? 0.14 : 0.08})`);
  style.setProperty("--border-soft", `rgba(${rgbChannels(colors.foreground)}, ${lightBg ? 0.1 : 0.055})`);
  style.setProperty("--border-strong", `rgba(${rgbChannels(colors.foreground)}, ${lightBg ? 0.22 : 0.14})`);
  root.dataset.theme = preset;
  root.dataset.light = lightBg ? "true" : "false";
  root.style.colorScheme = lightBg ? "light" : "dark";

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", colors.bg);
  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) scheme.setAttribute("content", lightBg ? "light dark" : "dark");
}
