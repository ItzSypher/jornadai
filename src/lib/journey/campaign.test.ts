import { describe, expect, it } from "vitest";
import { publicAccessEnabled } from "./campaign";

describe("Liberação manual", () => {
  it("libera sem considerar o antigo prazo de 48h", () => {
    const settings = { public_access_enabled: true, free_access_ends_at: "2026-12-06T14:00:00Z" };
    expect(publicAccessEnabled(settings)).toBe(true);
  });
  it("bloqueia quando o administrador desliga a liberação", () => {
    expect(publicAccessEnabled({ public_access_enabled: false })).toBe(false);
  });
  it("não libera quando os parâmetros estão indisponíveis", () => {
    expect(publicAccessEnabled(null)).toBe(false);
  });
});
