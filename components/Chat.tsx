"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatContext, ChatReply } from "@/lib/chat";
import { formatBedrooms, formatPrice, viewLabel } from "@/lib/listings";
import type { Match } from "@/lib/search";
import { useVoiceInput } from "./useVoiceInput";

type Message = { role: "user" | "assistant"; text: string; reply?: ChatReply; failed?: boolean };

const EXAMPLES = [
  "400 sq ft flat in Mumbai with a sea view and balcony",
  "200 sq ft property with large bathrooms",
  "Peaceful home for my parents under 2.5 crore",
];

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
  const log = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const soundOn = useRef(true);
  const field = useRef<HTMLInputElement>(null);
  /** True while the input box holds words that were spoken, so the reply is still read aloud. */
  const draftSpoken = useRef(false);
  const voice = useVoiceInput((text, finish) => {
    if (finish === "send") return send(text, true);
    draftSpoken.current = true;
    setInput((typed) => [typed.trim(), text].filter(Boolean).join(" ").slice(0, 500));
    field.current?.focus();
  });
  const listening = voice.state !== "idle";

  useEffect(() => {
    // Put the latest question at the top so the answer is read from its start.
    const box = log.current;
    const questions = box?.querySelectorAll<HTMLElement>("[data-question]");
    const latest = questions?.[questions.length - 1];
    if (box && latest) box.scrollTop += latest.getBoundingClientRect().top - box.getBoundingClientRect().top - 20;
  }, [messages, busy]);

  useEffect(() => {
    if (listening && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [listening, voice.preview]);

  useEffect(() => () => player.current?.pause(), []);

  function hush() {
    player.current?.pause();
    player.current = null;
  }

  /** Replies to spoken questions are read aloud. The text is already on screen if this fails. */
  async function speak(text: string) {
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok || !soundOn.current) return;
      hush();
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audio.onended = audio.onpause = () => URL.revokeObjectURL(url);
      player.current = audio;
      await audio.play();
    } catch (error) {
      console.warn("Could not read the reply aloud", error);
    }
  }

  async function send(raw: string, spoken = false) {
    const message = raw.trim();
    if (!message || busy) return;
    const previous = messages.findLast((m) => m.reply)?.reply;
    const context: ChatContext = {
      shownIds: previous?.shownIds ?? [],
      comparedIds: previous?.comparedIds ?? [],
      filters: previous?.filters ?? null,
      history: messages.filter((m) => !m.failed).slice(-4).map(({ role, text }) => ({ role, text })),
    };
    setMessages((m) => [...m, { role: "user", text: message }]);
    if (message === input.trim()) {
      setInput("");
      draftSpoken.current = false;
    }
    hush();
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, context }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages((m) => [...m, { role: "assistant", text: data.text, reply: data }]);
      if (spoken && soundOn.current) speak(data.text);
    } catch (error) {
      const text = error instanceof Error && error.message ? error.message : "The connection failed. Send it again.";
      setMessages((m) => [...m, { role: "assistant", text, failed: true }]);
      setInput(message);
      draftSpoken.current = spoken;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Property companion" className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div ref={log} aria-live="polite" className="flex-1 space-y-5 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div>
            <h2 className="text-xl font-semibold">What are you looking for?</h2>
            <p className="mt-1 text-muted">Describe the home in your own words. I can find homes, compare them and answer questions.</p>
            <ul className="mt-5 space-y-2">
              {EXAMPLES.map((e) => (
                <li key={e}>
                  <button disabled={busy || listening} onClick={() => send(e)} className="w-full rounded-md border border-line px-4 py-3 text-left hover:border-accent focus-visible:outline-2 focus-visible:outline-accent">
                    {e}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p key={i} data-question className="ml-auto w-fit max-w-[85%] rounded-lg bg-accent px-4 py-2.5 text-white">{m.text}</p>
          ) : (
            <div key={i} className="space-y-3">
              <p className={m.failed ? "text-danger" : ""}>{m.text}</p>
              {m.reply?.matches && <Results matches={m.reply.matches} />}
              {m.reply?.comparison && <Comparison {...m.reply.comparison} />}
            </div>
          ),
        )}
        {listening && (
          <div className="ml-auto w-fit max-w-[85%] rounded-lg border border-dashed border-accent px-4 py-2.5">
            <p className="text-sm text-accent">{voice.state === "listening" ? "Listening" : "Finishing"}</p>
            <p>{voice.preview || "Your words will appear here."}</p>
          </div>
        )}
        {busy && <p className="text-muted">Looking through the listings…</p>}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (listening) voice.stop("send");
          else send(input, draftSpoken.current);
        }}
        className="flex flex-wrap gap-2 border-t border-line p-3"
      >
        {voice.error && <p role="alert" className="w-full px-1 text-sm text-danger">{voice.error}</p>}
        <button
          type="button"
          disabled={busy || voice.state === "finishing"}
          onClick={() => {
            if (listening) return voice.stop("edit");
            hush();
            voice.start();
          }}
          className={`rounded-md border px-4 font-medium disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent ${listening ? "border-danger bg-danger text-white" : "border-line text-accent hover:border-accent"}`}
        >
          {listening ? "Stop and edit" : "Speak"}
        </button>
        <input
          ref={field}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (!e.target.value.trim()) draftSpoken.current = false;
          }}
          maxLength={500}
          aria-label="Your question"
          placeholder="2 BHK in Powai under 3 crore"
          className="min-w-0 flex-1 rounded-md border border-line px-4 py-2.5 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
        />
        <button disabled={busy || voice.state === "finishing" || (!listening && !input.trim())} className="rounded-md bg-accent px-5 font-medium text-white disabled:opacity-50">
          {listening ? "Send now" : "Send"}
        </button>
        <label className="flex w-full items-center gap-2 px-1 text-sm text-muted">
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => {
              setSound(e.target.checked);
              soundOn.current = e.target.checked;
              if (!e.target.checked) hush();
            }}
            className="accent-accent"
          />
          Read replies to spoken questions aloud
        </label>
      </form>
    </section>
  );
}

function Results({ matches }: { matches: Match[] }) {
  return (
    <ol className="divide-y divide-line rounded-md border border-line">
      {matches.map(({ listing: l, misses }, i) => (
        <li key={l.id} className="flex gap-3 p-3">
          <span className="w-5 shrink-0 text-right font-semibold tabular-nums text-accent">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3">
              <h3 className="font-medium">{l.title}</h3>
              <p className="shrink-0 font-semibold tabular-nums">{formatPrice(l.price)}</p>
            </div>
            <p className="text-sm text-muted">{l.locality}, {l.city}</p>
            <p className="mt-1 text-sm">
              {[
                formatBedrooms(l.bedrooms),
                `${l.areaSqft.toLocaleString("en-IN")} sq ft`,
                viewLabel[l.view],
                l.balconies ? "Balcony" : "No balcony",
                l.largestBathroomSqft ? `Largest bathroom ${l.largestBathroomSqft} sq ft` : "Bathroom size not listed",
              ].join(" · ")}
            </p>
            {misses.length > 0 && <p className="mt-1 text-sm text-danger">{misses.join(" · ")}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Comparison({ homes, rows }: NonNullable<ChatReply["comparison"]>) {
  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line align-top">
              <th scope="col" className="p-3 font-normal text-muted">Compare</th>
              {homes.map((h) => (
                <th key={h.id} scope="col" className="min-w-36 p-3 font-medium">
                  {h.title}
                  <span className="block font-normal text-muted">{h.locality}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-line align-top last:border-0">
                <th scope="row" className="p-3 font-normal text-muted">{r.label}</th>
                {r.values.map((v, i) => (
                  <td key={i} className={`p-3 tabular-nums ${r.best.includes(i) ? "font-semibold text-accent" : ""}`}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">Bold blue marks the lowest price, newest building or largest size.</p>
    </div>
  );
}
