import { useQuery } from "@tanstack/react-query";

export interface Session {
  name: string;
  email: string;
  expiresAt: string;
}
export const sessionKey = ["session"] as const;
export async function readSession({
  signal,
}: {
  signal: AbortSignal;
}): Promise<Session | null> {
  const response = await fetch("/api/auth/me", { signal });
  if (response.status === 401) return null;
  if (!response.ok) throw Error("Could not check your session.");
  return response.json();
}
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: readSession,
    retry: false,
    staleTime: 15000,
    refetchInterval: 60000,
  });
}
export async function submitAuth(
  action: "login" | "register" | "logout" | "confirm",
  body: Record<string, string> = {},
) {
  const response = await fetch("/api/auth/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) {
    if (
      (action === "login" || action === "logout") &&
      typeof BroadcastChannel !== "undefined"
    ) {
      const channel = new BroadcastChannel("dev-radar-session");
      channel.postMessage(action);
      channel.close();
    }
    return;
  }
  if (response.status === 429)
    throw Error("Too many attempts. Try again in a minute.");
  if (response.status === 403) {
    const body = await response.json().catch(() => null);
    if (action === "login" && body?.code === "EMAIL_UNCONFIRMED")
      throw Error("Confirm your email before logging in. Check your inbox.");
    if (body?.code === "REQUEST_REJECTED")
      throw Error(
        "Request blocked. Open Dev Radar at its configured address and try again.",
      );
    throw Error("Access denied. Please try again.");
  }
  if (response.status === 503 && action === "register")
    throw Error(
      "Could not send the confirmation email. Please register again.",
    );
  if (response.status === 400 && action === "confirm")
    throw Error(
      "This link is invalid, expired or already used. Log in or register again.",
    );
  if (response.status === 409) throw Error("This email is already registered.");
  if (response.status === 401) throw Error("Invalid email or password.");
  if (response.status === 400)
    throw Error("Check your email and password requirements.");
  throw Error("Service unavailable. Please try again.");
}
