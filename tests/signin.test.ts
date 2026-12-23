import { describe, expect, it } from "vitest";
import { authMessage } from "@/lib/auth";
import { chooseWarmup } from "@/lib/engine/planner";
import { createLearner } from "@/lib/engine/state";
import { providersFrom } from "@/lib/supabase/providers";

describe("sign-in options", () => {
  it("offers only the providers Supabase has switched on", () => {
    expect(providersFrom({ external: { google: false, github: false, email: true } })).toEqual([]);
    expect(providersFrom({ external: { google: true, github: false } })).toEqual(["google"]);
    expect(providersFrom({ external: { github: true, google: true, azure: true } })).toEqual(["google", "github"]);
    expect(providersFrom(null)).toEqual([]);
  });
  it("says what to do when the confirmation email can't be sent", () => {
    for (const raw of ["Email address \"a@b.co\" not authorized", "Error sending confirmation email", "email rate limit exceeded"]) {
      expect(authMessage(raw)).toContain("without an account");
    }
    expect(authMessage("Request rate limit reached")).toContain("Too many tries");
  });
});

describe("first warm-up", () => {
  it("doesn't claim a newcomer has weaker patterns", () => {
    const now = new Date("2027-01-13T15:00:00Z");
    expect(chooseWarmup(createLearner(now, "x"), now, 2)[0].reason).toBe("A classic trap to start with");
  });
});
