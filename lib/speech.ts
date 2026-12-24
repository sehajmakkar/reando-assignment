/** Rewrites on-screen text so it sounds natural when read aloud. */
export function toSpeech(text: string) {
  return text
    .replace(/₹\s?([\d.,]+)\s*Cr\b/g, "$1 crore rupees")
    .replace(/₹\s?([\d.,]+)\s*Lakh\b/g, "$1 lakh rupees")
    .replace(/₹\s?([\d.,]+)/g, "$1 rupees")
    .replace(/\bsq\.? ft\b/g, "square feet")
    .replace(/\bBHK\b/g, "B H K")
    .slice(0, 400);
}
