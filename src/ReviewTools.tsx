import { type Report } from "./model";
import { RotateCcw } from "lucide-react";
const filters = [
  "All",
  "Incorrect",
  "Skipped",
  "Flagged",
  "Correct",
  "Over 3 min",
] as const;
export type ReviewFilter = (typeof filters)[number];
export function selectedQuestions(report: Report, filter: ReviewFilter) {
  return report.ids.filter((id) => {
    switch (filter) {
      case "All":
        return true;
      case "Flagged":
        return report.flags.includes(id);
      case "Over 3 min":
        return (report.elapsed?.[id] ?? 0) > 180000;
      case "Incorrect":
        return report.revealed[id].result === "wrong";
      case "Correct":
        return report.revealed[id].result === "correct";
      case "Skipped":
        return report.revealed[id].result === "blank";
    }
  });
}

export function ReviewTools({
  report,
  filter,
  change,
  retry,
}: {
  report: Report;
  filter: ReviewFilter;
  change: (v: ReviewFilter) => void;
  retry: () => void;
}) {
  return (
    <section className="section reviewTools">
      <div className="row">
        <h2>Question review</h2>
        {filter !== "All" && (
          <button className="link" onClick={retry}>
            <RotateCcw />
            Practice selection ({selectedQuestions(report, filter).length})
          </button>
        )}
      </div>
      <div
        className="reviewFilters"
        role="group"
        aria-label="Filter reviewed questions"
      >
        {filters.map((label) => {
          const count = selectedQuestions(report, label).length;
          return count > 0 ? (
            <button
              key={label}
              aria-pressed={filter === label}
              onClick={() => change(label)}
            >
              {label} <b>{count}</b>
            </button>
          ) : null;
        })}
      </div>
      {report.elapsed && (
        <small>
          Time includes revisits and any time away while a question was open.
        </small>
      )}
    </section>
  );
}
