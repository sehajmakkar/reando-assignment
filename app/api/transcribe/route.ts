import { listings } from "@/lib/listings";

const MAX_BYTES = 5_000_000;
/** Names Sarvam should expect to hear. The API accepts up to 50. */
const KEYTERMS = [
  ...new Set(["BHK", "lakh", "crore", "square feet", "sea facing", "carpet area", ...listings.flatMap((l) => [l.locality, l.city])]),
].slice(0, 50);

export async function POST(request: Request) {
  const audio = await request.blob().catch(() => null);
  if (!audio?.size) return Response.json({ error: "No audio was received." }, { status: 400 });
  if (audio.size > MAX_BYTES) return Response.json({ error: "That recording is too long." }, { status: 413 });

  // Sarvam expects a plain type such as audio/webm, without the codec suffix.
  const type = (request.headers.get("content-type") ?? "audio/webm").split(";")[0];
  const form = new FormData();
  form.append("file", new Blob([audio], { type }), type.includes("mp4") ? "speech.mp4" : "speech.webm");
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", "unknown");
  form.append("keyterms", JSON.stringify(KEYTERMS));

  try {
    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY ?? "" },
      body: form,
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Sarvam returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const { transcript } = await res.json();
    return Response.json({ transcript: transcript ?? "" });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Your speech could not be transcribed. Try again or type." }, { status: 502 });
  }
}
