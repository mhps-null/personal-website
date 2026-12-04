import { useState } from "react";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const parseMonthDate = (dateStr) => {
  if (!dateStr) return new Date();
  const [y, m] = dateStr.split("-").map(Number);
  if (!y || !m) return new Date();
  return new Date(y, m - 1, 1);
};

export default function CustomCalendar({ selectedDate, onSelectDate }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const now = new Date();
  const wibTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const [nowH, nowM] = wibTime.split(":").map(Number);
  const isOperatingEndedToday = nowH * 60 + nowM >= 21 * 60 - 15;

  const [currentMonth, setCurrentMonth] = useState(() =>
    parseMonthDate(selectedDate)
  );

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const formatDateStr = (y, m, d) => {
    const mm = String(m + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  };

  const daysGrid = [];
  for (let i = 0; i < firstDay; i++) {
    daysGrid.push({ type: "empty", key: `empty-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month, day);
    dateObj.setHours(0, 0, 0, 0);

    const dateStr = formatDateStr(year, month, day);
    const isToday = dateObj.getTime() === today.getTime();
    const isPast = dateObj < today || (isToday && isOperatingEndedToday);
    const isSelected = selectedDate === dateStr;
    const accessibleLabel = dateObj.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    daysGrid.push({
      type: "day",
      dayNumber: day,
      dateStr,
      accessibleLabel,
      isPast,
      isToday,
      isSelected,
      key: `day-${day}`,
    });
  }

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-ink dark:text-chalk">
          {MONTH_NAMES[month]} {year}
        </h3>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-rule/60 hover:text-ink dark:text-chalk-muted dark:hover:bg-rule-dark dark:hover:text-chalk"
            aria-label="Previous month"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-rule/60 hover:text-ink dark:text-chalk-muted dark:hover:bg-rule-dark dark:hover:text-chalk"
            aria-label="Next month"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="mb-1 grid grid-cols-7 text-center font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/70"
        aria-hidden="true"
      >
        {DAY_NAMES.map((name) => (
          <div key={name} className="py-1">
            {name}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {daysGrid.map((item) => {
          if (item.type === "empty") {
            return <div key={item.key} className="h-8" aria-hidden="true" />;
          }

          const {
            dayNumber,
            dateStr,
            accessibleLabel,
            isPast,
            isToday,
            isSelected,
          } = item;

          return (
            <button
              key={item.key}
              type="button"
              disabled={isPast}
              onClick={() => onSelectDate(dateStr)}
              aria-label={accessibleLabel}
              aria-pressed={isSelected}
              className={`relative flex h-8 items-center justify-center rounded-md text-xs ${
                isSelected
                  ? "bg-ink font-medium text-paper dark:bg-chalk dark:text-charcoal"
                  : isPast
                  ? "cursor-not-allowed text-ink-muted/30 dark:text-chalk-muted/25"
                  : "text-ink hover:bg-rule/60 dark:text-chalk dark:hover:bg-rule-dark"
              }`}
            >
              <span>{dayNumber}</span>
              {isToday && !isSelected && (
                <span
                  className="absolute bottom-1 h-1 w-1 rounded-full bg-ink dark:bg-chalk"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
