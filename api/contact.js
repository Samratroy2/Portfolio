module.exports = async (req, res) => {
  const { name = "", email = "", message = "", website = "" } = req.body || {};

  if (website) return res.json({ ok: true }); // honeypot
  if (name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.trim().length < 10) {
    return res.status(400).json({ ok: false, error: "Invalid input" });
  }

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Portfolio <onboarding@resend.dev>",
        to: [process.env.CONTACT_TO],
        reply_to: email,
        subject: `Portfolio Contact - ${name.trim()}`,
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!r.ok) {
      console.error("Resend error:", r.status, await r.text());
      return res.status(500).json({ ok: false, error: "Mail failed" });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Mail failed" });
  }
};