"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { api, toApiError } from "@/services/api";
import { AuthShell } from "./AuthShell";
import { deliveryNote, useEmailMode } from "./emailMode";
import { useAuth } from "./useAuth";

/** Handles both the emailed link (?token=) and the "check your email" screen shown after sign-up. */
export function VerifyEmail() {
  const token = useSearchParams().get("token");
  const qc = useQueryClient();
  const { user } = useAuth();
  const mode = useEmailMode();
  const note = deliveryNote(mode);
  const verify = useMutation({ mutationFn: async (t: string) => api.post("/auth/verify-email", { token: t }), onSuccess: () => qc.invalidateQueries({ queryKey: ["auth", "me"] }) });
  const resend = useMutation({ mutationFn: async () => (await api.post<{ alreadyVerified: boolean }>("/auth/resend-verification")).data });
  // Development only, until email delivery is set up. The server refuses it elsewhere.
  const skip = useMutation({ mutationFn: async () => api.post("/auth/dev-verify"), onSuccess: () => qc.invalidateQueries({ queryKey: ["auth", "me"] }) });
  const started = useRef(false);

  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  const home = user?.roles.includes("PROVIDER") ? "/provider/listings" : "/";
  let content: React.ReactNode;
  let title = "Check Your Email";
  let subtitle = "Almost there. Please verify your email to finish setting up.";

  if (token) {
    title = "Verify Your Email";
    subtitle = "One moment while we confirm your address.";
    content = verify.isPending || verify.isIdle ? (
      <Stack alignItems="center" spacing={2}><CircularProgress aria-label="Verifying" /></Stack>
    ) : verify.isSuccess ? (
      <Stack spacing={2}><Alert severity="success">Your email address is verified. Thank you!</Alert><Button component={Link} href={user ? home : "/login"} variant="contained">{user ? "Continue" : "Sign in"}</Button></Stack>
    ) : (
      <Stack spacing={2}><Alert severity="error">{toApiError(verify.error).message}</Alert><Button component={Link} href="/verify-email" variant="outlined">Request a new link</Button></Stack>
    );
  } else if (!user) {
    content = <Stack spacing={2}><Typography>Sign in to see or resend your verification email.</Typography><Button component={Link} href="/login?next=/verify-email" variant="contained">Sign in</Button></Stack>;
  } else if (user.emailVerifiedAt) {
    title = "Email Verified";
    subtitle = "Your email address is already verified.";
    content = <Button component={Link} href={home} variant="contained">Continue</Button>;
  } else {
    content = (
      <Stack spacing={2}>
        <Typography>We sent a verification link to <strong>{user.email}</strong>. It works for 24 hours.</Typography>
        {note && <Alert severity="warning">{note}</Alert>}
        {resend.isError && <Alert severity="error">{toApiError(resend.error).message}</Alert>}
        {resend.isSuccess && <Alert severity="info">{resend.data.alreadyVerified ? "Your email is already verified." : note ? "A new link was created (see the note above)." : "A new link is on its way."}</Alert>}
        <Typography variant="body2" color="text.secondary">Didn&apos;t receive it? Check your spam folder, or request another.</Typography>
        <Button variant="outlined" disabled={resend.isPending} onClick={() => resend.mutate()}>{resend.isPending ? "Sending…" : "Resend verification email"}</Button>
        {process.env.NODE_ENV === "development" && (
          <Button variant="contained" color="warning" disabled={skip.isPending} onClick={() => skip.mutate()}>Continue without verification (development only)</Button>
        )}
        {skip.isError && <Alert severity="error">{toApiError(skip.error).message}</Alert>}
        {!user.roles.includes("PROVIDER") && <Button component={Link} href={home}>Continue to the site</Button>}
      </Stack>
    );
  }

  return (
    <AuthShell heading="Verify Your" accent="Email" intro="Verifying helps keep your account secure." points={["We send you one link", "Open it from your inbox", "It works once and expires in 24 hours"]} title={title} subtitle={subtitle}>
      {content}
    </AuthShell>
  );
}
