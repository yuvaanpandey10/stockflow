import { env } from "../../config/env.js";

export async function sendEmailVerificationEmail(
  recipient: string,
  token: string,
): Promise<void> {
  if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) {
    throw new Error("Email verification delivery is not configured.");
  }

  const verifyUrl = new URL("/verify-email", env.CLIENT_URL);
  verifyUrl.searchParams.set("email", recipient);
  verifyUrl.hash = new URLSearchParams({ token }).toString();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.AUTH_EMAIL_FROM,
      to: [recipient],
      subject: "Verify your StockFlow email address",
      text: [
        "Welcome to StockFlow.",
        "",
        `Verify your email address within 24 hours: ${verifyUrl.toString()}`,
        "",
        "If you did not create this account, you can ignore this email.",
      ].join("\n"),
      html: [
        "<p>Welcome to StockFlow.</p>",
        `<p><a href="${verifyUrl.toString()}">Verify your email address</a></p>`,
        "<p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>",
      ].join(""),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.error("Email verification delivery failed.", {
      providerStatus: response.status,
    });
    throw new Error("Email verification delivery failed.");
  }
}
