import { useState, useEffect } from "react";
import CustomCalendar from "../components/Appointment/CustomCalendar";
import TimeRangePicker from "../components/Appointment/TimeRangePicker";
import BookingModal from "../components/Appointment/BookingModal";

const DEFAULT_SAMPLE_SLOTS = [
  { start: "10:00", end: "11:30" },
  { start: "15:30", end: "17:00" },
];

export default function ScheduleSection() {
  const getInitialDateStr = () => {
    const now = new Date();
    const wibDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);

    const wibTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);

    const [h, m] = wibTime.split(":").map(Number);
    if (h * 60 + m >= 20 * 60 + 45) {
      const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(tomorrow);
    }

    return wibDate;
  };

  const [selectedDate, setSelectedDate] = useState(getInitialDateStr);
  const [busySlots, setBusySlots] = useState([]);
  const [availabilityStatus, setAvailabilityStatus] = useState("loading");
  const [activeBooking, setActiveBooking] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchAvailability() {
      setAvailabilityStatus("loading");
      try {
        const res = await fetch(
          `https://contact-form-worker.mhps-null.workers.dev/api/calendar/availability?date=${selectedDate}`,
          { signal: controller.signal }
        );
        if (res.ok && isMounted) {
          const data = await res.json();
          if (Array.isArray(data.busySlots)) {
            setBusySlots(data.busySlots);
            setAvailabilityStatus("live");
            return;
          }
        }
      } catch (err) {
        if (err.name === "AbortError") return;
      }

      if (isMounted) {
        setBusySlots(DEFAULT_SAMPLE_SLOTS);
        setAvailabilityStatus("fallback");
      }
    }

    fetchAvailability();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [selectedDate]);

  const handleConfirmRange = ({ startTime, endTime, duration }) => {
    setActiveBooking({
      date: selectedDate,
      startTime,
      endTime,
      duration,
    });
    setIsModalOpen(true);
  };

  const handleBookingSuccess = (confirmedData) => {
    if (confirmedData?.startTime && confirmedData?.endTime) {
      setBusySlots((prev) => [
        ...prev,
        { start: confirmedData.startTime, end: confirmedData.endTime },
      ]);
    }
  };

  return (
    <section
      id="schedule"
      className="scroll-mt-12 grid grid-cols-1 gap-6 border-t border-rule pt-12 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10"
    >
      <div className="space-y-1.5">
        <h2 className="text-sm font-medium text-ink dark:text-chalk">
          Schedule
        </h2>
        <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
          07:00–21:00 WIB, synced directly with Google Calendar.
        </p>
        <p
          aria-live="polite"
          className="pt-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted"
        >
          {availabilityStatus === "loading" && "syncing…"}
          {availabilityStatus === "live" && "live · GMT+7"}
          {availabilityStatus === "fallback" && "offline · sample"}
        </p>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-8 rounded-lg border border-rule bg-paper-subtle/50 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/50 sm:grid-cols-[248px_1fr] sm:gap-7 sm:p-6">
        <div className="border-b border-rule pb-6 dark:border-rule-dark sm:border-r sm:border-b-0 sm:pr-6 sm:pb-0">
          <CustomCalendar
            selectedDate={selectedDate}
            onSelectDate={(date) => setSelectedDate(date)}
          />
        </div>

        <div className="min-w-0">
          <TimeRangePicker
            key={selectedDate}
            selectedDate={selectedDate}
            busySlots={busySlots}
            isLoading={availabilityStatus === "loading"}
            onConfirmRange={handleConfirmRange}
          />
        </div>
      </div>

      <BookingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        bookingDetails={activeBooking}
        onBookingSuccess={handleBookingSuccess}
      />
    </section>
  );
}
