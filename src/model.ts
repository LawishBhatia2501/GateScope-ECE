import {
  Activity,
  Network,
  CircuitBoard,
  Binary,
  Cpu,
  Workflow,
  Orbit,
  Radio,
  Sigma,
  Shapes,
} from "lucide-react";
export const subjects = [
  "Signals & Systems",
  "Network Theory",
  "Analog Circuits",
  "Digital Circuits",
  "Electronic Devices",
  "Control Systems",
  "Electromagnetics",
  "Communications",
  "Engineering Maths",
  "General Aptitude",
];
export const symbols = [
  Activity,
  Network,
  CircuitBoard,
  Binary,
  Cpu,
  Workflow,
  Orbit,
  Radio,
  Sigma,
  Shapes,
];
export const years = [2026, 2025, 2024, 2023, 2022];
export type Q = {
  paper?: string;
  legacy?: boolean;
  printed?: number;
  requires?: string;
  id: string;
  number: number;
  subject: number;
  topic: string;
  year: number;
  kind: "NAT" | "MCQ" | "MSQ";
  marks: number;
  source?: string;
  page?: number;
  text?: string;
  options?: string[];
};
export type Verdict = {
  result: "correct" | "wrong" | "blank" | "bonus" | "blocked";
  thirds: number;
  answer: string;
  key?: string;
  why?: string;
};
export type Run = {
  paper?: string;
  visited?: string[];
  lastWrite?: string;
  elapsed?: Record<string, number>;
  token: string;
  title: string;
  ids: string[];
  index: number;
  answers: Record<string, string>;
  flags: string[];
  revealed: Record<string, Verdict>;
  started: number;
  end: number;
  version: number;
};
export type Report = Run & { finished: number; score: number; maximum: number };
export type Journal = Record<string, { bookmark?: boolean; note?: string }>;
export type State = {
  name: string | null;
  catalog: Q[];
  target: number;
  active: Run | null;
  journal: Journal;
  history: Report[];
  serverTime: number;
  expired: boolean;
};
export type Page =
  | "desk"
  | "bank"
  | "archive"
  | "lab"
  | "mock"
  | "revision"
  | "history"
  | "session"
  | "report";
export const names = {
  correct: "Correct",
  wrong: "Incorrect",
  blank: "Skipped",
  bonus: "Marks to all",
  blocked: "Linked answer excluded",
};
export const label = (q: Q) =>
  q.paper?.startsWith("mock-")
    ? "Mock " + q.paper.slice(-2) + " · Q" + q.number
    : q.legacy
      ? "EC " + q.paper + " · Q" + q.printed
      : q.year
        ? "EC " + q.year + " · Q" + q.number
        : "Drill " + q.number;
export const description = (error: unknown) =>
  error instanceof Error ? error.message : "Unable to connect.";
export const missed = (v?: Verdict) =>
  v?.result === "blocked" || v?.result === "wrong" || v?.result === "blank";
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  route: string,
  data?: object,
  timeout = 30000,
): Promise<T> {
  const res = await fetch(
    "/api/" + route,
    data
      ? {
          signal: AbortSignal.timeout(timeout),
          method: "POST",
          credentials: route.startsWith("guest/") ? "omit" : "same-origin",
          headers: { "Content-Type": "application/json", "X-GateScope": "1" },
          body: JSON.stringify(data),
        }
      : { signal: AbortSignal.timeout(timeout) },
  );
  if (!res.ok) {
    let detail = (await res.json().catch(() => null))?.detail;
    throw new ApiError(
      typeof detail === "string"
        ? detail
        : "Request failed. Check the connection or reload.",
      res.status,
    );
  }
  return res.json();
}
export const date = (t: number) =>
  new Date(t).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export const duration = (total: number) =>
  [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
