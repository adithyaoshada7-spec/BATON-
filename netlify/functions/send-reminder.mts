import type { Context } from "@netlify/functions";

interface ReminderPayload {
  to?: string;
  recipientName?: string;
  subject?: string;
  html?: string;
}

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const payload = (await req.json()) as ReminderPayload;
    if (!payload.to || !payload.subject || !payload.html) {
      return Response.json(
        { error: "Missing required fields: to, subject, html" },
        { status: 400 }
      );
    }

    const apiKey = Netlify.env.get("RESEND_API_KEY");
    const fromEmail =
      Netlify.env.get("RESEND_FROM_EMAIL") ||
      "BATON - Faith & Hope <notifications@faithandhope.lk>";

    if (!apiKey) {
      return Response.json({
        sent: false,
        mode: "in_app_only",
        message: "RESEND_API_KEY is not configured; reminder recorded in-app.",
      });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return Response.json({ sent: false, error: data }, { status: res.status });
    }

    return Response.json({ sent: true, mode: "resend", id: data.id });
  } catch (err) {
    return Response.json(
      {
        sent: false,
        error: err instanceof Error ? err.message : "Unexpected server error",
      },
      { status: 500 }
    );
  }
};
