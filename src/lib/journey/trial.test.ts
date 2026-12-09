import { describe, expect, it } from "vitest";
import { normalizeCnpj, normalizeEmail, trialAllows, trialMessage, trialStatus } from "./trial";

describe("Teste grátis por e-mail", () => {
  it("impede outro e-mail de reutilizar um CNPJ que já emitiu", () => {
    expect(trialStatus(null, 0, 1)).toBe("used");
    expect(trialStatus(null, 0, 0)).toBe("available");
  });
  it("preserva a decisão do Wallace mesmo quando o CNPJ já emitiu", () => {
    expect(trialStatus("released", 0, 3)).toBe("released");
    expect(trialStatus("blocked", 0, 0)).toBe("blocked");
  });
  it("identifica o mesmo CNPJ com e sem pontuação", () => {
    expect(normalizeCnpj("12.345.678/0001-90")).toBe("12345678000190");
  });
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
