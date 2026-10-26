"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { useAuth, type Role } from "@/features/auth/useAuth";

/**
 * UI convenience only. The API enforces roles on every request; this just avoids showing
 * screens that would fail.
 */
export function RequireRole({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading === null && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isLoading, user, router, pathname]);

  if (isLoading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", py: 10 }}>
        <CircularProgress aria-label="Loading" />
      </Box>
    );
  }
  if (!user) return null;
  if (!user.roles.includes(role)) return <Alert severity="error" sx={{ m: 3 }}>You don&apos;t have access to this area.</Alert>;
  return <>{children}</>;
}
