import { describe, expect, it } from "vitest";
import { isProtectedSuperAdmin } from "./permissions";

describe("Proteção do super administrador", () => {
  it("impede rebaixar o super administrador pelo editor comum", () => {
    expect(isProtectedSuperAdmin([{ role: "super_admin" }])).toBe(true);
    expect(isProtectedSuperAdmin([{ role: "admin" }, { role: "super_admin" }])).toBe(true);
  });
  it("permite alterar os demais perfis autorizados", () => {
    expect(isProtectedSuperAdmin([{ role: "admin" }])).toBe(false);
    expect(isProtectedSuperAdmin([{ role: "user" }])).toBe(false);
  });
});