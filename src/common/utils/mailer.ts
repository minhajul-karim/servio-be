import { env } from "../../env";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

export async function sendMail(to: string, subject: string, html: string): Promise<void> {
  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: env.MAIL_FROM },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Brevo send failed with status ${response.status}: ${detail.slice(0, 200)}`);
  }
}
