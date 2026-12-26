import { env } from "../../config/env.js";

export async function sendPasswordResetEmail(
  recipient: string,
  token: string,
): Promise<void> {
  if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) {
    // Production configuration validation requires both values. This warning
    // keeps local development bootable without exposing reset tokens in logs.
    throw new Error("Password reset email delivery is not configured.");
  }

  const resetUrl = new URL("/reset-password", env.CLIENT_URL);
  resetUrl.hash = new URLSearchParams({ token }).toString();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.AUTH_EMAIL_FROM,
      to: [recipient],
      subject: "Reset your StockFlow password",
      text: [
        "We received a request to reset your StockFlow password.",
        "",
        `Use this one-time link within 30 minutes: ${resetUrl.toString()}`,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
      html: [
        "<p>We received a request to reset your StockFlow password.</p>",
        `<p><a href="${resetUrl.toString()}">Reset your password</a></p>`,
        "<p>This one-time link expires in 30 minutes. If you did not request this, you can ignore this email.</p>",
      ].join(""),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.error("Password reset email delivery failed.", {
      providerStatus: response.status,
    });
    throw new Error("Password reset email delivery failed.");
  }
}
