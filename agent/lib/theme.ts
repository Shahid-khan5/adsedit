// The app wears the colours of the brand. Every pair of colours is made readable here, whatever the brand uses.
type Rgb = [number, number, number];
const read = (hex: string): Rgb | undefined => (/^#[0-9a-f]{6}$/i.test(hex) ? ([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb) : undefined);
const write = (c: Rgb) => `#${c.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, part: number) => a.map((n, i) => n + (b[i]! - n) * part) as Rgb;
export const light = (c: Rgb) => {
  const [r, g, b] = c.map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: Rgb, b: Rgb) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const strong = ([r, g, b]: Rgb) => Math.max(r, g, b) - Math.min(r, g, b);
const black: Rgb = [17, 19, 24];
const white: Rgb = [255, 255, 255];

export type Theme = { ground: string; ink: string; soft: string; panel: string; line: string; act: string; onAct: string };

/** Nothing when the brand has no strong colour. Then the app keeps its own look. */
export function themeOf(colours: string[]): Theme | undefined {
  const all = colours.map(read).filter((c) => c !== undefined);
  const loud = all.filter((c) => strong(c) > 70 && light(c) > 0.03).sort((a, b) => strong(b) - strong(a))[0];
  // Quiet brands, such as brown and cream, get their dark colour as the room and their light one for buttons.
  const deep = all.filter((c) => strong(c) > 15 && light(c) < 0.05).sort((a, b) => strong(b) - strong(a))[0];
  const pale = all.filter((c) => light(c) > 0.35).sort((a, b) => strong(b) - strong(a))[0];
  if (!loud && !(deep && pale)) return undefined;
  const accent = loud ?? pale!;
  // A dark brand colour makes the best room. Without one, a very dark shade of the strong colour does.
  const dark = all.filter((c) => light(c) < 0.03).sort((a, b) => strong(b) - strong(a))[0] ?? (loud ? mix(loud, black, 0.88) : deep!);
  const ground = light(dark) < 0.004 ? mix(dark, accent, 0.06) : dark;
  const ink = mix(white, accent, 0.04);
  let act = accent;
  for (let i = 0; contrast(act, ground) < 4 && i < 12; i++) act = mix(act, white, 0.12);
  return {
    ground: write(ground), ink: write(ink), soft: write(mix(ink, ground, 0.32)), panel: write(mix(ground, white, 0.07)), line: write(mix(ground, white, 0.16)),
    act: write(act), // Pure black or white always reaches 4.5 to 1.
    onAct: contrast(act, [0, 0, 0]) >= contrast(act, white) ? "#000000" : "#ffffff",
  };
}
