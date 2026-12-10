import { useMemo, useState } from "react";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const LEVEL_CLASSES = [
  "bg-rule/65 dark:bg-rule-dark/80",
  "bg-ink/20 dark:bg-chalk/20",
  "bg-ink/45 dark:bg-chalk/45",
  "bg-ink/70 dark:bg-chalk/70",
  "bg-ink dark:bg-chalk",
];

const RANGE_OPTIONS = [
  { id: "year", label: "365d", weeks: 53 },
  { id: "quarter", label: "90d", weeks: 13 },
  { id: "month", label: "30d", weeks: 5 },
];

function formatDateHeading(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ContributionHeatmap({
  days = [],
  selectedDate = null,
  onSelectDate,
}) {
  const [range, setRange] = useState("year");
  const [hoveredDay, setHoveredDay] = useState(null);

  const allWeeks = useMemo(() => {
    if (!days.length) return [];

    const firstWeekday = days[0].weekday ?? new Date(days[0].date).getUTCDay();
    const padded = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...days,
    ];

    const grouped = [];
    for (let i = 0; i < padded.length; i += 7) {
      grouped.push(padded.slice(i, i + 7));
    }
    return grouped;
  }, [days]);

  const visibleWeeks = useMemo(() => {
    const opt = RANGE_OPTIONS.find((r) => r.id === range) || RANGE_OPTIONS[0];
    return allWeeks.slice(-opt.weeks);
  }, [allWeeks, range]);

  const monthLabelByCol = useMemo(() => {
    const labels = new Map();
    let lastMonth = -1;
    let lastLabelCol = -10;
    visibleWeeks.forEach((week, colIdx) => {
      const firstRealDay = week.find(Boolean);
      if (!firstRealDay) return;
      const monthIdx = Number(firstRealDay.date.slice(5, 7)) - 1;
      if (monthIdx !== lastMonth) {
        if (colIdx - lastLabelCol >= 3) {
          labels.set(colIdx, MONTHS[monthIdx]);
          lastLabelCol = colIdx;
        }
        lastMonth = monthIdx;
      }
    });
    return labels;
  }, [visibleWeeks]);

  const visibleTotal = useMemo(() => {
    let total = 0;
    for (const week of visibleWeeks) {
      for (const day of week) {
        if (day) total += day.count;
      }
    }
    return total;
  }, [visibleWeeks]);

  const activeInspection = hoveredDay || (selectedDate ? days.find((d) => d.date === selectedDate) : null);

  if (!days.length) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
          {activeInspection ? (
            <>
              <span className="text-ink dark:text-chalk">
                {activeInspection.count} contribution
                {activeInspection.count === 1 ? "" : "s"}
              </span>{" "}
              on {formatDateHeading(activeInspection.date)}
            </>
          ) : (
            <>
              <span className="text-ink dark:text-chalk">{visibleTotal}</span>{" "}
              contributions in selected window
            </>
          )}
        </p>

        <div className="flex items-center gap-1 rounded-md border border-rule p-0.5 dark:border-rule-dark">
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                  active
                    ? "bg-ink text-paper dark:bg-chalk dark:text-charcoal"
                    : "text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-rule bg-paper-subtle/40 p-4 dark:border-rule-dark dark:bg-charcoal-subtle/40">
        <div className="overflow-x-auto pb-1">
          <div className="inline-block min-w-max">
            {/* Month labels */}
            <div
              className="mb-1.5 flex items-center gap-[2px] pl-[22px] font-mono text-[10px] leading-none text-ink-muted/80 dark:text-chalk-muted/75"
              aria-hidden="true"
            >
              {visibleWeeks.map((_, colIdx) => {
                const label = monthLabelByCol.get(colIdx);
                return (
                  <div
                    key={`m-${colIdx}`}
                    className="relative h-3.5 w-[10px] shrink-0 md:w-[9px]"
                  >
                    {label && (
                      <span className="absolute top-0 left-0 whitespace-nowrap">
                        {label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-1.5">
              {/* Weekday labels */}
              <div
                className="grid w-4 shrink-0 grid-rows-7 gap-[2px] font-mono text-[9px] leading-[10px] text-ink-muted/75 dark:text-chalk-muted/70 md:leading-[9px]"
                aria-hidden="true"
              >
                <span className="h-[10px] md:h-[9px]" />
                <span className="h-[10px] md:h-[9px]">Mo</span>
                <span className="h-[10px] md:h-[9px]" />
                <span className="h-[10px] md:h-[9px]">We</span>
                <span className="h-[10px] md:h-[9px]" />
                <span className="h-[10px] md:h-[9px]">Fr</span>
                <span className="h-[10px] md:h-[9px]" />
              </div>

              {/* Matrix */}
              <div
                className="flex gap-[2px]"
                role="grid"
                aria-label="GitHub contribution heatmap"
                onMouseLeave={() => setHoveredDay(null)}
              >
                {visibleWeeks.map((week, wIdx) => (
                  <div
                    key={wIdx}
                    className="grid grid-rows-7 gap-[2px]"
                    role="row"
                  >
                    {Array.from({ length: 7 }, (_, dIdx) => {
                      const day = week[dIdx];
                      if (!day) {
                        return (
                          <span
                            key={`pad-${wIdx}-${dIdx}`}
                            className="h-[10px] w-[10px] md:h-[9px] md:w-[9px]"
                            aria-hidden="true"
                          />
                        );
                      }

                      const isSelected = selectedDate === day.date;
                      const levelClass = LEVEL_CLASSES[day.level] || LEVEL_CLASSES[0];

                      return (
                        <button
                          key={day.date}
                          type="button"
                          onMouseEnter={() => setHoveredDay(day)}
                          onFocus={() => setHoveredDay(day)}
                          onClick={() => {
                            if (onSelectDate) {
                              onSelectDate(isSelected ? null : day.date);
                            }
                          }}
                          aria-label={`${day.count} contributions on ${day.date}`}
                          aria-pressed={isSelected}
                          className={`h-[10px] w-[10px] rounded-[2px] md:h-[9px] md:w-[9px] ${levelClass} ${
                            isSelected
                              ? "ring-1 ring-emerald-600 ring-offset-1 ring-offset-paper dark:ring-emerald-400 dark:ring-offset-charcoal"
                              : "hover:ring-1 hover:ring-ink/50 dark:hover:ring-chalk/50"
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2.5 text-[11px] text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
          <span>
            {selectedDate ? (
              <button
                type="button"
                onClick={() => onSelectDate?.(null)}
                className="editorial-link font-mono text-ink dark:text-chalk"
              >
                Clear date filter ({selectedDate})
              </button>
            ) : (
              "Click any square to filter matching activity below."
            )}
          </span>

          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <span>Less</span>
            {LEVEL_CLASSES.map((cls, idx) => (
              <span
                key={idx}
                className={`h-[9px] w-[9px] rounded-[2px] ${cls}`}
                aria-hidden="true"
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
