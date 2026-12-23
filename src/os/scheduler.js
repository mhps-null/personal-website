// Haris OS & Professional Mode — Live Google Calendar Appointment Scheduler
// Faithful vanilla-JS implementation of Haris's production appointment system:
// - GET  https://contact-form-worker.mhps-null.workers.dev/api/calendar/availability?date=YYYY-MM-DD
// - POST https://contact-form-worker.mhps-null.workers.dev/api/calendar/book
// - Interactive monthly calendar (Asia/Jakarta WIB), 07:00–21:00 visual timeline with busy hatching,
//   quick open slots, 15-min Start/End selectors + 30m/1h/1.5h/2h presets, live conflict validation,
//   and native <dialog> booking modal (Online Google Meet vs In-Person + Add to Google Calendar).
// - Strict in-place DOM updates (zero scroll jumps, zero wiped drafts).

export const WORKER_BASE = "https://contact-form-worker.mhps-null.workers.dev";
export const MEET_URL = "https://meet.google.com/son-wahu-bhf";
export const MEET_DISPLAY = "meet.google.com/son-wahu-bhf";
export const OWNER_EMAIL = "mharisputras@std.stei.itb.ac.id";

const DAY_START = 7 * 60;  // 07:00 WIB
const DAY_END = 21 * 60;   // 21:00 WIB
const TOTAL_MIN = DAY_END - DAY_START; // 840 minutes
const MAX_ADVANCE_DAYS = 60;

const FALLBACK_BUSY = [
  { start: "10:00", end: "11:30" },
  { start: "15:30", end: "17:00" },
];

const QUICK_CANDIDATES = ["09:00", "11:30", "13:00", "14:00", "17:00", "19:00"];

const DURATION_PRESETS = [
  { label: "30m", min: 30 },
  { label: "1h", min: 60 },
  { label: "1.5h", min: 90 },
  { label: "2h", min: 120 },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SVG_EXT = `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 2h6v6M10 2L3 9"/></svg>`;
const SVG_CHEV_L = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5"/></svg>`;
const SVG_CHEV_R = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>`;
const SVG_CHECK = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 4.5"/></svg>`;

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toMin(t) {
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function fromMin(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function formatDuration(min) {
  if (min <= 0) return "0m";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function makeDateStr(y, mZeroIdx, d) {
  return `${y}-${pad2(mZeroIdx + 1)}-${pad2(d)}`;
}

function parseDateStr(str) {
  const [y, m, d] = str.split("-").map(Number);
  return { y, m: m - 1, d };
}

function addDaysToDateStr(str, delta) {
  const { y, m, d } = parseDateStr(str);
  const dt = new Date(Date.UTC(y, m, d + delta));
  return makeDateStr(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

function dayOfWeekUTC(str) {
  const { y, m, d } = parseDateStr(str);
  return new Date(Date.UTC(y, m, d)).getUTCDay();
}

function formatShortDate(str) {
  const { m, d } = parseDateStr(str);
  const dow = DAYS_SHORT[dayOfWeekUTC(str)];
  return `${dow}, ${MONTHS_SHORT[m]} ${d}`;
}

function formatLongDate(str) {
  const { y, m, d } = parseDateStr(str);
  const dow = DAYS_LONG[dayOfWeekUTC(str)];
  return `${dow}, ${MONTHS_LONG[m]} ${d}, ${y}`;
}

export function getJakartaNow() {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const y = Number(map.year);
    const m = Number(map.month) - 1;
    const d = Number(map.day);
    const h = Number(map.hour) % 24;
    const min = Number(map.minute);
    return { y, m, d, dateStr: makeDateStr(y, m, d), totalMin: h * 60 + min };
  } catch {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const wib = new Date(utc + 7 * 3600000);
    return {
      y: wib.getFullYear(),
      m: wib.getMonth(),
      d: wib.getDate(),
      dateStr: makeDateStr(wib.getFullYear(), wib.getMonth(), wib.getDate()),
      totalMin: wib.getHours() * 60 + wib.getMinutes(),
    };
  }
}

function getInitialDate() {
  const now = getJakartaNow();
  if (now.totalMin >= DAY_END - 15) {
    return addDaysToDateStr(now.dateStr, 1);
  }
  return now.dateStr;
}

function buildTimeOptions(minStart, minEnd, step = 15) {
  const opts = [];
  for (let t = minStart; t <= minEnd; t += step) {
    opts.push(fromMin(t));
  }
  return opts;
}

const START_OPTIONS = buildTimeOptions(DAY_START, DAY_END - 15, 15);
const END_OPTIONS = buildTimeOptions(DAY_START + 15, DAY_END, 15);

function buildGoogleCalendarUrl({ date, startTime, endTime, topic, name, notes, meetingType, location, meetUrl }) {
  const dCompact = date.replaceAll("-", "");
  const sCompact = `${startTime.replace(":", "")}00`;
  const eCompact = `${endTime.replace(":", "")}00`;
  const title = topic ? `${topic} — with Haris` : `Appointment with Haris (${name || "Guest"})`;
  const loc = meetingType === "online" ? (meetUrl || MEET_URL) : (location || "Bandung, Indonesia");
  const detailsParts = [
    `Booked with Muhammad Haris Putra Sulastianto (${OWNER_EMAIL})`,
    meetingType === "online" ? `Google Meet: ${meetUrl || MEET_URL}` : `Location: ${location || "TBD"}`,
    notes ? `\nNotes:\n${notes}` : "",
  ].filter(Boolean);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${dCompact}T${sCompact}/${dCompact}T${eCompact}`,
    ctz: "Asia/Jakarta",
    location: loc,
    details: detailsParts.join("\n"),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function validateSelection(dateStr, startTime, endTime, busySlots) {
  const now = getJakartaNow();
  const maxDateStr = addDaysToDateStr(now.dateStr, MAX_ADVANCE_DAYS);
  if (dateStr < now.dateStr) {
    return { valid: false, reason: "Cannot book a date in the past." };
  }
  if (dateStr > maxDateStr) {
    return { valid: false, reason: `Bookings are open up to ${MAX_ADVANCE_DAYS} days ahead.` };
  }
  const s = toMin(startTime);
  const e = toMin(endTime);
  if (s < DAY_START || e > DAY_END) {
    return { valid: false, reason: "Available hours are 07:00–21:00 WIB." };
  }
  if (e <= s) {
    return { valid: false, reason: "End time must be after start time." };
  }
  const dur = e - s;
  if (dur < 15) {
    return { valid: false, reason: "Minimum appointment duration is 15 minutes." };
  }
  if (dur > 240) {
    return { valid: false, reason: "Maximum appointment duration is 4 hours." };
  }
  if (dateStr === now.dateStr && s <= now.totalMin) {
    return { valid: false, reason: "Selected start time has already passed (WIB)." };
  }
  for (const slot of busySlots) {
    const bs = toMin(slot.start);
    const be = toMin(slot.end);
    if (s < be && e > bs) {
      return { valid: false, reason: `Conflicts with busy slot ${slot.start}–${slot.end} WIB.` };
    }
  }
  return { valid: true, durationMin: dur, durationLabel: formatDuration(dur) };
}

function computeQuickSlots(dateStr, busySlots) {
  const now = getJakartaNow();
  const res = [];
  for (const cand of QUICK_CANDIDATES) {
    const s = toMin(cand);
    const e = s + 60;
    if (e > DAY_END) continue;
    if (dateStr === now.dateStr && s <= now.totalMin + 15) continue;
    const conflict = busySlots.some((b) => s < toMin(b.end) && e > toMin(b.start));
    if (!conflict) {
      res.push({ start: cand, end: fromMin(e) });
      if (res.length >= 3) break;
    }
  }
  return res;
}

function pickFirstValidSlot(dateStr, busySlots) {
  const quick = computeQuickSlots(dateStr, busySlots);
  if (quick.length) return quick[0];
  // Fallback sweep every 30 min for any 1h or 30m open window
  const now = getJakartaNow();
  for (const dur of [60, 30]) {
    for (let s = DAY_START; s + dur <= DAY_END; s += 30) {
      if (dateStr === now.dateStr && s <= now.totalMin + 15) continue;
      const e = s + dur;
      if (!busySlots.some((b) => s < toMin(b.end) && e > toMin(b.start))) {
        return { start: fromMin(s), end: fromMin(e) };
      }
    }
  }
  return { start: "13:00", end: "14:00" };
}

let instanceCounter = 0;

/**
 * Mounts Haris's full live Google Calendar Appointment Scheduler inside `root`.
 * Supports `variant: "os"` (Haris OS pixel window) and `variant: "pro"` (Professional Mode).
 */
export function mountSchedulerWidget(root, { variant = "os", audio = null, getTheme = null, initialSlot = null } = {}) {
  const uid = `sched-${++instanceCounter}`;
  const isPro = variant === "pro";

  const initialDate = initialSlot?.date || getInitialDate();
  const parsedInit = parseDateStr(initialDate);

  const state = {
    selectedDate: initialDate,
    viewYear: parsedInit.y,
    viewMonth: parsedInit.m,
    startTime: initialSlot?.startTime || "13:00",
    endTime: initialSlot?.endTime || "14:00",
    userEditedTime: Boolean(initialSlot?.startTime && initialSlot?.endTime),
    busySlots: [],
    status: "syncing", // syncing | live | fallback
    abortCtrl: null,
    destroyed: false,
    modalOpen: false,
    meetingType: "online", // online | offline
    submitting: false,
    submitError: "",
    confirmedBooking: null,
  };

  const playSfx = (name) => {
    try { audio?.playSfx?.(name); } catch {}
  };

  // --- Render static outer scaffold ONCE (all subsequent changes update in-place!) ---
  root.innerHTML = `
    <div class="sched-widget is-${variant}" data-sched-root>
      ${!isPro ? `
        <div class="sched-top-bar">
          <h2 class="section-h2">Schedule an appointment</h2>
          <span class="sched-sync-inline mono-xs" data-sync-badge aria-live="polite">
            <i class="sched-sync-dot" aria-hidden="true"></i>
            <span data-sync-text>Syncing…</span>
          </span>
        </div>
      ` : `
        <div class="sched-pro-status-row">
          <span class="pro-code-meta">Asia/Jakarta (WIB / GMT+7) · 07:00–21:00</span>
          <span class="sched-sync-inline pro-code-meta" data-sync-badge aria-live="polite">
            <i class="sched-sync-dot" aria-hidden="true"></i>
            <span data-sync-text>Syncing…</span>
          </span>
        </div>
      `}

      <div class="sched-split">
        <!-- Left: Monthly Interactive Calendar (Frameless, separated by hairline) -->
        <section class="sched-cal-pane" aria-label="Choose appointment date">
          <div class="sched-cal-header">
            <button type="button" class="sched-nav-btn" data-cal-prev aria-label="Previous month">${SVG_CHEV_L}</button>
            <strong class="sched-month-title" data-cal-month-label></strong>
            <button type="button" class="sched-nav-btn" data-cal-next aria-label="Next month">${SVG_CHEV_R}</button>
          </div>
          <div class="sched-weekdays" aria-hidden="true">
            ${WEEKDAYS.map((w) => `<span>${w}</span>`).join("")}
          </div>
          <div class="sched-days-grid" data-cal-days role="grid" aria-label="Calendar dates"></div>
          <div class="sched-cal-foot">
            <span class="sched-today-key"><i class="sched-dot-key" aria-hidden="true"></i> Today</span>
            <button type="button" class="sched-jump-today" data-jump-today>Jump to today</button>
          </div>
        </section>

        <!-- Right: Day Timeline + Quick Open Slots + Exact 24h Time Range Picker -->
        <section class="sched-time-pane" aria-label="Choose appointment time">
          <div class="sched-time-head">
            <div class="sched-date-heading" data-picked-date></div>
            <div class="sched-busy-summary" data-busy-summary>Checking Google Calendar…</div>
          </div>

          <!-- Visual 07:00–21:00 WIB Timeline -->
          <div class="sched-timeline-wrap">
            <div class="sched-timeline-bar" data-timeline-bar aria-label="Day availability timeline from 07:00 to 21:00 WIB">
              <div class="sched-tl-ticks" aria-hidden="true">
                <i style="left:25%"></i>
                <i style="left:50%"></i>
                <i style="left:75%"></i>
              </div>
              <div class="sched-tl-busy-layer" data-tl-busy></div>
              <div class="sched-tl-selected" data-tl-selected></div>
            </div>
            <div class="sched-tl-scale">
              <span>07:00</span>
              <span>10:30</span>
              <span>14:00</span>
              <span>17:30</span>
              <span>21:00 WIB</span>
            </div>
          </div>

          <!-- Quick Open 1h Slots -->
          <div class="sched-quick-row">
            <span class="sched-quick-lbl">Open</span>
            <div class="sched-quick-chips" data-quick-slots></div>
          </div>

          <!-- Explicit 24-Hour Start & End Selectors + Duration Presets -->
          <div class="sched-pickers-grid">
            <div class="sched-select-group">
              <label class="sched-field-lbl" for="${uid}-start">Start</label>
              <select id="${uid}-start" class="sched-select" data-start-select>
                ${START_OPTIONS.map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
            <div class="sched-select-group">
              <div class="sched-end-top">
                <label class="sched-field-lbl" for="${uid}-end">End</label>
                <div class="sched-presets" role="group" aria-label="Duration presets">
                  ${DURATION_PRESETS.map((p) => `<button type="button" class="sched-preset-btn" data-preset="${p.min}">${p.label}</button>`).join("")}
                </div>
              </div>
              <select id="${uid}-end" class="sched-select" data-end-select>
                ${END_OPTIONS.map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
          </div>

          <!-- Validation Readout & Single Focal Primary CTA -->
          <div class="sched-action-bar">
            <div class="sched-feedback" data-sched-feedback aria-live="polite"></div>
            <button type="button" class="${isPro ? "pro-btn pro-btn-primary" : "px-btn px-btn-primary"} sched-book-cta" data-open-booking>
              Continue to book →
            </button>
          </div>
        </section>
      </div>
    </div>
  `;

  // --- Create native top-layer <dialog> for BookingModal (reusable, cleaned up on destroy!) ---
  const dialog = document.createElement("dialog");
  dialog.className = `sched-modal is-${variant}`;
  dialog.setAttribute("aria-labelledby", `${uid}-modal-title`);
  dialog.innerHTML = `
    <div class="sched-modal-frame">
      <header class="sched-modal-head">
        <div>
          <h3 id="${uid}-modal-title" class="sched-modal-title" data-modal-title>Book appointment</h3>
          <div class="sched-modal-slot" data-modal-slot></div>
        </div>
        <button type="button" class="sched-modal-close" data-modal-close aria-label="Close booking dialog">×</button>
      </header>

      <!-- Form State -->
      <form class="sched-modal-body" data-booking-form novalidate>
        <div class="sched-type-row">
          <span class="sched-field-lbl">Meeting format</span>
          <div class="sched-type-seg" role="group" aria-label="Meeting format">
            <button type="button" class="sched-type-btn is-active" data-mtype="online" aria-pressed="true">Online (Meet)</button>
            <button type="button" class="sched-type-btn" data-mtype="offline" aria-pressed="false">In-person</button>
          </div>
        </div>

        <div class="sched-meet-box" data-meet-preview>
          <div class="sched-meet-info">
            <span class="sched-meet-lbl">Google Meet room</span>
            <code class="sched-meet-url">${MEET_DISPLAY}</code>
          </div>
          <button type="button" class="${isPro ? "pro-btn pro-btn-sm" : "px-btn"}" data-copy-meet>Copy link</button>
        </div>

        <div class="sched-form-field" data-loc-field hidden>
          <label class="sched-field-lbl" for="${uid}-loc">Location <span aria-hidden="true">*</span></label>
          <input id="${uid}-loc" name="location" type="text" class="${isPro ? "pro-input" : "px-input"}" placeholder="e.g. Labtek V ITB, Bandung, or cafe address" maxlength="140" />
        </div>

        <div class="sched-form-two">
          <div class="sched-form-field">
            <label class="sched-field-lbl" for="${uid}-name">Your name <span aria-hidden="true">*</span></label>
            <input id="${uid}-name" name="name" type="text" class="${isPro ? "pro-input" : "px-input"}" placeholder="Alex Pratama" required maxlength="80" autocomplete="name" />
          </div>
          <div class="sched-form-field">
            <label class="sched-field-lbl" for="${uid}-email">Email <span class="sched-opt">(optional, for invite)</span></label>
            <input id="${uid}-email" name="email" type="email" class="${isPro ? "pro-input" : "px-input"}" placeholder="you@company.com" maxlength="120" autocomplete="email" />
          </div>
        </div>

        <div class="sched-form-field">
          <label class="sched-field-lbl" for="${uid}-topic">Topic</label>
          <input id="${uid}-topic" name="topic" type="text" class="${isPro ? "pro-input" : "px-input"}" placeholder="Internship interview, project collaboration, or technical chat" maxlength="120" />
        </div>

        <div class="sched-form-field">
          <label class="sched-field-lbl" for="${uid}-notes">Notes <span class="sched-opt">(optional)</span></label>
          <textarea id="${uid}-notes" name="notes" rows="3" class="${isPro ? "pro-textarea" : "px-textarea"}" placeholder="Agenda, links, or anything helpful to prepare..." maxlength="500"></textarea>
        </div>

        <div class="sched-modal-err" data-modal-err role="alert" hidden></div>

        <div class="sched-modal-foot">
          <button type="button" class="${isPro ? "pro-btn" : "px-btn"}" data-modal-cancel>Cancel</button>
          <button type="submit" class="${isPro ? "pro-btn pro-btn-primary" : "px-btn px-btn-primary"}" data-modal-submit>Confirm appointment</button>
        </div>
      </form>

      <!-- Confirmed State -->
      <div class="sched-modal-body sched-confirmed" data-booking-confirmed hidden>
        <div class="sched-ok-banner">
          <span class="sched-ok-icon" aria-hidden="true">${SVG_CHECK}</span>
          <div>
            <strong>Appointment booked on Google Calendar</strong>
            <p>Your event is scheduled and Haris has been notified.</p>
          </div>
        </div>

        <dl class="sched-confirm-dl" data-confirm-summary></dl>

        <div class="sched-confirm-actions" data-confirm-actions></div>
      </div>
    </div>
  `;
  document.body.appendChild(dialog);

  // Cache DOM refs
  const syncBadgeEl = root.querySelector("[data-sync-badge]");
  const syncTextEl = root.querySelector("[data-sync-text]");
  const calMonthLabelEl = root.querySelector("[data-cal-month-label]");
  const calPrevBtn = root.querySelector("[data-cal-prev]");
  const calNextBtn = root.querySelector("[data-cal-next]");
  const calDaysEl = root.querySelector("[data-cal-days]");
  const jumpTodayBtn = root.querySelector("[data-jump-today]");

  const pickedDateEl = root.querySelector("[data-picked-date]");
  const busySummaryEl = root.querySelector("[data-busy-summary]");
  const tlBusyEl = root.querySelector("[data-tl-busy]");
  const tlSelectedEl = root.querySelector("[data-tl-selected]");
  const quickSlotsEl = root.querySelector("[data-quick-slots]");
  const startSelect = root.querySelector("[data-start-select]");
  const endSelect = root.querySelector("[data-end-select]");
  const feedbackEl = root.querySelector("[data-sched-feedback]");
  const openBookingBtn = root.querySelector("[data-open-booking]");

  const modalTitleEl = dialog.querySelector("[data-modal-title]");
  const modalSlotEl = dialog.querySelector("[data-modal-slot]");
  const bookingForm = dialog.querySelector("[data-booking-form]");
  const confirmedBox = dialog.querySelector("[data-booking-confirmed]");
  const meetPreviewEl = dialog.querySelector("[data-meet-preview]");
  const locFieldEl = dialog.querySelector("[data-loc-field]");
  const locInput = dialog.querySelector(`#${uid}-loc`);
  const copyMeetBtn = dialog.querySelector("[data-copy-meet]");
  const modalErrEl = dialog.querySelector("[data-modal-err]");
  const modalSubmitBtn = dialog.querySelector("[data-modal-submit]");
  const confirmSummaryEl = dialog.querySelector("[data-confirm-summary]");
  const confirmActionsEl = dialog.querySelector("[data-confirm-actions]");

  function syncDialogTheme() {
    if (isPro) {
      const theme = getTheme ? getTheme() : (document.getElementById("clean-doc-layer")?.dataset.proTheme || "light");
      dialog.dataset.proTheme = theme;
    } else {
      delete dialog.dataset.proTheme;
    }
  }

  function renderSyncBadge() {
    syncBadgeEl.dataset.status = state.status;
    if (state.status === "syncing") syncTextEl.textContent = "Syncing calendar…";
    else if (state.status === "live") syncTextEl.textContent = "Live · Google Calendar";
    else syncTextEl.textContent = "Offline · Sample slots";
  }

  function renderCalendar() {
    const now = getJakartaNow();
    const todayStr = now.dateStr;
    const todayClosed = now.totalMin >= DAY_END - 15;
    const maxDateStr = addDaysToDateStr(todayStr, MAX_ADVANCE_DAYS);
    const maxParsed = parseDateStr(maxDateStr);

    calMonthLabelEl.textContent = `${MONTHS_LONG[state.viewMonth]} ${state.viewYear}`;

    const atMinMonth = state.viewYear < now.y || (state.viewYear === now.y && state.viewMonth <= now.m);
    const atMaxMonth = state.viewYear > maxParsed.y || (state.viewYear === maxParsed.y && state.viewMonth >= maxParsed.m);
    calPrevBtn.disabled = atMinMonth;
    calNextBtn.disabled = atMaxMonth;

    const firstDow = new Date(Date.UTC(state.viewYear, state.viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(state.viewYear, state.viewMonth + 1, 0)).getUTCDate();

    const cells = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push(`<span class="sched-day-pad" aria-hidden="true"></span>`);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = makeDateStr(state.viewYear, state.viewMonth, day);
      const isToday = dStr === todayStr;
      const isSelected = dStr === state.selectedDate;
      const isPast = dStr < todayStr || (isToday && todayClosed);
      const isTooFar = dStr > maxDateStr;
      const disabled = isPast || isTooFar;

      cells.push(`
        <button
          type="button"
          class="sched-day-btn ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}"
          data-cal-date="${dStr}"
          ${disabled ? "disabled" : ""}
          aria-label="${formatLongDate(dStr)}${isToday ? " (Today)" : ""}${disabled ? " — unavailable" : ""}"
          aria-pressed="${isSelected}"
        >
          <span>${day}</span>
          ${isToday ? `<i class="sched-today-dot" aria-hidden="true"></i>` : ""}
        </button>
      `);
    }
    calDaysEl.innerHTML = cells.join("");

    calDaysEl.querySelectorAll("[data-cal-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextDate = btn.dataset.calDate;
        if (!nextDate || nextDate === state.selectedDate) return;
        state.selectedDate = nextDate;
        state.userEditedTime = false;
        playSfx("click");
        renderCalendar();
        fetchAvailability(nextDate);
      });
    });
  }

  function renderTimePanel() {
    pickedDateEl.textContent = formatShortDate(state.selectedDate);

    if (state.status === "syncing") {
      busySummaryEl.textContent = "Checking Google Calendar FreeBusy…";
    } else if (state.busySlots.length === 0) {
      busySummaryEl.textContent = "All hours open (07:00–21:00 WIB)";
    } else {
      busySummaryEl.textContent = `${state.busySlots.length} busy block${state.busySlots.length > 1 ? "s" : ""} synced`;
    }

    // Sync select values
    startSelect.value = state.startTime;
    endSelect.value = state.endTime;

    const sMin = toMin(state.startTime);
    const eMin = toMin(state.endTime);
    const durMin = Math.max(0, eMin - sMin);

    // Sync duration presets
    root.querySelectorAll("[data-preset]").forEach((btn) => {
      const pMin = Number(btn.dataset.preset);
      btn.classList.toggle("is-active", durMin === pMin);
      btn.disabled = sMin + pMin > DAY_END;
    });

    // Render busy blocks on visual 07:00–21:00 timeline
    tlBusyEl.innerHTML = state.busySlots.map((slot) => {
      const bs = Math.max(DAY_START, toMin(slot.start));
      const be = Math.min(DAY_END, toMin(slot.end));
      if (be <= bs) return "";
      const leftPct = ((bs - DAY_START) / TOTAL_MIN) * 100;
      const widthPct = ((be - bs) / TOTAL_MIN) * 100;
      return `<div class="sched-tl-busy-block" style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%;" title="Busy ${esc(slot.start)}–${esc(slot.end)} WIB"></div>`;
    }).join("");

    // Validate current range
    const check = validateSelection(state.selectedDate, state.startTime, state.endTime, state.busySlots);

    // Render selected block on timeline
    if (eMin > sMin) {
      const clS = Math.max(DAY_START, Math.min(DAY_END, sMin));
      const clE = Math.max(DAY_START, Math.min(DAY_END, eMin));
      const leftPct = ((clS - DAY_START) / TOTAL_MIN) * 100;
      const widthPct = ((clE - clS) / TOTAL_MIN) * 100;
      tlSelectedEl.hidden = false;
      tlSelectedEl.style.left = `${leftPct.toFixed(2)}%`;
      tlSelectedEl.style.width = `${widthPct.toFixed(2)}%`;
      tlSelectedEl.classList.toggle("is-conflict", !check.valid);
    } else {
      tlSelectedEl.hidden = true;
    }

    // Render Quick Open 1h chips
    const quick = computeQuickSlots(state.selectedDate, state.busySlots);
    if (quick.length) {
      quickSlotsEl.innerHTML = quick.map((slot) => {
        const isActive = state.startTime === slot.start && state.endTime === slot.end;
        return `<button type="button" class="sched-quick-chip ${isActive ? "is-active" : ""}" data-qstart="${slot.start}" data-qend="${slot.end}">${slot.start}</button>`;
      }).join("");
      quickSlotsEl.querySelectorAll("[data-qstart]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.startTime = btn.dataset.qstart;
          state.endTime = btn.dataset.qend;
          state.userEditedTime = true;
          playSfx("click");
          renderTimePanel();
        });
      });
    } else {
      quickSlotsEl.innerHTML = `<span class="sched-quick-none">No default 1h slots — pick any custom range below</span>`;
    }

    // Feedback & CTA
    if (check.valid) {
      feedbackEl.className = "sched-feedback is-ok";
      feedbackEl.textContent = `${state.startTime}–${state.endTime} WIB (${check.durationLabel})`;
      openBookingBtn.disabled = false;
    } else {
      feedbackEl.className = "sched-feedback is-err";
      feedbackEl.textContent = check.reason;
      openBookingBtn.disabled = true;
    }
  }

  async function fetchAvailability(dateStr) {
    if (state.abortCtrl) state.abortCtrl.abort();
    const ctrl = new AbortController();
    state.abortCtrl = ctrl;
    state.status = "syncing";
    renderSyncBadge();
    renderTimePanel();

    try {
      const res = await fetch(`${WORKER_BASE}/api/calendar/availability?date=${encodeURIComponent(dateStr)}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (state.destroyed || ctrl.signal.aborted) return;

      const slots = Array.isArray(data.busySlots)
        ? data.busySlots
            .filter((s) => s && typeof s.start === "string" && typeof s.end === "string")
            .sort((a, b) => toMin(a.start) - toMin(b.start))
        : [];

      state.busySlots = slots;
      state.status = data.live === false ? "fallback" : "live";
    } catch (err) {
      if (err?.name === "AbortError" || state.destroyed) return;
      state.busySlots = [...FALLBACK_BUSY];
      state.status = "fallback";
    }

    // If user hasn't manually chosen a time on this date and current selection conflicts/passed, snap to first open slot
    if (!state.userEditedTime) {
      const currentCheck = validateSelection(state.selectedDate, state.startTime, state.endTime, state.busySlots);
      if (!currentCheck.valid) {
        const best = pickFirstValidSlot(state.selectedDate, state.busySlots);
        state.startTime = best.start;
        state.endTime = best.end;
      }
    }

    renderSyncBadge();
    renderTimePanel();
  }

  // --- Booking Modal Controls ---
  function syncMeetingTypeUI() {
    const isOnline = state.meetingType === "online";
    dialog.querySelectorAll("[data-mtype]").forEach((btn) => {
      const active = btn.dataset.mtype === state.meetingType;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    meetPreviewEl.hidden = !isOnline;
    locFieldEl.hidden = isOnline;
    locInput.required = !isOnline;
  }

  function showModalError(msg) {
    state.submitError = msg || "";
    modalErrEl.textContent = state.submitError;
    modalErrEl.hidden = !state.submitError;
  }

  function openBookingModal() {
    const check = validateSelection(state.selectedDate, state.startTime, state.endTime, state.busySlots);
    if (!check.valid) return;
    syncDialogTheme();
    state.confirmedBooking = null;
    state.submitting = false;
    showModalError("");

    modalTitleEl.textContent = "Confirm appointment";
    modalSlotEl.textContent = `${formatLongDate(state.selectedDate)} · ${state.startTime}–${state.endTime} WIB (${check.durationLabel})`;
    bookingForm.hidden = false;
    confirmedBox.hidden = true;
    modalSubmitBtn.disabled = false;
    modalSubmitBtn.textContent = "Confirm appointment";
    syncMeetingTypeUI();

    if (!dialog.open) {
      dialog.showModal();
      state.modalOpen = true;
    }
    playSfx("open");
    dialog.querySelector(`#${uid}-name`)?.focus();
  }

  function closeBookingModal() {
    if (dialog.open) dialog.close();
    state.modalOpen = false;
    playSfx("click");
  }

  function renderConfirmedModal(booking) {
    modalTitleEl.textContent = "Appointment confirmed";
    modalSlotEl.textContent = `${formatLongDate(booking.date)} · ${booking.startTime}–${booking.endTime} WIB (${booking.duration})`;

    const gcalUrl = buildGoogleCalendarUrl(booking);
    const isOnline = booking.meetingType === "online";

    confirmSummaryEl.innerHTML = `
      <div><dt>Date</dt><dd>${esc(formatLongDate(booking.date))}</dd></div>
      <div><dt>Time</dt><dd>${esc(booking.startTime)}–${esc(booking.endTime)} WIB (${esc(booking.duration)})</dd></div>
      <div><dt>Format</dt><dd>${isOnline ? "Online (Google Meet)" : "In-person"}</dd></div>
      <div><dt>${isOnline ? "Meet link" : "Location"}</dt><dd>${
        isOnline
          ? `<a href="${esc(booking.meetUrl || MEET_URL)}" target="_blank" rel="noopener noreferrer">${esc(MEET_DISPLAY)}</a>`
          : esc(booking.location || "TBD")
      }</dd></div>
      ${booking.topic ? `<div><dt>Topic</dt><dd>${esc(booking.topic)}</dd></div>` : ""}
      ${booking.email ? `<div><dt>Guest email</dt><dd>${esc(booking.email)}</dd></div>` : ""}
    `;

    confirmActionsEl.innerHTML = `
      <div class="sched-confirm-links">
        ${isOnline ? `<a href="${esc(booking.meetUrl || MEET_URL)}" target="_blank" rel="noopener noreferrer" class="${isPro ? "pro-btn pro-btn-primary pro-btn-sm" : "px-btn px-btn-primary"}">Open Google Meet ${SVG_EXT}</a>` : ""}
        <a href="${esc(gcalUrl)}" target="_blank" rel="noopener noreferrer" class="${isPro ? "pro-btn pro-btn-sm" : "px-btn"}">Add to Google Calendar ${SVG_EXT}</a>
        ${booking.googleEventLink ? `<a href="${esc(booking.googleEventLink)}" target="_blank" rel="noopener noreferrer" class="${isPro ? "pro-btn pro-btn-sm" : "px-btn"}">Open Event ${SVG_EXT}</a>` : ""}
      </div>
      <div class="sched-confirm-done-row">
        <button type="button" class="${isPro ? "pro-btn pro-btn-sm" : "px-btn"}" data-confirm-done>Done</button>
      </div>
    `;

    confirmActionsEl.querySelector("[data-confirm-done]")?.addEventListener("click", closeBookingModal);
    bookingForm.hidden = true;
    confirmedBox.hidden = false;
  }

  // --- Wire Static Controls ---
  calPrevBtn.addEventListener("click", () => {
    if (state.viewMonth === 0) {
      state.viewYear -= 1;
      state.viewMonth = 11;
    } else {
      state.viewMonth -= 1;
    }
    playSfx("click");
    renderCalendar();
  });

  calNextBtn.addEventListener("click", () => {
    if (state.viewMonth === 11) {
      state.viewYear += 1;
      state.viewMonth = 0;
    } else {
      state.viewMonth += 1;
    }
    playSfx("click");
    renderCalendar();
  });

  jumpTodayBtn.addEventListener("click", () => {
    const target = getInitialDate();
    const p = parseDateStr(target);
    state.selectedDate = target;
    state.viewYear = p.y;
    state.viewMonth = p.m;
    state.userEditedTime = false;
    playSfx("click");
    renderCalendar();
    fetchAvailability(target);
  });

  startSelect.addEventListener("change", () => {
    const prevDur = Math.max(15, toMin(state.endTime) - toMin(state.startTime));
    state.startTime = startSelect.value;
    state.userEditedTime = true;
    const newStart = toMin(state.startTime);
    const nextEnd = Math.min(DAY_END, Math.max(newStart + 15, newStart + prevDur));
    state.endTime = fromMin(nextEnd);
    playSfx("click");
    renderTimePanel();
  });

  endSelect.addEventListener("change", () => {
    state.endTime = endSelect.value;
    state.userEditedTime = true;
    playSfx("click");
    renderTimePanel();
  });

  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dur = Number(btn.dataset.preset);
      const sMin = toMin(state.startTime);
      if (sMin + dur > DAY_END) return;
      state.endTime = fromMin(sMin + dur);
      state.userEditedTime = true;
      playSfx("click");
      renderTimePanel();
    });
  });

  openBookingBtn.addEventListener("click", openBookingModal);

  // Modal events
  dialog.querySelector("[data-modal-close]")?.addEventListener("click", closeBookingModal);
  dialog.querySelector("[data-modal-cancel]")?.addEventListener("click", closeBookingModal);

  // Backdrop click light-dismiss
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeBookingModal();
  });

  dialog.querySelectorAll("[data-mtype]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.meetingType = btn.dataset.mtype;
      playSfx("click");
      syncMeetingTypeUI();
    });
  });

  let meetCopyTimer = null;
  copyMeetBtn.addEventListener("click", () => {
    try { navigator.clipboard?.writeText(MEET_URL)?.catch(() => {}); } catch {}
    playSfx("open");
    copyMeetBtn.textContent = "Copied ✓";
    if (meetCopyTimer) clearTimeout(meetCopyTimer);
    meetCopyTimer = setTimeout(() => { copyMeetBtn.textContent = "Copy link"; }, 2000);
  });

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.submitting) return;

    const fd = new FormData(bookingForm);
    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const topic = String(fd.get("topic") || "").trim();
    const notes = String(fd.get("notes") || "").trim();
    const location = String(fd.get("location") || "").trim();

    if (!name) {
      showModalError("Please enter your name.");
      dialog.querySelector(`#${uid}-name`)?.focus();
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showModalError("Please enter a valid email address (or leave it blank).");
      dialog.querySelector(`#${uid}-email`)?.focus();
      return;
    }
    if (state.meetingType === "offline" && !location) {
      showModalError("Please specify a meeting location for in-person appointments.");
      locInput?.focus();
      return;
    }

    const check = validateSelection(state.selectedDate, state.startTime, state.endTime, state.busySlots);
    if (!check.valid) {
      showModalError(check.reason);
      return;
    }

    showModalError("");
    state.submitting = true;
    modalSubmitBtn.disabled = true;
    modalSubmitBtn.textContent = "Booking on Google Calendar…";

    const payload = {
      name,
      email: email || undefined,
      topic: topic || undefined,
      notes: notes || undefined,
      meetingType: state.meetingType,
      location: state.meetingType === "offline" ? location : undefined,
      meetUrl: state.meetingType === "online" ? MEET_URL : undefined,
      date: state.selectedDate,
      startTime: state.startTime,
      endTime: state.endTime,
      duration: check.durationLabel,
      ownerEmail: OWNER_EMAIL,
    };

    try {
      const res = await fetch(`${WORKER_BASE}/api/calendar/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        const msg = data.error || (res.status === 409
          ? "That slot was just booked — please choose another time."
          : `Could not book appointment (HTTP ${res.status}).`);
        showModalError(msg);
        if (res.status === 409) fetchAvailability(state.selectedDate);
        state.submitting = false;
        modalSubmitBtn.disabled = false;
        modalSubmitBtn.textContent = "Confirm appointment";
        return;
      }

      const booked = {
        ...payload,
        ...(data.booking || {}),
        date: data.booking?.date || state.selectedDate,
        startTime: data.booking?.startTime || state.startTime,
        endTime: data.booking?.endTime || state.endTime,
        duration: data.booking?.duration || check.durationLabel,
        meetingType: data.booking?.meetingType || state.meetingType,
        meetUrl: data.booking?.meetUrl || (state.meetingType === "online" ? MEET_URL : undefined),
        location: data.booking?.location || (state.meetingType === "offline" ? location : undefined),
      };

      // Reflect booked event immediately on the live timeline!
      state.busySlots = [
        ...state.busySlots,
        { start: booked.startTime, end: booked.endTime },
      ].sort((a, b) => toMin(a.start) - toMin(b.start));
      state.userEditedTime = false;
      state.confirmedBooking = booked;
      state.submitting = false;

      playSfx("win");
      bookingForm.reset();
      renderTimePanel();
      renderConfirmedModal(booked);
    } catch {
      showModalError("Network error contacting the calendar server. Please try again.");
      state.submitting = false;
      modalSubmitBtn.disabled = false;
      modalSubmitBtn.textContent = "Confirm appointment";
    }
  });

  // Initial render + live availability fetch
  renderSyncBadge();
  renderCalendar();
  renderTimePanel();
  fetchAvailability(state.selectedDate);

  return {
    selectSlot({ date, startTime, endTime } = {}) {
      if (date) {
        const p = parseDateStr(date);
        state.selectedDate = date;
        state.viewYear = p.y;
        state.viewMonth = p.m;
      }
      if (startTime) state.startTime = startTime;
      if (endTime) state.endTime = endTime;
      state.userEditedTime = Boolean(startTime && endTime);
      renderCalendar();
      renderTimePanel();
      fetchAvailability(state.selectedDate);
    },
    refresh() {
      fetchAvailability(state.selectedDate);
    },
    destroy() {
      state.destroyed = true;
      if (state.abortCtrl) state.abortCtrl.abort();
      if (dialog.open) dialog.close();
      dialog.remove();
    },
  };
}
