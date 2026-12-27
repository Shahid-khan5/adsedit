import { z } from "zod";

/** The ways an ad can work. Each ad in a set uses another one, so a set never looks like one template. */
export const formats = {
  "photo": "One strong photo fills the canvas and makes people want the thing. The headline is 2 to 5 words and says something the photo does not",
  "moment": "A photo of the exact moment in the buyer's day when they need this, and a headline that names that moment",
  "message": "One message in the customer's own words, in a large bubble or phone notification, over a photo",
  "truth": "The buyer's everyday annoyance shown so exactly that they laugh, built in code to look like the real thing: a phone lock screen, a search box, a chat, a desktop with files, a page of a paper notebook. Never plain boxes with rows of words",
  "made by hand": "Something drawn or built in code that lies on a real photo, such as a sketch on paper, a note on a door, a label on a jar",
  "words": "Only words, so large that they fill the canvas from edge to edge, on a strong colour. Only when the line is so good that a picture would weaken it",
} as const;

export const adFields = {
  format: z.enum(Object.keys(formats) as [keyof typeof formats]).describe(Object.entries(formats).map(([name, what]) => `${name}: ${what}`).join(". ")),
  idea: z.string().max(60).describe("The moment or feeling this ad is about, in English, 2 to 5 words. Not a feature"),
  headline: z.string().min(3).max(48).describe("The large words in the ad, in the customers' language. 2 to 7 words that a person would say out loud"),
  text: z.string().min(10).max(125).describe("Text above the ad, in the customers' language. Aim for 90 characters. 125 is the most"),
  button: z.string().max(20).describe("Meta button in the customers' language, for example 'Comprar' or 'Más información'"),
  concept: z.string().min(40).max(600).describe("What people see, in English, like you describe a film still: who or what, where, the light, how close. Then where the headline stands. For example 'A slice of sourdough with cold butter, from above, so close that the plate runs out of the picture. The headline stands on the empty part of the plate'"),
  background: z.string().max(60).describe("One of the brand's colours as #rrggbb. Give each ad a different one, and at least one strong colour. Without a website, choose clear colours that fit the product"),
};

// The headlines in our own examples. A model that sees a good line likes to use it again.
const ours = ["Baked while you slept", "Just add butter", "Keep one for me", "The internet is down. She is still selling", "Your business outgrew Excel", "You draw it. We build it"];
const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ");
/** Headlines that are ours, or ours with one or two other words. */
export const copied = (headlines: string[]) =>
  headlines.filter((headline) => {
    const words = letters(headline);
    return ours.some((line) => {
      const known = letters(line);
      return known.filter((w) => words.includes(w)).length >= known.length - (known.length > 4 ? 1 : 0) && words.length <= known.length + 2;
    });
  });

/** Faults that nobody may see, not even in a sketch: no words at all, or words that vanish in the background. */
export const broken = (problems: string[]) => problems.some((p) => /no words that people can see/.test(p) || Number(/hard to read: (\d+)%/.exec(p)?.[1] ?? 0) >= 60);

// 6:00 is the same as 6, and 5,00 the same as 5.
const numbers = (text: string) => (text.match(/\d+(?:[.,:]\d+)*/g) ?? []).map((n) => n.replace(/[.,:]00$/, "").replace(/[.,:]/g, ""));

/** Numbers in the ad that neither the website nor the user gave. An ad must never invent one. */
export function missingNumbers(source: string, words: string): string[] {
  const known = new Set(numbers(source));
  return [...new Set(numbers(words))].filter((n) => !known.has(n));
}
