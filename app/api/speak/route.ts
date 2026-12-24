import { toSpeech } from "@/lib/speech";

/** Riva: a Hindi-native voice, so Indian names sound right in English too. */
const VOICE_ID = "a631bc8b-ea1c-49bb-8dab-7a118afd11b8";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? toSpeech(body.text.trim()) : "";
  if (!text) return Response.json({ error: "There is nothing to read." }, { status: 400 });

  try {
    const res = await fetch("https://api.cartesia.ai/tts/bytes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CARTESIA_API_KEY}`,
        "Cartesia-Version": "2026-08-14",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: "sonic-3.6",
        transcript: text,
        voice: VOICE_ID,
        language: /[\u0900-\u097F]/.test(text) ? "hi" : "en",
        output_format: { container: "mp3", sample_rate: 44100, bit_rate: 128000 },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Cartesia returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return new Response(res.body, { headers: { "Content-Type": "audio/mpeg" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "The reply could not be read aloud." }, { status: 502 });
  }
}
