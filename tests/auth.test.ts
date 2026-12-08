import { describe, expect, it } from "vitest";
import { authMessage, initials, passwordProblem, safeNext } from "@/lib/auth";

describe("account helpers", () => {
  it("only follows same-site paths after logging in", () => {
    expect(safeNext("/mistakes")).toBe("/mistakes");
    expect(safeNext("//evil.example")).toBe("/today");
    expect(safeNext("/\\evil.example")).toBe("/today");
    expect(safeNext("https://evil.example")).toBe("/today");
    expect(safeNext(null, "/account")).toBe("/account");
  });
  it("turns away weak passwords and says why", () => {
    expect(passwordProblem("short")).toMatch(/8 characters/);
    expect(passwordProblem("password")).toMatch(/common/);
    expect(passwordProblem("aaaaaaaaaa")).toMatch(/repeat/);
    expect(passwordProblem("nora.moor", "nora.moor@cmu.edu")).toMatch(/email/);
    expect(passwordProblem("x".repeat(73))).toMatch(/72/);
    expect(passwordProblem("correct horse battery")).toBeNull();
  });
  it("words common sign-in errors plainly", () => {
    expect(authMessage("User already registered")).toMatch(/already an account/);
    expect(authMessage("Invalid login credentials")).toMatch(/don't match/);
    expect(authMessage("Something else")).toBe("Something else");
  });
  it("makes initials for the account button", () => {
    expect(initials("Nora Moor", "n@x.com")).toBe("NM");
    expect(initials("Nora", "n@x.com")).toBe("N");
    expect(initials(null, "devnmoor@gmail.com")).toBe("D");
  });
});
