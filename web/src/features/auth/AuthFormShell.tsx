import { AuthShell } from "./AuthShell";

/** Sign-in / sign-up shell. Copy only promises what an account really gives you. */
export function AuthFormShell({ title, subtitle, mode, children }: { title: string; subtitle: string; mode: "login" | "register"; children: React.ReactNode }) {
  return (
    <AuthShell
      heading={mode === "login" ? "Explore Chikmagalur" : "Join"}
      accent={mode === "login" ? "Your Way" : "Chikmagalur"}
      intro={mode === "login" ? "Pick up your trips, saved places and enquiries where you left off." : "Create a free account to keep your plans in one place."}
      points={["Save your favorite places", "Create and manage trip plans", "Track your enquiries and quotes"]}
      title={title}
      subtitle={subtitle}
    >
      {children}
    </AuthShell>
  );
}
