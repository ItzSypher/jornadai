import { describe, expect, it } from "vitest";
import { campaignRemaining, campaignStatus } from "./campaign";

const start = "2026-12-04T14:00:00.000Z";
const end = "2026-12-06T14:00:00.000Z";

describe("Campanha geral de 48 horas", () => {
  it("mantém o acesso ativo por exatamente 48 horas", () => {
    expect(campaignStatus(start, end, Date.parse(start))).toBe("active");
    expect(campaignStatus(start, end, Date.parse(end) - 1)).toBe("active");
    expect(campaignStatus(start, end, Date.parse(end))).toBe("expired");
  });

  it("mostra o tempo restante sem ultrapassar o fim da campanha", () => {
    expect(campaignRemaining(end, Date.parse(start))).toBe("48h 00min");
    expect(campaignRemaining(end, Date.parse(end) + 1000)).toBe("0h 00min");
  });
});
