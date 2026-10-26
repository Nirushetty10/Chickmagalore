"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import { registerSchema, type RegisterValues } from "@/schemas/auth";
import { toApiError } from "@/services/api";
import { AuthFormShell } from "./AuthFormShell";
import { useAuth } from "./useAuth";

export function RegisterForm() {
  const router = useRouter();
  const { register: signUp } = useAuth();
  const { register, control, handleSubmit, formState: { errors } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { accountType: "TRAVELER" },
  });

  const onSubmit = (values: RegisterValues) =>
    signUp.mutate(values, { onSuccess: () => router.replace("/verify-email") });

  return (
    <AuthFormShell mode="register" title="Create an Account" subtitle="Join our travel community and explore Chikmagalur.">
      <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(onSubmit)}>
        {signUp.isError && <Alert severity="error">{toApiError(signUp.error).message}</Alert>}
        <TextField label="Full name" autoComplete="name" error={!!errors.name} helperText={errors.name?.message} {...register("name")} />
        <TextField label="Email" type="email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} {...register("email")} />
        <TextField label="Password" type="password" autoComplete="new-password" error={!!errors.password} helperText={errors.password?.message ?? "At least 10 characters"} {...register("password")} />
        <Controller
          name="accountType"
          control={control}
          render={({ field }) => (
            <TextField select label="I am a" {...field}>
              <MenuItem value="TRAVELER">Traveler</MenuItem>
              <MenuItem value="PROVIDER">Business / provider</MenuItem>
            </TextField>
          )}
        />
        <Button type="submit" variant="contained" size="large" disabled={signUp.isPending}>
          {signUp.isPending ? "Creating account…" : "Create account"}
        </Button>
        <Typography variant="body2">
          Already have an account? <Link href="/login">Sign in</Link>
        </Typography>
      </Stack>
    </AuthFormShell>
  );
}
