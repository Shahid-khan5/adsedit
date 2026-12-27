// Every model name and model limit lives here.
export const models = {
  main: "gemini-3.8-flash",
  backup: "gemini-3.7-flash",
  // Tried in this order. Each has its own limit at Google, so a busy one does not block the others.
  pictures: ["gemini-3.1-flash-lite-image", "gemini-3.1-flash-image", "gemini-3-pro-image"],
  // Google's own voices, in this order.
  voices: ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-tts", "gemini-2.5-pro-tts"],
  // Gemini 3.x answers only on the global endpoint.
  location: "global",
};

export const modelLimits = {
  // Waits before trying the main model again. After the last one, use the backup.
  retryWaitsMs: [1_000, 3_000, 8_000],
  // No first word after this time: ask the backup model too, and use whichever answers first.
  slowMs: 12_000,
  // Every request sent to Google counts, retries too. The count is in memory,
  // so a restart sets it back to 0.
  callsPerDay: Number(process.env.MODEL_CALLS_PER_DAY ?? 500),
};

export const designLimits = {
  // looks: how often a designer sees its ad. searches: for photos. runs: Python.
  sketch: { looks: 3, searches: 1, runs: 0 },
  full: { looks: 9, searches: 4, runs: 3 },
  // Every use of a tool counts. After this many, the designer is stopped.
  calls: 28,
  // The designer hears 14. A few more are let through.
  words: 20,
  // How often the reviewer can send an ad back because it is weak. Wrong facts are always sent back.
  reviews: 2,
};

export const photoLimits = {
  // Photos the designer sees after one search.
  shown: 9,
  // Searches a day, for all visitors together. Pexels allows 200 an hour and 20,000 a month.
  perDay: Number(process.env.PHOTO_SEARCHES_PER_DAY ?? 600),
};

export const imageLimits = {
  // Pictures drawn at the same time, for all visitors together. More only makes Google refuse them.
  atOnce: 2,
  // Waits after every model was busy.
  waitsMs: [5_000, 12_000, 20_000, 30_000],
  // New pictures per day, for all visitors together.
  perDay: Number(process.env.PICTURES_PER_DAY ?? 80),
  // Space for saved pictures. The oldest go first.
  maxBytes: 300_000_000,
};
