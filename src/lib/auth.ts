/** Small, pure helpers for the account pages (kept apart from React so they're easy to test). */

/** Only same-site paths, never a full URL from the query string. */
export function safeNext(raw: string | null, fallback = "/today"): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : fallback;
}

const COMMON = new Set(["password", "password1", "12345678", "123456789", "qwertyui", "iloveyou", "11111111", "abcdefgh", "cruxle123", "letmein1"]);

/** Why a password won't do, or null. (Supabase enforces its own minimum too.) */
export function passwordProblem(pw: string, email = ""): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 72) return "Use at most 72 characters.";
  if (COMMON.has(pw.toLowerCase())) return "That password is too common. Pick something only you would use.";
  if (/^(.)\1+$/.test(pw)) return "Don't repeat one character.";
  if (email && pw.toLowerCase() === email.toLowerCase().split("@")[0]) return "Don't use your email name as your password.";
  return null;
}

/** Friendlier wording for the errors people actually hit. */
export function authMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("already exists")) return "There's already an account with this email. Log in instead, or reset your password.";
  if (m.includes("invalid login credentials")) return "That email and password don't match. Check them, or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first: open the link we sent you. Check spam if it isn't there.";
  if (m.includes("not authorized") || m.includes("error sending") || m.includes("email rate limit"))
    return "We couldn't send your confirmation email. You can keep practicing without an account: your progress is saved in this browser and comes with you when you sign up later.";
  if (m.includes("provider is not enabled")) return "That way of signing in isn't available yet. Use your email instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  return raw;
}

/** "Nora Moor" -> "NM"; with no name, the first letter of the email. */
export function initials(name: string | null, email: string | null): string {
  const src = (name || email || "?").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (name && parts[1] ? parts[1][0] : "")).toUpperCase();
}
