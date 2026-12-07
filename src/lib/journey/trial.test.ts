import { describe, expect, it } from "vitest";
import { normalizeEmail, trialAllows, trialMessage, trialStatus } from "./trial";

describe("Teste grátis por e-mail", () => {
  it("permite a primeira emissão de um e-mail novo", () => {
    expect(trialStatus(null, 0)).toBe("available");
    expect(trialAllows("available")).toBe(true);
  });
  it("encerra o acesso depois de uma emissão gratuita", () => {
    expect(trialStatus(null, 1)).toBe("used");
    expect(trialAllows("used")).toBe(false);
    expect(trialMessage("used")).toContain("Você já fez um teste gratuito de emissão");
  });
  it("libera novamente quando o administrador autoriza o e-mail", () => {
    expect(trialStatus("released", 5)).toBe("released");
    expect(trialAllows("released")).toBe(true);
  });
  it("bloqueia quando o administrador bloqueia, mesmo sem emissão anterior", () => {
    expect(trialStatus("blocked", 0)).toBe("blocked");
    expect(trialAllows("blocked")).toBe(false);
  });
  it("trata o mesmo e-mail com maiúsculas e espaços como um só", () => {
    expect(normalizeEmail("  Contato@Empresa.COM.br ")).toBe("contato@empresa.com.br");
  });
});
