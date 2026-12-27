export type Category = "all" | "bakery" | "software" | "flowers";

export type GalleryItem = {
  file: string;
  category: Exclude<Category, "all">;
  brand: string;
  angle: string;
  prompt: string;
  alt: string;
};

export const gallery: GalleryItem[] = [
  {
    file: "bakery-1",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "Baked while you slept",
    prompt: "I run a small bakery in Galway. Sourdough every morning from 6am, €5 a loaf. People order by WhatsApp.",
    alt: "Ad: Baked while you slept. A loaf of sourdough in a baker's hands.",
  },
  {
    file: "dawloom-1",
    category: "software",
    brand: "Dawloom",
    angle: "Offline resilience",
    prompt: "https://dawloom.com — highlight that our café POS keeps selling even when the internet drops.",
    alt: "Ad: The internet is down. She is still selling.",
  },
  {
    file: "flowers-2",
    category: "flowers",
    brand: "Flor de Azahar",
    angle: "Seasonal offer · 25 €",
    prompt: "Local flower shop in Madrid. Fresh seasonal bouquets for €25, same-day delivery if ordered before 1pm.",
    alt: "Ad: Ramo fresco de temporada, 25 €. A large bouquet on a coral background.",
  },
  {
    file: "bakery-2",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "Just add butter",
    prompt: "I run a small bakery in Galway. Sourdough every morning from 6am, €5 a loaf.",
    alt: "Ad: Just add butter. A slice of sourdough with butter.",
  },
  {
    file: "dawloom-2",
    category: "software",
    brand: "Dawloom",
    angle: "Outgrew spreadsheets",
    prompt: "https://dawloom.com — target small business owners drowning in Excel order sheets.",
    alt: "Ad: Your business outgrew Excel. A list of order files.",
  },
  {
    file: "flowers-1",
    category: "flowers",
    brand: "Flor de Azahar",
    angle: "Same-day urgency",
    prompt: "Local flower shop in Madrid. Same-day birthday bouquet delivery if ordered before 1pm, €25.",
    alt: "Ad: ¿Cumpleaños hoy? Llega a tiempo. A chat with a photo of the bouquet.",
  },
  {
    file: "bakery-3",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "WhatsApp ordering",
    prompt: "I run a small bakery in Galway. People reserve loaves by sending a WhatsApp message.",
    alt: "Ad: Keep one for me? A message above a sliced loaf.",
  },
  {
    file: "dawloom-3",
    category: "software",
    brand: "Dawloom",
    angle: "Sketch to app",
    prompt: "https://dawloom.com — custom internal apps built around how your business actually works.",
    alt: "Ad: You draw it. We build it. A hand sketches an app on paper.",
  },
  {
    file: "flowers-3",
    category: "flowers",
    brand: "Flor de Azahar",
    angle: "Order before 13:00",
    prompt: "Local flower shop in Madrid. Fresh seasonal bouquets for €25, delivered today.",
    alt: "Ad: Pide antes de las 13:00. A ticket for a 25 € bouquet.",
  },
  {
    file: "bakery-4",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "Morning ritual",
    prompt: "I run a small bakery in Galway. Fresh sourdough every morning from 6am, €5 a loaf.",
    alt: "Bakery sourdough ad",
  },
  {
    file: "bakery-5",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "Crust close-up",
    prompt: "I run a small bakery in Galway. Artisan sourdough crust, baked fresh at 6am.",
    alt: "Bakery crust ad",
  },
  {
    file: "bakery-6",
    category: "bakery",
    brand: "Harbour Crumb",
    angle: "6am fresh loaves",
    prompt: "I run a small bakery in Galway. Sourdough every morning from 6am, €5 a loaf.",
    alt: "Bakery fresh loaves ad",
  },
];

export const dawloomColours = ["#e8641b", "#1b1917", "#f4efe6", "#444a35", "#8b3a62"];

export const faqItems = [
  ["Do I need a website?", "No. Say what you sell, what it costs, and who buys it. If something is missing, AdsEdit asks."],
  ["Can I use my own logo and photos?", "Yes. Attach your logo, product photos, or a PDF. AdsEdit uses your real photos and pulls prices straight from your files."],
  ["How long does it take?", "You see six sketches in a couple of minutes. Finishing the ones you select takes a few minutes more, and you can watch each designer work live."],
  ["Which languages can it write?", "It writes ads in the language your buyers speak while chatting with you in your own language."],
  ["Does it post the ads for me?", "No. You download clean 1080×1350 PNGs and copy the text into Meta Ads Manager yourself, so nothing runs without you."],
  ["How do I know which ad works?", "Drop your Meta Ads Manager CSV into the Results tab. AdsEdit calculates which ads to keep, which to stop, and when it is still too early to tell."],
  ["What does it cost?", "Free while in preview, with a shared daily generation limit. Connected accounts like ElevenLabs and Higgsfield use your own credits and always ask before spending."],
] as const;
