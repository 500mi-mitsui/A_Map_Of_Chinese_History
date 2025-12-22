import type { Event, Topic } from "./types";
import { normalizeText } from "./utils";

export type Filters = {
  query: string;
  topics: Set<Topic>;
};

export function filterEvents(events: Event[], filters: Filters) {
  const q = normalizeText(filters.query);
  const hasQ = q.length > 0;
  const hasTopic = filters.topics.size > 0;

  if (!hasQ && !hasTopic) return events;

  return events.filter((e) => {
    if (hasTopic) {
      let ok = false;
      for (const t of e.topics) {
        if (filters.topics.has(t)) {
          ok = true;
          break;
        }
      }
      if (!ok) return false;
    }

    if (!hasQ) return true;

    const hay = normalizeText(
      [
        e.title,
        e.summary,
        e.detail ?? "",
        (e.persons ?? []).join(" "),
        (e.places ?? []).join(" ")
      ].join(" ")
    );
    return hay.includes(q);
  });
}


