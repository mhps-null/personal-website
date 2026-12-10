// Google Calendar & Contact Form Cloudflare Worker
// Hardened with Cybersecurity Controls, Rate Limiting & Server-Side Conflict Prevention

let tokenCache = {
  token: null,
  expiresAt: 0,
};

// In-memory sliding window rate limiter
const rateLimitMap = new Map();

function isRateLimited(ip, maxRequests = 10, windowMs = 600000) {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  if (!record || now - record.startTime > windowMs) {
    rateLimitMap.set(ip, { count: 1, startTime: now });
    return false;
  }
  if (record.count >= maxRequests) {
    return true;
  }
  record.count += 1;
  return false;
}

function pemToArrayBuffer(pem) {
  const cleanPem = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\\n/g, "")
    .replace(/\s+/g, "");
  const binaryStr = atob(cleanPem);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

function base64UrlEncode(str) {
  return btoa(str)
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function arrayBufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);

  // Return cached token if valid for at least 1 more minute
  if (tokenCache.token && tokenCache.expiresAt > now + 60) {
    return tokenCache.token;
  }

  const clientEmail = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const privateKeyPem = (env.GOOGLE_PRIVATE_KEY || "")
    .trim()
    .replace(/^["']|["']$/g, "");

  if (!clientEmail || !privateKeyPem) {
    throw new Error("Missing Google Service Account credentials in environment.");
  }

  const keyBuffer = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };

  const unsignedToken = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const jwt = `${unsignedToken}.${arrayBufferToBase64Url(signature)}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token exchange failed: ${errText}`);
  }

  const tokenData = await tokenRes.json();
  tokenCache = {
    token: tokenData.access_token,
    expiresAt: now + (tokenData.expires_in || 3600),
  };

  return tokenCache.token;
}

function formatWIBTime(isoString) {
  const d = new Date(isoString);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return formatter.format(d);
}

function sanitizeDiscordMentions(text) {
  if (!text) return "";
  return String(text)
    .replace(/@everyone/gi, "@\u200Beveryone")
    .replace(/@here/gi, "@\u200Bhere");
}

function parseTimeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    // Hardened Origin check
    const origin = req.headers.get("Origin") || "";
    const allowedOrigins = [
      "https://mhps.my.id",
      "https://www.mhps.my.id",
      "http://mhps.my.id",
      "http://www.mhps.my.id",
      "https://mhps-null.vercel.app",
      "http://localhost:5173",
      "http://localhost:3000",
      "http://127.0.0.1:5173",
    ];
    const isAllowedOrigin =
      allowedOrigins.includes(origin) ||
      origin.endsWith(".vercel.app") ||
      origin.endsWith(".mhps.my.id") ||
      origin.startsWith("http://localhost:") ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.startsWith("http://192.168.");

    const corsHeaders = {
      "Access-Control-Allow-Origin": isAllowedOrigin ? origin : "https://mhps-null.vercel.app",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-workspace-pin",
      Vary: "Origin",
    };

    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const clientIp =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      "unknown-ip";

    // Endpoint: /api/calendar/availability (Get busy slots for date from Google Calendar)
    if (url.pathname === "/api/calendar/availability" && req.method === "GET") {
      const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];

      // Validate date format YYYY-MM-DD
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return new Response(JSON.stringify({ error: "Invalid date format. Expected YYYY-MM-DD." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const calendarId = (
        env.GOOGLE_CALENDAR_ID ||
        env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
        "mharisputras@std.stei.itb.ac.id"
      )
        .trim()
        .replace(/^["']|["']$/g, "");

      let busySlots = [];
      let isLiveFromGoogle = false;

      // Query Google Calendar FreeBusy if credentials are provided
      if (env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY) {
        try {
          const accessToken = await getGoogleAccessToken(env);
          const timeMin = `${date}T00:00:00+07:00`;
          const timeMax = `${date}T23:59:59+07:00`;

          const fbRes = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              timeMin,
              timeMax,
              timeZone: "Asia/Jakarta",
              items: [{ id: calendarId }],
            }),
          });

          if (fbRes.ok) {
            const fbData = await fbRes.json();
            const rawBusy = fbData.calendars?.[calendarId]?.busy || [];
            busySlots = rawBusy.map((slot) => ({
              start: formatWIBTime(slot.start),
              end: formatWIBTime(slot.end),
            }));
            isLiveFromGoogle = true;
          } else {
            const errText = await fbRes.text();
            console.error("Google FreeBusy API error response:", errText);
          }
        } catch (err) {
          console.error("Google Calendar FreeBusy fetch error:", err);
        }
      }

      // Realistic fallback only if Google credentials aren't active or error occurred
      if (!isLiveFromGoogle) {
        const dayOfWeek = new Date(date).getDay();
        busySlots = [
          { start: "10:00", end: "11:30" },
          { start: "15:30", end: "17:00" },
        ];
        if (dayOfWeek === 0 || dayOfWeek === 6) {
          busySlots = [{ start: "12:00", end: "13:30" }];
        }
      }

      return new Response(
        JSON.stringify({
          date,
          timezone: "Asia/Jakarta (WIB)",
          busySlots,
          live: isLiveFromGoogle,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Endpoint: /api/calendar/book (Book custom appointment & insert to Google Calendar)
    if (url.pathname === "/api/calendar/book" && req.method === "POST") {
      // 1. Rate Limiting Protection (Max 6 bookings per IP per 10 minutes)
      if (isRateLimited(clientIp, 6, 600000)) {
        return new Response(
          JSON.stringify({
            error: "Too many booking requests from your IP. Please wait a few minutes before trying again.",
            code: "RATE_LIMITED",
          }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let data;
      try {
        data = await req.json();
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const {
        name,
        email,
        date,
        startTime,
        endTime,
        duration,
        topic,
        notes,
        meetingType = "online",
        location,
        meetUrl: clientMeetUrl,
      } = data;

      // 2. Strict Input Presence Validation
      if (!name || !date || !startTime || !endTime) {
        return new Response(
          JSON.stringify({ error: "Name, date, start time, and end time are required fields." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 3. Date & Time Format Validation
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return new Response(JSON.stringify({ error: "Invalid date format. Expected YYYY-MM-DD." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
        return new Response(JSON.stringify({ error: "Invalid time format. Expected HH:MM (24-hour)." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const startMin = parseTimeToMinutes(startTime);
      const endMin = parseTimeToMinutes(endTime);

      // 4. Operating Window: Must be between 07:00 (420m) and 21:00 (1260m)
      if (startMin < 420 || endMin > 1260 || startMin >= endMin) {
        return new Response(
          JSON.stringify({
            error: "Appointment time must be between 07:00 and 21:00 WIB, with start time before end time.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 5. Duration Limits: Minimum 15 minutes, Maximum 4 hours
      const diffMinutes = endMin - startMin;
      if (diffMinutes < 15 || diffMinutes > 240) {
        return new Response(
          JSON.stringify({ error: "Duration must be between 15 minutes and 4 hours." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 6. Anti-Past Booking Validation (Must be today or in the future)
      const requestedBookingTimestamp = Date.parse(`${date}T${startTime}:00+07:00`);
      if (isNaN(requestedBookingTimestamp)) {
        return new Response(JSON.stringify({ error: "Invalid datetime value." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const nowTimestamp = Date.now();
      // Allow 10 minutes buffer for clock skew
      if (requestedBookingTimestamp < nowTimestamp - 600000) {
        return new Response(
          JSON.stringify({ error: "Cannot schedule appointments in the past." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Max booking advance window: 60 days
      if (requestedBookingTimestamp > nowTimestamp + 60 * 24 * 3600 * 1000) {
        return new Response(
          JSON.stringify({ error: "Appointments cannot be booked more than 60 days in advance." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 7. Input Sanitization & Length Caps
      const cleanName = String(name).trim().slice(0, 100);
      const cleanEmail = email ? String(email).trim().slice(0, 120) : null;
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return new Response(JSON.stringify({ error: "Invalid email format." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const cleanTopic = String(topic || "General Discussion").trim().slice(0, 150);
      const cleanNotes = notes ? String(notes).trim().slice(0, 1000) : null;
      const cleanLocation = location ? String(location).trim().slice(0, 150) : null;

      const calendarId = (
        env.GOOGLE_CALENDAR_ID ||
        env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
        "mharisputras@std.stei.itb.ac.id"
      )
        .trim()
        .replace(/^["']|["']$/g, "");

      const isOnline = meetingType === "online";
      const OFFICIAL_MEET_URL = "https://meet.google.com/son-wahu-bhf";
      const finalMeetUrl = isOnline
        ? (env.GOOGLE_MEET_URL || clientMeetUrl || OFFICIAL_MEET_URL)
        : null;

      let googleEventId = null;
      let googleEventLink = null;

      // 8. CRITICAL CYBERSECURITY CONTROL: Server-Side FreeBusy Conflict Verification
      if (env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY) {
        try {
          const accessToken = await getGoogleAccessToken(env);
          const startDateTime = `${date}T${startTime}:00+07:00`;
          const endDateTime = `${date}T${endTime}:00+07:00`;

          // A. Query Google FreeBusy for conflict detection
          const conflictCheckRes = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              timeMin: startDateTime,
              timeMax: endDateTime,
              timeZone: "Asia/Jakarta",
              items: [{ id: calendarId }],
            }),
          });

          if (conflictCheckRes.ok) {
            const conflictData = await conflictCheckRes.json();
            const busyList = conflictData.calendars?.[calendarId]?.busy || [];

            // Strict interval overlap test: [A, B] overlaps with [C, D] iff A < D && B > C
            const reqStart = new Date(startDateTime).getTime();
            const reqEnd = new Date(endDateTime).getTime();

            const hasConflict = busyList.some((slot) => {
              const bStart = new Date(slot.start).getTime();
              const bEnd = new Date(slot.end).getTime();
              return reqStart < bEnd && reqEnd > bStart;
            });

            if (hasConflict) {
              return new Response(
                JSON.stringify({
                  error: "Conflict detected: The selected time slot is already occupied on Haris's calendar. Please choose another time.",
                  code: "SLOT_CONFLICT",
                  conflicts: busyList.map((slot) => ({
                    start: formatWIBTime(slot.start),
                    end: formatWIBTime(slot.end),
                  })),
                }),
                {
                  status: 409,
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
              );
            }
          }

          // B. Create Event on Google Calendar
          const eventPayload = {
            summary: `[Appointment] Haris & ${cleanName} - ${cleanTopic}`,
            description: [
              `📅 Appointment booked via personal website.`,
              `👤 Guest: ${cleanName}`,
              cleanEmail ? `✉️ Email: ${cleanEmail}` : `✉️ Email: Not provided`,
              `⏰ Time: ${startTime} – ${endTime} WIB (${duration || "Custom"})`,
              `📌 Topic: ${cleanTopic}`,
              `📍 Type: ${isOnline ? "Online (Google Meet)" : `Offline (In-Person: ${cleanLocation || "TBD"})`}`,
              cleanNotes ? `📝 Notes: ${cleanNotes}` : null,
            ]
              .filter(Boolean)
              .join("\n"),
            start: {
              dateTime: startDateTime,
              timeZone: "Asia/Jakarta",
            },
            end: {
              dateTime: endDateTime,
              timeZone: "Asia/Jakarta",
            },
            reminders: {
              useDefault: true,
            },
          };

          if (!isOnline && cleanLocation) {
            eventPayload.location = cleanLocation;
          }

          if (isOnline && finalMeetUrl) {
            eventPayload.description += `\n📹 Google Meet: ${finalMeetUrl}`;
            eventPayload.location = finalMeetUrl;
          }

          const insertUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
            calendarId
          )}/events`;

          const gRes = await fetch(insertUrl, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(eventPayload),
          });

          if (gRes.ok) {
            const gData = await gRes.json();
            googleEventId = gData.id;
            googleEventLink = gData.htmlLink;
          } else {
            const errBody = await gRes.text();
            console.error("Google Calendar event insert error response:", errBody);
          }
        } catch (gErr) {
          console.error("Failed to insert event to Google Calendar:", gErr);
        }
      }

      // 9. Notify Haris on Discord Webhook (with Anti-Mention Injection Sanitization)
      if (env.DISCORD_WEBHOOK_URL) {
        try {
          const isOffline = meetingType === "offline";
          const lines = [
            `📅 **New Appointment Booked!**`,
            `👤 **Name:** ${sanitizeDiscordMentions(cleanName)}`,
            cleanEmail
              ? `✉️ **Email:** ${sanitizeDiscordMentions(cleanEmail)}`
              : `✉️ **Email:** Not provided`,
            `📆 **Date:** ${date}`,
            `⏰ **Time:** ${startTime} – ${endTime} WIB (${duration || "Custom"})`,
            `📌 **Topic:** ${sanitizeDiscordMentions(cleanTopic)}`,
            `📍 **Type:** ${isOffline ? `Offline (${sanitizeDiscordMentions(cleanLocation) || "TBD"})` : "Online (Google Meet)"}`,
          ];

          if (cleanNotes) {
            lines.push(`📝 **Notes:** ${sanitizeDiscordMentions(cleanNotes)}`);
          }
          if (finalMeetUrl) {
            lines.push(`📹 **Google Meet:** ${finalMeetUrl}`);
          }
          if (googleEventLink) {
            lines.push(`🔗 **Google Calendar:** [Open Event](${googleEventLink})`);
          }

          await fetch(env.DISCORD_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: lines.join("\n"),
            }),
          });
        } catch (err) {
          console.error("Failed to notify Discord webhook:", err);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          booking: {
            name: cleanName,
            email: cleanEmail || null,
            date,
            startTime,
            endTime,
            duration,
            topic: cleanTopic,
            meetingType,
            location: cleanLocation || null,
            meetUrl: finalMeetUrl,
            googleEventId,
            googleEventLink,
          },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Endpoint: / (Default Contact Form Webhook)
    if (req.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
    }

    // Rate limiting on contact form (Max 5 messages per IP per 10 minutes)
    if (isRateLimited(`contact-${clientIp}`, 5, 600000)) {
      return new Response(
        JSON.stringify({ error: "Too many contact messages. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let data;
    try {
      data = await req.json();
    } catch {
      return new Response("Invalid JSON", { status: 400, headers: corsHeaders });
    }

    const { name, email, message } = data;

    if (!name || !email || !message) {
      return new Response("Missing fields", { status: 400, headers: corsHeaders });
    }

    const sanitizedName = sanitizeDiscordMentions(String(name).trim().slice(0, 100));
    const sanitizedEmail = sanitizeDiscordMentions(String(email).trim().slice(0, 120));
    const sanitizedMessage = sanitizeDiscordMentions(String(message).trim().slice(0, 2000));

    if (env.DISCORD_WEBHOOK_URL) {
      await fetch(env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `📩 New Message\nName: ${sanitizedName}\nEmail: ${sanitizedEmail}\n\nMessage:\n${sanitizedMessage}`,
        }),
      });
    }

    return new Response(
      JSON.stringify({ success: true }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  },
};