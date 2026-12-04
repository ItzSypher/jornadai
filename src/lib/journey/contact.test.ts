import { describe, expect, it } from "vitest";
import { initialPlanner } from "./model";
import { wallaceContactUrl, wallaceJourneyUrl } from "./contact";

describe("Contato do Wallace após o relatório", () => {
  it("usa o WhatsApp informado pelo proprietário", () => {
    expect(wallaceContactUrl("Olá")).toBe("https://wa.me/5521966888862?text=Ol%C3%A1");
  });

  it("personaliza empresa, jornada e modelo da escala", () => {
    const planner = {
      ...initialPlanner,
      responsible: "Maria",
      company: "Padaria Central",
      hours: 42,
      restMode: "weekly",
    };
    const url = wallaceJourneyUrl(planner, "12345678-abcd-4ef0-aaaa-123456789012");
    const message = decodeURIComponent(url.split("?text=")[1] ?? "");
    expect(message).toContain("Sou Maria");
    expect(message).toContain("Empresa: Padaria Central");
    expect(message).toContain("Jornada contratual: 42h semanais");
    expect(message).toContain("Modelo: Escala 5x2 com rodízio semanal");
    expect(message).toContain("Simulação: 12345678");
  });
});
