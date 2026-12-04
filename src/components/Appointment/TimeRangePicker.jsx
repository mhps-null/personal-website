import { useState, useMemo } from "react";

const DAY_START_MINUTES = 7 * 60; // 07:00
const DAY_END_MINUTES = 21 * 60; // 21:00
const DURATION_PRESETS = [
  { label: "30m", mins: 30 },
  { label: "1h", mins: 60 },
  { label: "1.5h", mins: 90 },
  { label: "2h", mins: 120 },
];

const minutesToTime = (totalMins) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins));
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
};

// Explicit 24-hour options (07:00 .. 21:00 in 15-min steps) — consistent across all locales
const START_TIME_OPTIONS = [];
for (let m = DAY_START_MINUTES; m <= DAY_END_MINUTES - 15; m += 15) {
  START_TIME_OPTIONS.push(minutesToTime(m));
}

const END_TIME_OPTIONS = [];
for (let m = DAY_START_MINUTES + 15; m <= DAY_END_MINUTES; m += 15) {
  END_TIME_OPTIONS.push(minutesToTime(m));
}

const timeToMinutes = (timeStr) => {
  if (!timeStr || !timeStr.includes(":")) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const formatDuration = (startStr, endStr) => {
  const diff = timeToMinutes(endStr) - timeToMinutes(startStr);
  if (diff <= 0) return "Invalid";

  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
};

const formatDateShort = (dateStr) => {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

const getWibNow = () => {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const timeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const [h, m] = timeStr.split(":").map(Number);
  return {
    dateStr,
    timeStr,
    nowMinutes: h * 60 + m,
  };
};

const getInitialSlot = (date) => {
  const { dateStr, nowMinutes } = getWibNow();
  if (date === dateStr) {
    const nextStart = Math.max(
      DAY_START_MINUTES,
      Math.ceil((nowMinutes + 15) / 30) * 30
    );
    if (nextStart < 20 * 60) {
      return {
        start: minutesToTime(nextStart),
        end: minutesToTime(nextStart + 60),
      };
    }
  }
  return { start: "13:00", end: "14:00" };
};

export default function TimeRangePicker({
  selectedDate,
  busySlots = [],
  isLoading = false,
  onConfirmRange,
}) {
  const [startTime, setStartTime] = useState(
    () => getInitialSlot(selectedDate).start
  );
  const [endTime, setEndTime] = useState(() => getInitialSlot(selectedDate).end);

  const quickSlots = useMemo(() => {
    const { dateStr, nowMinutes } = getWibNow();
    const earliest =
      selectedDate === dateStr
        ? Math.max(DAY_START_MINUTES, Math.ceil((nowMinutes + 15) / 30) * 30)
        : 9 * 60;

    const candidates = [
      9 * 60,
      11 * 60 + 30,
      13 * 60,
      14 * 60,
      17 * 60,
      19 * 60,
    ].filter((start) => start >= earliest && start + 60 <= DAY_END_MINUTES);

    const parsedBusy = busySlots.map((slot) => ({
      start: timeToMinutes(slot.start),
      end: timeToMinutes(slot.end),
    }));

    const available = [];
    for (const start of candidates) {
      const end = start + 60;
      const overlaps = parsedBusy.some(
        (slot) => start < slot.end && end > slot.start
      );
      if (!overlaps) {
        available.push({
          start: minutesToTime(start),
          end: minutesToTime(end),
        });
      }
      if (available.length >= 3) break;
    }
    return available;
  }, [selectedDate, busySlots]);

  const conflict = useMemo(() => {
    const { dateStr, nowMinutes } = getWibNow();
    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);

    if (selectedDate < dateStr) {
      return "Selected date has already passed";
    }

    if (selectedDate === dateStr) {
      if (nowMinutes >= DAY_END_MINUTES - 15) {
        return "Operating hours for today have ended (07:00–21:00 WIB)";
      }
      if (startMin < nowMinutes) {
        return `Start time (${startTime} WIB) has already passed`;
      }
    }

    if (startMin < DAY_START_MINUTES) {
      return "Start time cannot be earlier than 07:00 WIB";
    }

    if (endMin > DAY_END_MINUTES) {
      return "End time cannot be later than 21:00 WIB";
    }

    if (endMin <= startMin) {
      return "End time must be after start time";
    }

    if (endMin - startMin < 15) {
      return "Minimum duration is 15 minutes";
    }

    if (endMin - startMin > 240) {
      return "Maximum duration is 4 hours";
    }

    for (const slot of busySlots) {
      const slotStart = timeToMinutes(slot.start);
      const slotEnd = timeToMinutes(slot.end);
      if (startMin < slotEnd && endMin > slotStart) {
        return `Overlaps with busy slot (${slot.start}–${slot.end} WIB)`;
      }
    }

    return null;
  }, [selectedDate, startTime, endTime, busySlots]);

  const totalDayMins = DAY_END_MINUTES - DAY_START_MINUTES;
  const getTimelinePercent = (timeStr) => {
    const m = timeToMinutes(timeStr);
    const clamped = Math.max(DAY_START_MINUTES, Math.min(DAY_END_MINUTES, m));
    return ((clamped - DAY_START_MINUTES) / totalDayMins) * 100;
  };

  const selectedStartPercent = getTimelinePercent(startTime);
  const selectedWidthPercent = Math.max(
    0,
    getTimelinePercent(endTime) - selectedStartPercent
  );
  const currentDurationMins =
    timeToMinutes(endTime) - timeToMinutes(startTime);

  const applyDuration = (mins) => {
    const startMin = timeToMinutes(startTime);
    const nextEnd = Math.min(DAY_END_MINUTES, startMin + mins);
    setEndTime(minutesToTime(nextEnd));
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-sm font-medium text-ink dark:text-chalk">
          {formatDateShort(selectedDate)}
        </h4>
        <span className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
          {formatDuration(startTime, endTime)}
        </span>
      </div>

      {/* Minimal Day Timeline */}
      <div className="space-y-1.5">
        <div
          className="flex justify-between font-mono text-[10px] text-ink-muted/80 dark:text-chalk-muted/70"
          aria-hidden="true"
        >
          <span>07:00</span>
          <span>14:00</span>
          <span>21:00</span>
        </div>

        <div
          className="relative h-5 w-full overflow-hidden rounded border border-rule bg-paper dark:border-rule-dark dark:bg-charcoal"
          aria-label="Daily availability timeline from 07:00 to 21:00 WIB"
        >
          {!isLoading &&
            busySlots.map((slot, idx) => {
              const left = getTimelinePercent(slot.start);
              const width = getTimelinePercent(slot.end) - left;
              return (
                <div
                  key={`${slot.start}-${slot.end}-${idx}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  className="busy-hatch absolute inset-y-0 border-x border-ink-muted/25 dark:border-chalk-muted/25"
                  title={`Busy: ${slot.start}–${slot.end} WIB`}
                />
              );
            })}

          {selectedWidthPercent > 0 && (
            <div
              style={{
                left: `${selectedStartPercent}%`,
                width: `${Math.max(1.5, selectedWidthPercent)}%`,
              }}
              className={`absolute inset-y-0.5 rounded-[2px] ${
                conflict
                  ? "bg-red-600/80 dark:bg-red-400/80"
                  : "bg-ink dark:bg-chalk"
              }`}
              title={`Selected: ${startTime}–${endTime} WIB`}
            />
          )}
        </div>

        <div className="flex items-center gap-4 text-[11px] text-ink-muted dark:text-chalk-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-ink dark:bg-chalk" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="busy-hatch h-2 w-2 rounded-[2px] border border-ink-muted/30" />
            Busy
          </span>
        </div>
      </div>

      {/* Quick Open Slots */}
      {quickSlots.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-ink-muted dark:text-chalk-muted">
            Open:
          </span>
          {quickSlots.map((slot) => {
            const isActive =
              startTime === slot.start && endTime === slot.end;
            return (
              <button
                key={`${slot.start}-${slot.end}`}
                type="button"
                onClick={() => {
                  setStartTime(slot.start);
                  setEndTime(slot.end);
                }}
                className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                  isActive
                    ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                    : "border-rule bg-paper text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
                }`}
              >
                {slot.start}–{slot.end}
              </button>
            );
          })}
        </div>
      )}

      {/* Explicit 24-Hour Time Selectors */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex h-5 items-center">
            <label
              htmlFor="schedule-start-time"
              className="block whitespace-nowrap text-xs text-ink-muted dark:text-chalk-muted"
            >
              Start
            </label>
          </div>
          <select
            id="schedule-start-time"
            name="startTime"
            value={startTime}
            onChange={(e) => {
              const nextStart = e.target.value;
              setStartTime(nextStart);
              if (timeToMinutes(endTime) <= timeToMinutes(nextStart)) {
                const nextEnd = Math.min(
                  DAY_END_MINUTES,
                  timeToMinutes(nextStart) + 60
                );
                setEndTime(minutesToTime(nextEnd));
              }
            }}
            className="h-9 w-full rounded-md border border-rule bg-paper px-2.5 font-mono text-xs text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk"
          >
            {START_TIME_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className="flex h-5 items-center justify-between gap-1">
            <label
              htmlFor="schedule-end-time"
              className="block whitespace-nowrap text-xs text-ink-muted dark:text-chalk-muted"
            >
              End
            </label>
            <div className="flex items-center gap-0.5">
              {DURATION_PRESETS.map((preset) => {
                const isSelected = currentDurationMins === preset.mins;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyDuration(preset.mins)}
                    className={`rounded px-1 py-0.5 font-mono text-[10px] ${
                      isSelected
                        ? "bg-ink text-paper dark:bg-chalk dark:text-charcoal"
                        : "text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
          <select
            id="schedule-end-time"
            name="endTime"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="h-9 w-full rounded-md border border-rule bg-paper px-2.5 font-mono text-xs text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk"
          >
            {END_TIME_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action / Conflict */}
      {conflict ? (
        <p
          role="alert"
          className="text-xs text-red-700 dark:text-red-400"
        >
          {conflict}.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
            {startTime}–{endTime} WIB
          </span>
          <button
            type="button"
            onClick={() =>
              onConfirmRange({
                startTime,
                endTime,
                duration: formatDuration(startTime, endTime),
              })
            }
            className="inline-flex h-9 items-center rounded-md bg-ink px-3.5 text-xs font-medium text-paper hover:opacity-85 dark:bg-chalk dark:text-charcoal"
          >
            Continue to book →
          </button>
        </div>
      )}
    </div>
  );
}
