import type { Listing } from "./listings";
import type { ComparisonRow, Filters, Match } from "./search";

/** What the client sends back each turn, so the server can stay stateless. */
export type ChatContext = {
  shownIds: string[];
  comparedIds: string[];
  filters: Filters | null;
  history: { role: "user" | "assistant"; text: string }[];
};

export type ChatRequest = { message: string; context: ChatContext };

export type ChatReply = {
  text: string;
  matches?: Match[];
  comparison?: { homes: Listing[]; rows: ComparisonRow[] };
  shownIds: string[];
  comparedIds: string[];
  filters: Filters | null;
};
