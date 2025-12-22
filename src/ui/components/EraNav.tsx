import { useMemo } from "react";
import type { Era } from "../../core/types";
import { formatYear } from "../../core/utils";

export type EraNavItem = Pick<Era, "id" | "name" | "startYear" | "endYear">;

export function EraNav(props: {
  eras: EraNavItem[];
  activeYear: number | null;
  onJumpToYear: (year: number) => void;
}) {
  const erasSorted = useMemo(() => {
    return [...props.eras].sort((a, b) => a.startYear - b.startYear);
  }, [props.eras]);

  const activeEraId = useMemo(() => {
    if (props.activeYear == null) return null;
    const y = props.activeYear;
    const hit = erasSorted.find((e) => y >= e.startYear && y <= e.endYear);
    return hit?.id ?? null;
  }, [erasSorted, props.activeYear]);

  return (
    <div className="eraNavWrap" role="navigation" aria-label="朝代导航">
      <div className="eraNavRow">
        {erasSorted.map((e) => {
          const mid = Math.round((e.startYear + e.endYear) / 2);
          const active = activeEraId === e.id;
          return (
            <button
              key={e.id}
              className={`eraPill ${active ? "eraPillActive" : ""}`}
              onClick={() => props.onJumpToYear(mid)}
              title={`${e.name}（${formatYear(e.startYear)} - ${formatYear(e.endYear)}）`}
            >
              {e.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}


