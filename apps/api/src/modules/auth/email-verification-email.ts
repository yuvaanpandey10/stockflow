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
    let providerMessage = "No provider error message was returned.";
    try {
      const payload: unknown = await response.json();
      if (
        payload &&
        typeof payload === "object" &&
        "message" in payload &&
        typeof payload.message === "string"
      ) {
        providerMessage = payload.message.slice(0, 300);
      }
    } catch {
      // Keep the provider status even when the response body is not JSON.
    }
    console.error("Email verification delivery failed.", {
      providerStatus: response.status,
      providerMessage,
    });
    throw new Error(
      `Email verification delivery failed (provider HTTP ${response.status}).`,
    );
  }

  let providerMessageId: string | undefined;
  try {
    const payload: unknown = await response.json();
    if (
      payload &&
      typeof payload === "object" &&
      "id" in payload &&
      typeof payload.id === "string"
    ) {
      providerMessageId = payload.id;
    }
  } catch {
    // A successful HTTP response still means the provider accepted the request.
  }
  console.info("Email verification request accepted by Resend.", {
    providerMessageId: providerMessageId ?? "not-returned",
  });
}
