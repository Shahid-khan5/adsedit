// Draws the pictures of ads made before ads were code. New ads are finished pictures already.
import type { OldAd as Ad } from "../../agent/lib/ads";

export const WIDTH = 1080;
export const HEIGHT = 1350;
const PAD = 72;
const font = (size: number, weight = 600) => `${weight} ${size}px "Geist Variable", "Geist", system-ui, sans-serif`;

/** Black or white, whichever is easier to read on this colour. */
export function textOn(hex: string): "#ffffff" | "#111214" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (light + 0.05) >= (light + 0.05) / 0.056 ? "#ffffff" : "#111214";
}

type Box = { x: number; y: number; w: number; h: number };
type C = CanvasRenderingContext2D;

const tighten = (c: C, size: number) => {
  // Large type needs less space between the letters.
  c.letterSpacing = `${(-0.035 * size).toFixed(1)}px`;
};

function wrap(c: C, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Fills the box with the picture, cutting off what does not fit. */
function picture(c: C, image: HTMLImageElement, box: Box, radius = 0) {
  const scale = Math.max(box.w / image.width, box.h / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  c.save();
  c.beginPath();
  c.roundRect(box.x, box.y, box.w, box.h, radius);
  c.clip();
  c.drawImage(image, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  c.restore();
}

/** The largest size where the headline fits the box in at most three lines. */
function fitHeadline(c: C, text: string, box: { w: number; h: number }, largest: number) {
  for (let size = largest; ; size -= 4) {
    c.font = font(size);
    tighten(c, size);
    const lines = wrap(c, text, box.w);
    const fits = lines.length <= 3 && lines.length * size * 1.04 <= box.h && lines.every((l) => c.measureText(l).width <= box.w);
    if (fits || size <= 44) return { size, lines, height: lines.length * size * 1.04 };
  }
}

function headline(c: C, fitted: ReturnType<typeof fitHeadline>, x: number, top: number) {
  c.font = font(fitted.size);
  tighten(c, fitted.size);
  c.textBaseline = "alphabetic";
  fitted.lines.forEach((l, i) => c.fillText(l, x, top + fitted.size * (0.8 + i * 1.04)));
}

/** Price, then deadline, on one line. The baseline is at y. */
function facts(c: C, ad: Ad, y: number) {
  c.textBaseline = "alphabetic";
  let x = PAD;
  if (ad.price) {
    c.font = font(52);
    tighten(c, 40);
    c.fillText(ad.price, x, y);
    x += c.measureText(ad.price).width + 32;
  }
  if (ad.deadline) {
    c.letterSpacing = "0px";
    for (let size = 36; size >= 24; size -= 2) {
      c.font = font(size, 450);
      if (c.measureText(ad.deadline).width <= WIDTH - PAD - x) break;
    }
    c.fillText(ad.deadline, x, y);
  }
}

/** Draws the finished ad. The same drawing is shown on the page and downloaded, and the text is always exact. */
export async function drawAd(canvas: HTMLCanvasElement, ad: Ad): Promise<void> {
  const image = new Image();
  image.src = ad.image;
  await Promise.all([image.decode(), document.fonts.load(font(100), ad.headline), document.fonts.load(font(40, 450), ad.deadline ?? "a")]);
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d")!;
  const hasFacts = Boolean(ad.price || ad.deadline);
  const inner = WIDTH - PAD * 2;

  if (ad.layout === "photo") {
    picture(c, image, { x: 0, y: 0, w: WIDTH, h: HEIGHT });
    const fitted = fitHeadline(c, ad.headline, { w: inner, h: 380 }, 116);
    const bottom = HEIGHT - PAD - (hasFacts ? 100 : 0);
    const top = bottom - fitted.height;
    // Dark enough behind the words to read them on any photo, and clear above.
    const shade = c.createLinearGradient(0, top - 330, 0, HEIGHT);
    shade.addColorStop(0, "rgba(8,9,11,0)");
    shade.addColorStop(0.45, "rgba(8,9,11,0.55)");
    shade.addColorStop(1, "rgba(8,9,11,0.86)");
    c.fillStyle = shade;
    c.fillRect(0, top - 330, WIDTH, HEIGHT - top + 330);
    c.fillStyle = "#ffffff";
    headline(c, fitted, PAD - 4, top);
    if (hasFacts) facts(c, ad, HEIGHT - PAD);
    return;
  }

  const ink = textOn(ad.colour);
  c.fillStyle = ad.colour;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  if (ad.layout === "poster") {
    const photo = { x: 40, y: 0, w: WIDTH - 80, h: 750 };
    photo.y = HEIGHT - 40 - photo.h;
    picture(c, image, photo, 28);
    const fitted = fitHeadline(c, ad.headline, { w: inner, h: photo.y - PAD - (hasFacts ? 150 : 60) }, 124);
    c.fillStyle = ink;
    headline(c, fitted, PAD - 4, PAD);
    if (hasFacts) facts(c, ad, photo.y - 48);
    return;
  }

  picture(c, image, { x: 0, y: 0, w: WIDTH, h: 810 });
  const fitted = fitHeadline(c, ad.headline, { w: inner, h: HEIGHT - 810 - PAD * 2 - (hasFacts ? 90 : 0) }, 112);
  c.fillStyle = ink;
  headline(c, fitted, PAD - 4, 810 + PAD - 8);
  if (hasFacts) facts(c, ad, HEIGHT - PAD);
}
