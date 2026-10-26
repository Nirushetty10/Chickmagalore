import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}
export type EmailResult = "sent" | "logged" | "not_configured" | "failed";
/** none: nothing is delivered. console: printed in the server log for local development. live: really delivered. */
export type EmailMode = "none" | "console" | "live";

/** Swap in a real provider (SES, Resend, SMTP...) by implementing this interface and calling setEmailSender. */
export interface EmailSender {
  readonly mode: EmailMode;
  send(message: EmailMessage): Promise<EmailResult>;
}

const mask = (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2");

/**
 * Honest default for staging/production: no provider is wired up, so nothing is sent and that is logged as such.
 * NEEDS_CONFIRMATION: choose an email provider and add an adapter. Until then, password reset and
 * verification links cannot reach users on a deployed site.
 */
export class UnconfiguredEmailSender implements EmailSender {
  readonly mode = "none" as const;
  async send(message: EmailMessage): Promise<EmailResult> {
    logger.warn({ to: mask(message.to), subject: message.subject }, "Email NOT sent: no email provider is configured");
    return "not_configured";
  }
}

/** Development only: prints the whole message (including any links) so flows can be tried locally. Never delivers. */
export class ConsoleEmailSender implements EmailSender {
  readonly mode = "console" as const;
  async send(message: EmailMessage): Promise<EmailResult> {
    logger.info({ to: message.to, subject: message.subject, text: message.text }, "DEV EMAIL (printed here, NOT delivered)");
    return "logged";
  }
}

let sender: EmailSender = env.NODE_ENV === "development" ? new ConsoleEmailSender() : new UnconfiguredEmailSender();
export const getEmailSender = () => sender;
/** For tests and for wiring a real adapter at startup. */
export const setEmailSender = (s: EmailSender) => {
  sender = s;
};
