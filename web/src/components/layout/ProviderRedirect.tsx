"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Keeps a business account inside its dashboard, and on the verify screen until the email is confirmed.
 * `verifiedAt` is undefined while the profile is still loading: do nothing then.
 */
export function ProviderRedirect({ verifiedAt }: { verifiedAt?: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (verifiedAt === undefined || /^\/(verify-email|register|login|reset-password|forgot-password)(\/|$)/.test(pathname)) return;
    if (verifiedAt === null) router.replace("/verify-email");
    else if (!/^\/(provider|listings)(\/|$)/.test(pathname)) router.replace("/provider/listings");
  }, [verifiedAt, pathname, router]);
  return null;
}
