
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_PER_WINDOW = 5;          // 5 messages per IP
const hits = new Map();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

function rateLimited(ip) {
  const now = Date.now();

  const recent = (hits.get(ip) || []).filter(
    (t) => now - t < WINDOW_MS
  );

  recent.push(now);
  hits.set(ip, recent);

  return recent.length > MAX_PER_WINDOW;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return res.status(405).json({
      ok: false,
      error: "Method not allowed.",
    });
  }

  let body = req.body;

  try {
    if (typeof body === "string") {
      body = JSON.parse(body);
    }
  } catch {
    body = null;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      ok: false,
      error: "Invalid request.",
    });
  }

  // Honeypot: real visitors should never fill this hidden field.
  if (body.website) {
    return res.status(200).json({ ok: true });
  }

  const name = String(body.name || "")
    .replace(/[\r\n]+/g, " ")
    .trim();

  const email = String(body.email || "").trim();
  const message = String(body.message || "").trim();

  const errors = {};

  if (name.length < 2 || name.length > 80) {
    errors.name = "Enter your name (2 to 80 characters).";
  }

  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.email = "Enter a valid email address.";
  }

  if (message.length < 10 || message.length > 2000) {
    errors.message = "Write between 10 and 2000 characters.";
  }

  if (Object.keys(errors).length) {
    return res.status(400).json({
      ok: false,
      errors,
    });
  }

  const ip =
    (req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim() ||
    req.socket?.remoteAddress ||
    "unknown";

  if (rateLimited(ip)) {
    return res.status(429).json({
      ok: false,
      error: "Too many messages. Please try again later.",
    });
  }

  const { RESEND_API_KEY, MAIL_TO, MAIL_FROM } = process.env;

  if (!RESEND_API_KEY || !MAIL_TO) {
    console.error("RESEND_API_KEY / MAIL_TO are not configured.");

    return res.status(500).json({
      ok: false,
      error: "The server is not configured to send email yet.",
    });
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          MAIL_FROM ||
          "Portfolio Contact <onboarding@resend.dev>",

        to: [MAIL_TO],

        reply_to: email,

        subject: `Portfolio message from ${name}`,

        text: `From: ${name} <${email}>\n\n${message}`,

        html: `
          <p>
            <b>From:</b>
            ${esc(name)} &lt;${esc(email)}&gt;
          </p>
          <p style="white-space:pre-wrap">${esc(message)}</p>
        `,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error(
        "Resend API error:",
        response.status,
        result.message || "Email request failed."
      );

      return res.status(502).json({
        ok: false,
        error: "The message could not be sent. Please try again later.",
      });
    }

    console.log("Contact email sent successfully:", result.id);

    return res.status(200).json({
      ok: true,
    });

  } catch (err) {
    console.error("Resend request error:", err.message);

    return res.status(502).json({
      ok: false,
      error: "The message could not be sent. Please try again later.",
    });
  }
};
