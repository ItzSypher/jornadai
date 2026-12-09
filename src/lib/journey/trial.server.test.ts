import { beforeEach, describe, expect, it, vi } from "vitest";
import { lookupTrial } from "./trial.server";

const database = vi.hoisted(() => ({ reports: [] as { email: string; cnpj: string; report_generated: boolean }[], override: null as string | null }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      let rows = database.reports;
      const query = {
        select() { return query; },
        eq(field: string, value: unknown) {
          if (table === "simulations") rows = rows.filter((r) => r[field as keyof typeof r] === value);
          return query;
        },
        ilike(_field: string, email: string) { rows = rows.filter((r) => r.email.toLowerCase() === email); return query; },
        maybeSingle() { return Promise.resolve({ data: database.override ? { status: database.override } : null, error: null }); },
        then(resolve: (value: { count: number; error: null }) => unknown) { return Promise.resolve(resolve({ count: rows.length, error: null })); },
      };
      return query;
    },
  },
}));
describe("Consulta do teste por e-mail ou CNPJ", () => {
  beforeEach(() => { database.reports = []; database.override = null; });
  it("recusa novo e-mail quando o CNPJ pontuado já foi usado", async () => {
    database.reports = [{ email: "antigo@example.com", cnpj: "12345678000190", report_generated: true }];
    expect(await lookupTrial("novo@example.com", "12.345.678/0001-90")).toBe("used");
  });
  it("não considera registros sem emissão nem CNPJ vazio", async () => {
    database.reports = [{ email: "antigo@example.com", cnpj: "", report_generated: true }, { email: "novo@example.com", cnpj: "12345678000190", report_generated: false }];
    expect(await lookupTrial("novo@example.com", "12345678000190")).toBe("available");
    expect(await lookupTrial("outro@example.com", "")).toBe("available");
  });
  it("mantém a liberação do Wallace para um CNPJ usado", async () => {
    database.reports = [{ email: "antigo@example.com", cnpj: "12345678000190", report_generated: true }];
    database.override = "released";
    expect(await lookupTrial("novo@example.com", "12345678000190")).toBe("released");
  });
});
