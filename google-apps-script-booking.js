const CALENDAR_ID = "doitupsalon@gmail.com";
const OWNER_EMAIL = "doitupsalon@gmail.com";
const SENDER_EMAIL = "hello@doitupsalon.com";
const SALON_NAME = "DO IT UP Unisex Salon";
const SALON_LOCATION = "Kshitij Residency, Shop No. B-13, Mayur Colony Rd, Kothrud, Pune, Maharashtra 411038";
const TIMEZONE = "Asia/Kolkata";
const TIMEZONE_OFFSET = "+05:30";
const DEFAULT_HOLD_MINUTES = 60;
const OPEN_MINUTES = 10 * 60;
const LAST_START_MINUTES = 20 * 60 + 30;
const KEEP_BOOKING_DAYS = 45;
const CLIENT_SIGNATURE = {
  greeting: "Warm regards,",
  name: SALON_NAME,
  address: "Kothrud, Pune",
  phone: "+91 9158741818"
};

function doGet(e) {
  if (e && e.parameter && e.parameter.action === "accept") {
    return acceptBooking(e.parameter.token);
  }

  return jsonResponse({
    ok: true,
    message: "DO IT UP booking endpoint is running."
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const booking = JSON.parse(e.postData.contents || "{}");

    // Hidden form field that only bots fill in: pretend success, create nothing.
    if (booking.website) {
      return jsonResponse({ ok: true, message: "Booking created." });
    }

    validateBooking(booking);
    booking.location = SALON_LOCATION;
    booking.timezone = TIMEZONE;
    const whatsappUrl = String(booking.whatsappUrl || "").indexOf("https://wa.me/") === 0 ? booking.whatsappUrl : "";

    const calendar = CalendarApp.getCalendarById(CALENDAR_ID);
    if (!calendar) {
      throw new Error("Calendar not found. Check CALENDAR_ID.");
    }

    purgeOldBookings();

    const start = getStartDate(booking);
    const end = new Date(start.getTime() + DEFAULT_HOLD_MINUTES * 60 * 1000);
    const token = Utilities.getUuid();
    const acceptUrl = getActionUrl("accept", token);
    const conflictingEvents = calendar.getEvents(start, end).filter((event) => {
      const eventStart = event.getStartTime();
      const eventEnd = event.getEndTime();
      return eventStart < end && eventEnd > start;
    });
    const conflictWarning = conflictingEvents.length > 0
      ? buildConflictWarning(conflictingEvents)
      : "";

    const description = [
      "Website booking request",
      "",
      `Name: ${booking.name}`,
      `Phone: ${booking.phone}`,
      booking.email ? `Email: ${booking.email}` : "",
      `Service: ${booking.service}`,
      `Requested time: ${booking.date} at ${booking.time}`,
      `Calendar hold: ${DEFAULT_HOLD_MINUTES} minutes. Owner should adjust duration before confirming.`,
      ...(conflictWarning ? ["", "Conflict warning:", conflictWarning] : []),
      "",
      "Owner action:",
      `Accept and send client confirmation: ${acceptUrl}`,
      booking.message ? `Message: ${booking.message}` : "",
      whatsappUrl ? `WhatsApp copy: ${whatsappUrl}` : ""
    ].filter(Boolean).join("\n");

    const event = calendar.createEvent(
      `[REQUEST] ${booking.service} - ${booking.name}`,
      start,
      end,
      {
        description,
        location: SALON_LOCATION
      }
    );

    const ownerSubject = `New salon booking: ${booking.service}`;
    const ownerSubjectLine = conflictingEvents.length > 0
      ? `[CONFLICT] ${ownerSubject}`
      : ownerSubject;
    const ownerBody = [
      "A new booking was submitted from the website.",
      "",
      `Name: ${booking.name}`,
      `Phone: ${booking.phone}`,
      booking.email ? `Email: ${booking.email}` : "",
      `Service: ${booking.service}`,
      `Date: ${booking.date}`,
      `Time: ${booking.time}`,
      `Calendar hold: ${DEFAULT_HOLD_MINUTES} minutes`,
      "Adjust the event duration manually before sending confirmation to the client.",
      ...(conflictWarning ? ["", "Conflict warning:", conflictWarning] : []),
      booking.message ? `Message: ${booking.message}` : "",
      whatsappUrl ? `WhatsApp copy: ${whatsappUrl}` : "",
      "",
      `Calendar event: ${event.getId()}`,
      "",
      "Review the request, adjust the calendar event duration if needed, then accept:",
      acceptUrl
    ].filter(Boolean).join("\n");

  const ownerHtml = [
    "<p>A new booking request was submitted from the website.</p>",
    conflictingEvents.length > 0
      ? `<p style="padding:12px 14px;border-radius:6px;background:#fff3cd;color:#664d03;font-weight:700;">${escapeHtml(conflictWarning)}</p>`
      : "",
      "<ul>",
      `<li><strong>Name:</strong> ${escapeHtml(booking.name)}</li>`,
      `<li><strong>Phone:</strong> ${escapeHtml(booking.phone)}</li>`,
      booking.email ? `<li><strong>Email:</strong> ${escapeHtml(booking.email)}</li>` : "",
      `<li><strong>Service:</strong> ${escapeHtml(booking.service)}</li>`,
      `<li><strong>Date:</strong> ${escapeHtml(booking.date)}</li>`,
      `<li><strong>Time:</strong> ${escapeHtml(booking.time)}</li>`,
      booking.message ? `<li><strong>Message:</strong> ${escapeHtml(booking.message)}</li>` : "",
      "</ul>",
      "<p>Adjust the calendar event duration if needed, then click Accept to email the client.</p>",
      `<p><a href="${escapeHtml(acceptUrl)}" style="display:inline-block;padding:12px 18px;background:#14120f;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:700;">Accept appointment</a></p>`,
      whatsappUrl ? `<p><a href="${escapeHtml(whatsappUrl)}">Open WhatsApp copy</a></p>` : ""
    ].filter(Boolean).join("");

    PropertiesService.getScriptProperties().setProperty(`booking:${token}`, JSON.stringify({
      eventId: event.getId(),
      booking: {
        name: booking.name,
        phone: booking.phone,
        email: booking.email || "",
        service: booking.service
      },
      accepted: false,
      createdAt: new Date().toISOString()
    }));

    sendSalonEmail(OWNER_EMAIL, ownerSubjectLine, ownerBody, ownerHtml);

    return jsonResponse({
      ok: true,
      message: "Booking created.",
      eventId: event.getId()
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      message: error.message
    });
  } finally {
    lock.releaseLock();
  }
}

function acceptBooking(token) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    return acceptBookingLocked(token);
  } finally {
    lock.releaseLock();
  }
}

function acceptBookingLocked(token) {
  if (!token) {
    return htmlResponse("Missing booking token.", "Please open the accept link from the owner email or calendar event.");
  }

  const store = PropertiesService.getScriptProperties();
  const key = `booking:${token}`;
  const raw = store.getProperty(key);

  if (!raw) {
    return htmlResponse("Booking request not found.", "This request may have already been accepted or the link is invalid.");
  }

  const record = JSON.parse(raw);
  const booking = record.booking;

  if (record.accepted) {
    return htmlResponse("Already accepted.", "This appointment request has already been accepted and the client confirmation was already handled.");
  }

  const calendar = CalendarApp.getCalendarById(CALENDAR_ID);
  const event = calendar && calendar.getEventById(record.eventId);

  if (!event) {
    return htmlResponse("Calendar event not found.", "The request exists, but its calendar hold could not be found.");
  }

  event.setTitle(`[CONFIRMED] ${booking.service} - ${booking.name}`);
  event.setDescription([
    event.getDescription(),
    "",
    `Accepted by owner: ${new Date().toISOString()}`,
    booking.email ? `Confirmation sent to: ${booking.email}` : "No client email: confirm by phone or WhatsApp."
  ].join("\n"));

  record.accepted = true;
  record.acceptedAt = new Date().toISOString();
  store.setProperty(key, JSON.stringify(record));

  if (!booking.email) {
    return htmlResponse("Appointment accepted.", `No client email was provided. Please confirm with ${booking.name} by phone or WhatsApp: ${booking.phone}.`);
  }

  const start = event.getStartTime();
  const end = event.getEndTime();
  const dateText = Utilities.formatDate(start, TIMEZONE, "EEEE, dd MMM yyyy");
  const startText = Utilities.formatDate(start, TIMEZONE, "hh:mm a");
  const endText = Utilities.formatDate(end, TIMEZONE, "hh:mm a");

  const clientBody = [
    `Hi ${booking.name},`,
    "",
    `Your ${booking.service} appointment at ${SALON_NAME} is confirmed.`,
    "",
    `Date: ${dateText}`,
    `Time: ${startText} - ${endText}`,
    `Location: ${SALON_LOCATION}`,
    "",
    CLIENT_SIGNATURE.greeting,
    CLIENT_SIGNATURE.name,
    CLIENT_SIGNATURE.address,
    CLIENT_SIGNATURE.phone
  ].join("\n");

  sendSalonEmail(
    booking.email,
    `Appointment confirmed - ${SALON_NAME}`,
    clientBody,
    [
      `<p>Hi ${escapeHtml(booking.name)},</p>`,
      `<p>Your <strong>${escapeHtml(booking.service)}</strong> appointment at ${escapeHtml(SALON_NAME)} is confirmed.</p>`,
      "<ul>",
      `<li><strong>Date:</strong> ${escapeHtml(dateText)}</li>`,
      `<li><strong>Time:</strong> ${escapeHtml(startText)} - ${escapeHtml(endText)}</li>`,
      `<li><strong>Location:</strong> ${escapeHtml(SALON_LOCATION)}</li>`,
      "</ul>",
      `<p>${escapeHtml(CLIENT_SIGNATURE.greeting)}<br>${escapeHtml(CLIENT_SIGNATURE.name)}<br>${escapeHtml(CLIENT_SIGNATURE.address)}<br>${escapeHtml(CLIENT_SIGNATURE.phone)}</p>`
    ].join("")
  );

  return htmlResponse("Appointment accepted.", `Confirmation email sent to ${booking.email}.`);
}

function getActionUrl(action, token) {
  return `${ScriptApp.getService().getUrl()}?action=${encodeURIComponent(action)}&token=${encodeURIComponent(token)}`;
}

function getStartDate(booking) {
  return new Date(`${booking.date}T${booking.time}:00${TIMEZONE_OFFSET}`);
}

// Script properties hold at most 500 KB, so drop booking records once they are old.
function purgeOldBookings() {
  const store = PropertiesService.getScriptProperties();
  const cutoff = Date.now() - KEEP_BOOKING_DAYS * 24 * 60 * 60 * 1000;
  const properties = store.getProperties();

  Object.keys(properties).forEach((key) => {
    if (key.indexOf("booking:") !== 0) {
      return;
    }

    try {
      if (new Date(JSON.parse(properties[key]).createdAt).getTime() < cutoff) {
        store.deleteProperty(key);
      }
    } catch (error) {
      store.deleteProperty(key);
    }
  });
}

function buildConflictWarning(conflictingEvents) {
  const lines = [
    `This request overlaps ${conflictingEvents.length} existing appointment(s).`,
    "The booking was still saved so the owner can review and confirm manually."
  ];

  conflictingEvents.forEach((event, index) => {
    const timeZone = TIMEZONE;
    const start = Utilities.formatDate(event.getStartTime(), timeZone, "dd MMM yyyy, hh:mm a");
    const end = Utilities.formatDate(event.getEndTime(), timeZone, "hh:mm a");
    lines.push(`${index + 1}. ${event.getTitle()} (${start} - ${end})`);
  });

  return lines.join("\n");
}

function sendSalonEmail(to, subject, body, htmlBody) {
  const aliases = GmailApp.getAliases();
  const options = {
    name: SALON_NAME,
    replyTo: OWNER_EMAIL
  };

  if (aliases.indexOf(SENDER_EMAIL) !== -1) {
    options.from = SENDER_EMAIL;
  }

  if (htmlBody) {
    options.htmlBody = htmlBody;
  }

  GmailApp.sendEmail(to, subject, body, options);
}

function validateBooking(booking) {
  const required = ["name", "phone", "service", "date", "time"];
  required.forEach((field) => {
    if (!booking[field]) {
      throw new Error(`Missing field: ${field}`);
    }
  });

  ["name", "phone", "email", "service", "offer"].forEach((field) => {
    if (String(booking[field] || "").length > 120) {
      throw new Error(`Field too long: ${field}`);
    }
  });

  if (String(booking.message || "").length > 1000) {
    throw new Error("Message is too long.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(booking.date) || !/^\d{2}:\d{2}$/.test(booking.time)) {
    throw new Error("Invalid booking date or time.");
  }

  const start = getStartDate(booking);

  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid booking time.");
  }

  if (!isWithinOpenHours(booking.time)) {
    throw new Error("Selected time is outside salon hours.");
  }

  if (start.getTime() < Date.now()) {
    throw new Error("Selected time has already passed.");
  }
}

function isWithinOpenHours(time) {
  const parts = String(time || "").split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return false;
  }

  const value = hours * 60 + minutes;
  return value >= OPEN_MINUTES && value <= LAST_START_MINUTES;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function htmlResponse(title, message) {
  return HtmlService.createHtmlOutput([
    "<!doctype html>",
    "<html>",
    "<head>",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    `<title>${escapeHtml(title)}</title>`,
    "</head>",
    "<body style=\"font-family:Arial,sans-serif;margin:32px;line-height:1.5;\">",
    `<h1>${escapeHtml(title)}</h1>`,
    `<p>${escapeHtml(message)}</p>`,
    "</body>",
    "</html>"
  ].join(""));
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
