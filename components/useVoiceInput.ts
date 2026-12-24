"use client";

import { useEffect, useRef, useState } from "react";

/** Sarvam accepts 30 seconds per request, so stop before that. */
const MAX_MS = 25_000;
const PREVIEW_EVERY_MS = 900;

async function transcribe(audio: Blob) {
  const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": audio.type }, body: audio });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return (data.transcript as string).trim();
}

/** "edit" puts the words in the input box. "send" asks the question straight away. */
export type Finish = "edit" | "send";

/**
 * Tap to start, then finish by editing or sending. While recording, the audio so far is transcribed
 * about once a second for the live preview. The full recording gives the final text.
 */
export function useVoiceInput(onFinal: (text: string, finish: Finish) => void) {
  const [state, setState] = useState<"idle" | "listening" | "finishing">("idle");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false);
  /** Reaching the time limit counts as "edit", so nothing is sent without a tap. */
  const finish = useRef<Finish>("edit");

  useEffect(
    () => () => {
      const r = recorder.current;
      if (!r) return;
      r.onstop = null;
      if (r.state !== "inactive") r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function start() {
    if (starting.current || state !== "idle") return;
    starting.current = true;
    finish.current = "edit";
    setError("");
    setPreview("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      let previewing = false;
      let stopped = false;
      const soFar = () => new Blob(chunks, { type: r.mimeType });

      r.ondataavailable = async (e) => {
        if (e.data.size) chunks.push(e.data);
        if (stopped || previewing || r.state !== "recording") return;
        previewing = true;
        try {
          const text = await transcribe(soFar());
          if (!stopped && text) setPreview(text);
        } catch {
          // A missed preview is harmless: the next one or the final pass covers it.
        } finally {
          previewing = false;
        }
      };
      const timer = setTimeout(() => r.state === "recording" && r.stop(), MAX_MS);
      r.onstop = async () => {
        stopped = true;
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        setState("finishing");
        try {
          const text = await transcribe(soFar());
          if (text) {
            setPreview(text);
            onFinal(text, finish.current);
          } else setError("I didn't catch that. Try again or type.");
        } catch (e) {
          setError(e instanceof Error && e.message ? e.message : "Your speech could not be transcribed. Try again or type.");
        } finally {
          setPreview("");
          setState("idle");
        }
      };
      recorder.current = r;
      r.start(PREVIEW_EVERY_MS);
      setState("listening");
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError" ? "Microphone access is blocked. Allow it in the address bar, or type instead."
        : name === "NotFoundError" ? "No microphone was found. Type instead."
        : "The microphone could not start. Type instead.",
      );
    } finally {
      starting.current = false;
    }
  }

  function stop(how: Finish) {
    if (recorder.current?.state !== "recording") return;
    finish.current = how;
    recorder.current.stop();
  }

  return { state, preview, error, start, stop };
}
