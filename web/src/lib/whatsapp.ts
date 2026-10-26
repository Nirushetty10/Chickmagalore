/**
 * Click-to-chat link. Opening it only starts a chat in the user's own WhatsApp;
 * nothing is sent until they press send, so the UI must never say a message was sent.
 * The message contains only public listing info, never traveler details.
 */
export function whatsappUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
