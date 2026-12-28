import { api, type Run, type Report } from "./model";

type Selection = Pick<Run, "title" | "paper" | "ids"> & { minutes: number };
type Edit = Pick<Run, "token" | "version" | "answers" | "flags" | "index"> & {
  action?: string;
  steps?: { index: number; at: number }[];
  write_id?: string;
};

// Guest attempts live only in this document. Never submit them to an account,
// even if another tab signs in and changes the browser's cookies.
let temporary: Run | undefined;
export async function beginAttempt(
  selection: Selection,
  guest: boolean,
  replace?: Run,
) {
  if (!guest)
    return api<Run>("start", {
      ...selection,
      replace: replace && { token: replace.token, version: replace.version },
    });
  const started = Date.now();
  const { minutes, ...paper } = selection;
  temporary = {
    ...paper,
    started,
    token: crypto.randomUUID(),
    end: minutes ? started + minutes * 60000 : 0,
    visited: selection.ids.slice(0, 1),
    answers: {},
    flags: [],
    revealed: {},
    index: 0,
    version: 0,
    ...(selection.paper ? { elapsed: {} } : {}),
  };
  return temporary;
}

export function isTemporary(run: Pick<Run, "token">) {
  return run.token === temporary?.token;
}

export async function updateAttempt(
  edit: Edit,
  timeout?: number,
): Promise<Run | Report> {
  if (!temporary || !isTemporary(edit)) return api("update", edit, timeout);
  const previous = temporary;
  const now = Date.now();
  const expired = previous.end > 0 && now >= previous.end;
  if (!expired && edit.action === "discard") {
    temporary = undefined;
    return previous;
  }
  const { answers, flags, index } = expired ? previous : edit;
  const next: Run = {
    ...previous,
    answers,
    flags,
    index,
    version: previous.version + 1,
    visited: [...new Set([...(previous.visited || []), previous.ids[index]])],
  };
  if (previous.elapsed) {
    const elapsed = { ...previous.elapsed };
    const last = previous.ids[previous.index];
    const spent = Object.values(elapsed).reduce((total, n) => total + n, 0);
    elapsed[last] =
      (elapsed[last] || 0) +
      Math.max(0, Math.min(now, previous.end) - previous.started - spent);
    next.elapsed = elapsed;
  }
  if (expired || edit.action === "submit" || edit.action === "check") {
    const check = !expired && edit.action === "check";
    const id = next.ids[index];
    const result = await api<Pick<Report, "revealed" | "score" | "maximum">>(
      "guest/grade",
      check
        ? { ids: [id], answers: { [id]: answers[id] } }
        : { ids: next.ids, answers },
      timeout,
    );
    if (!check) {
      temporary = undefined;
      return { ...next, ...result, finished: expired ? previous.end : now };
    }
    next.revealed = { ...previous.revealed, ...result.revealed };
  }
  temporary = next;
  return next;
}
