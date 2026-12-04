import { useEffect, useRef, useState } from "react";

const formatDateLong = (dateStr) => {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const OFFICIAL_MEET_URL = "https://meet.google.com/son-wahu-bhf";
const OFFICIAL_MEET_DISPLAY = "meet.google.com/son-wahu-bhf";

export default function BookingModal({
  isOpen,
  onClose,
  bookingDetails,
  onBookingSuccess,
}) {
  const dialogRef = useRef(null);
  const [meetingType, setMeetingType] = useState("online");
  const [copiedMeet, setCopiedMeet] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    location: "",
    topic: "",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [serverError, setServerError] = useState(null);

  const activeMeetUrl = meetingType === "online" ? OFFICIAL_MEET_URL : null;

  const resetAndNotifyClose = () => {
    setConfirmedBooking(null);
    setServerError(null);
    setFormData({ name: "", email: "", location: "", topic: "", notes: "" });
    setMeetingType("online");
    onClose();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && bookingDetails) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, bookingDetails]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const handleCloseClick = () => {
    dialogRef.current?.close();
  };

  const handleCopyMeet = () => {
    navigator.clipboard?.writeText(OFFICIAL_MEET_URL);
    setCopiedMeet(true);
    setTimeout(() => setCopiedMeet(false), 2000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bookingDetails) return;
    setServerError(null);

    const [startH, startM] = (bookingDetails.startTime || "00:00")
      .split(":")
      .map(Number);
    const [endH, endM] = (bookingDetails.endTime || "00:00")
      .split(":")
      .map(Number);
    const startMin = startH * 60 + startM;
    const endMin = endH * 60 + endM;

    if (startMin < 420 || endMin > 1260 || startMin >= endMin) {
      setServerError(
        "Invalid time range. Appointments must be between 07:00 and 21:00 WIB."
      );
      return;
    }

    const requestedTimestamp = Date.parse(
      `${bookingDetails.date}T${bookingDetails.startTime}:00+07:00`
    );
    if (!isNaN(requestedTimestamp) && requestedTimestamp < Date.now() - 60000) {
      setServerError(
        "This appointment time has already passed. Please choose an upcoming time."
      );
      return;
    }

    setIsSubmitting(true);

    const payload = {
      name: formData.name,
      email: formData.email.trim() || undefined,
      topic: formData.topic,
      notes: formData.notes.trim() || undefined,
      meetingType,
      location:
        meetingType === "offline" ? formData.location.trim() : undefined,
      meetUrl: activeMeetUrl || undefined,
      date: bookingDetails.date,
      startTime: bookingDetails.startTime,
      endTime: bookingDetails.endTime,
      duration: bookingDetails.duration,
      ownerEmail: "mharisputras@std.stei.itb.ac.id",
    };

    try {
      const response = await fetch(
        "https://contact-form-worker.mhps-null.workers.dev/api/calendar/book",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const meetUrl = data.booking?.meetUrl || activeMeetUrl;
        const confirmedData = {
          ...payload,
          meetUrl,
        };
        setConfirmedBooking(confirmedData);
        if (onBookingSuccess) onBookingSuccess(confirmedData);
      } else {
        const errData = await response.json().catch(() => ({}));
        setServerError(
          errData.error ||
            "Failed to schedule appointment. Time slot may be occupied or invalid."
        );
      }
    } catch {
      setServerError(
        "Unable to connect to calendar server. Please check your connection."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getGoogleCalendarLink = () => {
    if (!bookingDetails) return "#";
    const startIso = `${bookingDetails.date.replace(/-/g, "")}T${bookingDetails.startTime.replace(":", "")}00`;
    const endIso = `${bookingDetails.date.replace(/-/g, "")}T${bookingDetails.endTime.replace(":", "")}00`;
    const title = encodeURIComponent(
      `Discussion: ${formData.topic || "Appointment with Haris"}`
    );

    const isOnline = meetingType === "online";
    const eventLocation = isOnline
      ? activeMeetUrl || "Google Meet"
      : formData.location || "In-Person";

    const descriptionLines = [
      `Appointment between ${formData.name} and Muhammad Haris Putra S.`,
      `Topic: ${formData.topic || "General Discussion"}`,
      `Type: ${isOnline ? "Online" : `Offline: ${formData.location || "TBD"}`}`,
    ];

    if (isOnline && activeMeetUrl) {
      descriptionLines.push(`Google Meet: ${activeMeetUrl}`);
    }
    if (formData.email) {
      descriptionLines.push(`Attendee: ${formData.email}`);
    }
    if (formData.notes) {
      descriptionLines.push(`\nAdditional Notes:\n${formData.notes}`);
    }

    const details = encodeURIComponent(descriptionLines.join("\n"));
    let url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startIso}/${endIso}&ctz=Asia/Jakarta&details=${details}&location=${encodeURIComponent(
      eventLocation
    )}`;

    if (formData.email) {
      url += `&add=${encodeURIComponent(formData.email)}`;
    }
    return url;
  };

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: "any" }}
      aria-labelledby="booking-dialog-title"
      onClose={resetAndNotifyClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-hidden rounded-lg border border-rule bg-paper p-0 text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk open:flex open:flex-col"
    >
      {bookingDetails && (
        <>
          <div className="flex items-center justify-between border-b border-rule px-5 py-4 dark:border-rule-dark shrink-0">
            <h1
              id="booking-dialog-title"
              className="text-sm font-medium text-ink dark:text-chalk"
            >
              {confirmedBooking ? "Booking confirmed" : "Confirm appointment"}
            </h1>
            <button
              type="button"
              onClick={handleCloseClick}
              aria-label="Close booking dialog"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-ink-muted hover:bg-paper-subtle hover:text-ink dark:text-chalk-muted dark:hover:bg-charcoal-subtle dark:hover:text-chalk"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <div className="overflow-y-auto p-5">
            {confirmedBooking ? (
              <div className="space-y-5">
                <p className="text-sm text-ink-muted dark:text-chalk-muted">
                  Your appointment has been registered with Haris&apos;s
                  calendar.
                </p>

                <dl className="divide-y divide-rule border-y border-rule text-xs dark:divide-rule-dark dark:border-rule-dark">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted dark:text-chalk-muted">Date</dt>
                    <dd className="text-right font-medium">
                      {formatDateLong(bookingDetails.date)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted dark:text-chalk-muted">Time</dt>
                    <dd className="font-mono">
                      {bookingDetails.startTime}–{bookingDetails.endTime} WIB
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted dark:text-chalk-muted">
                      Type
                    </dt>
                    <dd>
                      {meetingType === "online"
                        ? "Online (Google Meet)"
                        : `Offline · ${formData.location}`}
                    </dd>
                  </div>
                  {meetingType === "online" && confirmedBooking.meetUrl && (
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="text-ink-muted dark:text-chalk-muted">
                        Link
                      </dt>
                      <dd className="font-mono break-all text-right">
                        {OFFICIAL_MEET_DISPLAY}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted dark:text-chalk-muted">
                      Topic
                    </dt>
                    <dd className="text-right">
                      {formData.topic || "General Discussion"}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2">
                  {confirmedBooking.meetUrl && (
                    <a
                      href={confirmedBooking.meetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center rounded-md bg-ink text-xs font-medium text-paper hover:opacity-85 dark:bg-chalk dark:text-charcoal"
                    >
                      Open Google Meet ↗
                    </a>
                  )}

                  <a
                    href={getGoogleCalendarLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-full items-center justify-center rounded-md border border-rule text-xs font-medium text-ink hover:bg-paper-subtle dark:border-rule-dark dark:text-chalk dark:hover:bg-charcoal-subtle"
                  >
                    Add to Google Calendar ↗
                  </a>

                  <button
                    type="button"
                    onClick={handleCloseClick}
                    className="h-9 w-full text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3 text-xs dark:border-rule-dark">
                  <span className="font-medium">
                    {formatDateLong(bookingDetails.date)}
                  </span>
                  <span className="font-mono text-ink-muted dark:text-chalk-muted">
                    {bookingDetails.startTime}–{bookingDetails.endTime} WIB
                  </span>
                </div>

                <fieldset className="space-y-1.5">
                  <legend className="text-xs text-ink-muted dark:text-chalk-muted">
                    Meeting type
                  </legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={meetingType === "online"}
                      onClick={() => setMeetingType("online")}
                      className={`h-9 rounded-md border text-xs font-medium ${
                        meetingType === "online"
                          ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                          : "border-rule text-ink-muted hover:text-ink dark:border-rule-dark dark:text-chalk-muted dark:hover:text-chalk"
                      }`}
                    >
                      Online (Meet)
                    </button>
                    <button
                      type="button"
                      aria-pressed={meetingType === "offline"}
                      onClick={() => setMeetingType("offline")}
                      className={`h-9 rounded-md border text-xs font-medium ${
                        meetingType === "offline"
                          ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                          : "border-rule text-ink-muted hover:text-ink dark:border-rule-dark dark:text-chalk-muted dark:hover:text-chalk"
                      }`}
                    >
                      In-person
                    </button>
                  </div>
                </fieldset>

                {meetingType === "online" && (
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted dark:text-chalk-muted">
                    <span className="font-mono truncate">
                      {OFFICIAL_MEET_DISPLAY}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyMeet}
                      className="editorial-link shrink-0 text-ink dark:text-chalk"
                    >
                      {copiedMeet ? "Copied" : "Copy link"}
                    </button>
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="booking-name"
                    className="block text-xs text-ink-muted dark:text-chalk-muted"
                  >
                    Name *
                  </label>
                  <input
                    id="booking-name"
                    name="name"
                    type="text"
                    required
                    autoFocus
                    autoComplete="name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Alex Pratama"
                    className="h-10 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="booking-email"
                    className="block text-xs text-ink-muted dark:text-chalk-muted"
                  >
                    Email
                  </label>
                  <input
                    id="booking-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="alex@gmail.com"
                    className="h-10 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45"
                  />
                </div>

                {meetingType === "offline" && (
                  <div className="space-y-1">
                    <label
                      htmlFor="booking-location"
                      className="block text-xs text-ink-muted dark:text-chalk-muted"
                    >
                      Location *
                    </label>
                    <input
                      id="booking-location"
                      name="location"
                      type="text"
                      required
                      value={formData.location}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                      placeholder="Labtek V ITB / Campus Library"
                      className="h-10 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="booking-topic"
                    className="block text-xs text-ink-muted dark:text-chalk-muted"
                  >
                    Topic
                  </label>
                  <input
                    id="booking-topic"
                    name="topic"
                    type="text"
                    value={formData.topic}
                    onChange={(e) =>
                      setFormData({ ...formData, topic: e.target.value })
                    }
                    placeholder="Project discussion"
                    className="h-10 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="booking-notes"
                    className="block text-xs text-ink-muted dark:text-chalk-muted"
                  >
                    Notes
                  </label>
                  <textarea
                    id="booking-notes"
                    name="notes"
                    rows={2}
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                    placeholder="Background details or links..."
                    className="w-full rounded-md border border-rule bg-paper px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 resize-y dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45"
                  />
                </div>

                {serverError && (
                  <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                    {serverError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-md bg-ink text-xs font-medium text-paper hover:opacity-85 disabled:opacity-50 dark:bg-chalk dark:text-charcoal"
                >
                  {isSubmitting ? "Scheduling…" : "Confirm appointment"}
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
