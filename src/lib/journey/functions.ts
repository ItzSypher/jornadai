import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { plannerSchema } from "./model";
import { calculate } from "./calculator";
import { checkCompliance } from "./compliance";
import { generateRoster, rosterCoverage } from "./roster";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicAccessEnabled } from "./campaign";
import { isProtectedSuperAdmin } from "./permissions";
import { normalizeEmail, trialAllows, trialMessage } from "./trial";
import { lookupTrial } from "./trial.server";
const leadSchema = z.object({
  planner: plannerSchema,
  name: z.string().min(2).max(120),
  company: z.string().min(2).max(160),
  email: z.string().email().max(160),
  phone: z.string().regex(/^[\d\s()+-]{10,25}$/),
  consent: z.literal(true),
  report: z.boolean(),
});
export const saveSimulation = createServerFn({ method: "POST" })
  .inputValidator(leadSchema)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error: countError } = await supabaseAdmin
      .from("simulations")
      .select("id", { head: true, count: "exact" })
      .eq("email", data.email)
      .gte("created_at", new Date(Date.now() - 3600000).toISOString());
    if (countError) throw new Error("Não foi possível registrar a simulação. Tente novamente.");
    if ((count ?? 0) >= 10)
      throw new Error("Limite de relatórios por hora atingido. Tente novamente mais tarde.");
    const { data: settings } = await supabaseAdmin
      .from("app_settings")
      .select("monthly_factor,public_access_enabled")
      .eq("id", 1)
      .single();
    if (!settings || !publicAccessEnabled(settings))
      throw new Error("O acesso está temporariamente bloqueado pela administração. Fale com Wallace Moura.");
    const trial = await lookupTrial(data.email);
    if (!trialAllows(trial)) throw new Error(trialMessage(trial));
    const { data: rules, error: rulesError } = await supabaseAdmin.from("labor_rules").select("*");
    if (rulesError) throw new Error("Não foi possível conferir as regras cadastradas.");
    const roster = generateRoster(data.planner);
    const monthlyFactor = Number(settings?.monthly_factor ?? 5);
    const result = {
      ...calculate(roster[0]?.rows ?? data.planner.rows, data.planner.hours, monthlyFactor),
      employees: roster.map((schedule) => ({
        name: schedule.name,
        restDays: schedule.restDays,
        ...calculate(schedule.rows, data.planner.hours, monthlyFactor),
      })),
      coverage: rosterCoverage(roster, data.planner.businessDays),
      compliance: checkCompliance(data.planner, rules ?? []),
    };
    const { data: row, error } = await supabaseAdmin
      .from("simulations")
      .insert({
        company: data.company,
        cnpj: data.planner.cnpj.replace(/\D/g, ""),
        contact_name: data.name,
        email: normalizeEmail(data.email),
        phone: data.phone,
        payload: data.planner,
        result,
        report_generated: data.report,
      })
      .select("id,created_at")
      .single();
    if (error) throw new Error("Não foi possível salvar a simulação. Tente novamente.");
    return { ...row, result };
  });
export const checkTrial = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.string().email().max(160) }))
  .handler(async ({ data }) => ({ status: await lookupTrial(data.email) }));
export const publicParameters = createServerFn({ method: "GET" }).handler(async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "",
    url = process.env["SUPABASE_URL"] ?? "";
  const client = createClient(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client
    .from("app_settings")
    .select("whatsapp,monthly_factor,public_access_enabled")
    .eq("id", 1)
    .single();
  if (error) throw new Error("Não foi possível carregar os parâmetros.");
  return data as {
    whatsapp: string;
    monthly_factor: number;
    public_access_enabled: boolean;
  };
});
export const publicRules = createServerFn({ method: "GET" }).handler(async () => {
  // Public projection contains normative parameters only, not collective agreements or customer records.
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "",
    url = process.env["SUPABASE_URL"] ?? "";
  const client = createClient(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client
    .from("labor_rules")
    .select("title,kind,minutes,reference,source_url,updated_on");
  if (error) throw new Error("Não foi possível conferir os parâmetros.");
  return (data ?? []) as {
    title: string;
    kind: string;
    minutes: number;
    reference: string;
    source_url: string;
    updated_on: string;
  }[];
});
export const adminData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) throw new Error("Esta conta ainda não tem permissão administrativa.");
    const [simulations, agreements, rules, settings, roles, access] = await Promise.all([
      context.supabase
        .from("simulations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase.from("collective_agreements").select("*"),
      context.supabase.from("labor_rules").select("*"),
      context.supabase.from("app_settings").select("*").single(),
      context.supabase.from("user_roles").select("*"),
      context.supabase.from("trial_access").select("email,status,updated_at"),
    ]);
    for (const response of [simulations, agreements, rules, settings, roles, access])
      if (response.error) throw new Error("Não foi possível carregar o painel.");
    return {
      simulations: simulations.data ?? [],
      agreements: agreements.data ?? [],
      rules: rules.data ?? [],
      settings: settings.data,
      roles: roles.data ?? [],
      access: access.data ?? [],
      userId: context.userId,
    };
  });
const ruleSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(3).max(160),
  kind: z.enum(["weekly_max", "daily_max", "rest_min", "break_min"]),
  minutes: z.coerce.number().int().min(1).max(10080),
  source_url: z.string().url(),
  reference: z.string().min(3).max(200),
  updated_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(1000),
});
const agreementSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().min(3).max(200),
    source_url: z.string().url(),
    reference: z.string().min(3).max(200),
    starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    territory: z.string().min(2).max(200),
    category: z.string().min(2).max(160),
    employer_union: z.string().max(160),
    worker_union: z.string().max(160),
    weekly_hours: z.coerce.number().min(1).max(80),
    details: z.object({
      salary_floor: z.string(),
      adjustments: z.string(),
      benefits: z.string(),
      premiums: z.string(),
      special_rules: z.string(),
    }),
  })
  .refine((v) => v.ends_on >= v.starts_on, "Vigência inválida");
export const adminMutate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.discriminatedUnion("action", [
      z.object({ action: z.literal("rule"), value: ruleSchema }),
      z.object({ action: z.literal("agreement"), value: agreementSchema }),
      z.object({
        action: z.literal("settings"),
        value: z.object({
          whatsapp: z.string().max(25),
          monthly_factor: z.coerce.number().min(1).max(6),
          public_access_enabled: z.boolean(),
        }),
      }),
      z.object({
        action: z.literal("user"),
        email: z.string().email(),
        role: z.enum(["admin", "user"]),
      }),
      z.object({
        action: z.literal("access"),
        email: z.string().email().max(160),
        status: z.enum(["released", "blocked", "default"]),
      }),
      z.object({
        action: z.literal("delete"),
        table: z.enum(["labor_rules", "collective_agreements"]),
        id: z.string().uuid(),
      }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) throw new Error("Acesso não autorizado.");
    if (data.action === "user") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      let found: string | undefined;
      for (let page = 1; page <= 100; page++) {
        const { data: users, error } = await supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: 100,
        });
        if (error) throw new Error("Não foi possível consultar usuários.");
        found = users.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id;
        if (found || users.users.length < 100) break;
      }
      if (!found) throw new Error("Peça ao usuário que crie sua conta primeiro.");
      if (found === context.userId) throw new Error("Não altere sua própria permissão.");
      const { data: ownerRoles, error: ownerError } = await context.supabase
        .from("user_roles").select("role").eq("user_id", found);
      if (ownerError) throw new Error("Não foi possível conferir a permissão da conta.");
      if (isProtectedSuperAdmin(ownerRoles ?? []))
        throw new Error("O super administrador não pode ser alterado por este formulário.");
      const { error: delError } = await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", found);
      if (delError) throw new Error("Falha ao alterar permissão.");
      const { error } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: found, role: data.role });
      if (error) throw new Error("Falha ao salvar permissão.");
      return { ok: true };
    }
    let response;
    if (data.action === "access") {
      const email = normalizeEmail(data.email);
      response =
        data.status === "default"
          ? await context.supabase.from("trial_access").delete().eq("email", email)
          : await context.supabase.from("trial_access").upsert({
              email,
              status: data.status,
              updated_at: new Date().toISOString(),
              updated_by: context.userId,
            });
    } else if (data.action === "rule") {
      const { id, ...value } = data.value;
      response = await context.supabase
        .from("labor_rules")
        .upsert({ ...value, ...(id ? { id } : {}) });
    } else if (data.action === "agreement") {
      const { id, ...value } = data.value;
      response = await context.supabase
        .from("collective_agreements")
        .upsert({ ...value, ...(id ? { id } : {}), updated_at: new Date().toISOString() });
    } else if (data.action === "settings")
      response = await context.supabase.from("app_settings").update(data.value).eq("id", 1);
    else response = await context.supabase.from(data.table).delete().eq("id", data.id);
    if (response.error) throw new Error("Não foi possível salvar a alteração.");
    return { ok: true };
  });
