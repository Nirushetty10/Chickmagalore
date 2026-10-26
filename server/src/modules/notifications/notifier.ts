import { prisma } from "../../database/prisma.js";
import { getEmailSender } from "../../integrations/email.js";
import { logger } from "../../utils/logger.js";

export interface NotifyArgs {
  userId?: string | null;
  email?: string | null;
  kind: string;
  title: string;
  body: string;
  enquiryId?: string;
}

/**
 * In-app row (when the recipient has an account) plus an email attempt (when we have an address).
 * Best effort: a failure is logged and never breaks the request that triggered it. Callers invoke
 * this AFTER their transaction commits. Email text never contains a traveler's contact details.
 */
export async function notify(a: NotifyArgs): Promise<void> {
  if (a.userId) {
    try {
      await prisma.notification.create({ data: { userId: a.userId, kind: a.kind, title: a.title, body: a.body, enquiryId: a.enquiryId } });
    } catch (err) {
      logger.error({ err, kind: a.kind }, "Failed to store in-app notification");
    }
  }
  if (a.email) {
    try {
      await getEmailSender().send({ to: a.email, subject: a.title, text: a.body });
    } catch (err) {
      logger.error({ err, kind: a.kind }, "Email sender threw");
    }
  }
}
