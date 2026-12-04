import { useState } from "react";

const EMAIL = "mharisputras.work@gmail.com";

const SOCIALS = [
  { name: "GitHub", href: "https://github.com/mhps-null" },
  { name: "LinkedIn", href: "https://linkedin.com/in/mharisputras" },
  { name: "Instagram", href: "https://instagram.com/mharisputras" },
  { name: "Discord", href: "https://discord.com/users/486492676619894784" },
];

const ContactSection = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [status, setStatus] = useState("idle");
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (status === "error" || status === "success") {
      setStatus("idle");
    }
  };

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;

    setStatus("sending");
    try {
      const res = await fetch(
        "https://contact-form-worker.mhps-null.workers.dev",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );

      if (res.ok) {
        setStatus("success");
        setForm({ name: "", email: "", message: "" });
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      id="contact"
      className="scroll-mt-12 grid grid-cols-1 gap-6 border-t border-rule pt-12 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10"
    >
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-ink dark:text-chalk">
          Contact
        </h2>
        <div className="flex flex-col items-start gap-1 text-xs text-ink-muted dark:text-chalk-muted">
          {SOCIALS.map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink dark:hover:text-chalk"
            >
              {social.name} ↗
            </a>
          ))}
        </div>
      </div>

      <div className="min-w-0 max-w-[65ch] space-y-5">
        <p className="text-[15px] leading-relaxed text-ink-muted dark:text-chalk-muted">
          Email me directly at{" "}
          <a
            href={`https://mail.google.com/mail/?view=cm&to=${EMAIL}`}
            target="_blank"
            rel="noopener noreferrer"
            className="editorial-link font-mono text-[13.5px] text-ink dark:text-chalk"
          >
            {EMAIL}
          </a>{" "}
          (
          <button
            type="button"
            onClick={handleCopyEmail}
            className="editorial-link text-ink dark:text-chalk"
          >
            {copiedEmail ? "copied" : "copy"}
          </button>
          ) or send a note below.
        </p>

        <form
          aria-label="Send a message"
          className="space-y-4"
          onSubmit={handleSubmit}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="contact-name"
                className="block text-xs text-ink-muted dark:text-chalk-muted"
              >
                Name *
              </label>
              <input
                id="contact-name"
                name="name"
                value={form.name}
                onChange={handleChange}
                type="text"
                required
                placeholder="Your name"
                autoComplete="name"
                className="h-10 w-full rounded-md border border-rule bg-paper-subtle/40 px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/40 dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-email"
                className="block text-xs text-ink-muted dark:text-chalk-muted"
              >
                Email *
              </label>
              <input
                id="contact-email"
                name="email"
                value={form.email}
                onChange={handleChange}
                type="email"
                required
                placeholder="you@example.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                className="h-10 w-full rounded-md border border-rule bg-paper-subtle/40 px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/40 dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contact-message"
              className="block text-xs text-ink-muted dark:text-chalk-muted"
            >
              Message *
            </label>
            <textarea
              id="contact-message"
              name="message"
              value={form.message}
              onChange={handleChange}
              required
              rows={4}
              placeholder="Write your message..."
              autoComplete="off"
              className="w-full rounded-md border border-rule bg-paper-subtle/40 px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 resize-y focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/40 dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="min-h-5">
              {status === "success" && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs text-emerald-700 dark:text-emerald-400"
                >
                  Message sent. Thanks for reaching out.
                </p>
              )}
              {status === "error" && (
                <p
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-400"
                >
                  Could not send message. Try again or email directly.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className="inline-flex h-9 items-center rounded-md bg-ink px-4 text-xs font-medium text-paper hover:opacity-85 disabled:opacity-50 dark:bg-chalk dark:text-charcoal"
            >
              {status === "sending" ? "Sending…" : "Send message"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default ContactSection;
