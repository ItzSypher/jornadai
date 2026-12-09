import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { LogOut, Download, Search, Plus, Save, Trash2, ArrowLeft, ShieldCheck, Mail, MessageCircle } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Header, Footer, Field } from "@/components/journey/shared";
import { adminData, adminMutate } from "@/lib/journey/functions";
import { plannerSchema } from "@/lib/journey/model";
import { normalizeCnpj, normalizeEmail, trialStatus, type TrialStatus } from "@/lib/journey/trial";
import { downloadReport } from "@/lib/journey/report";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
export const Route = createFileRoute("/admin")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "JORNADAI — Administração de Jornadas" },
      {
        name: "description",
        content:
          "Área restrita do JORNADAI, da Moura Assessoria Empresarial, para acompanhar simulações e gerenciar referências trabalhistas.",
      },
      { property: "og:title", content: "JORNADAI — Administração de Jornadas" },
      {
        property: "og:description",
        content: "Gestão protegida de simulações, convenções e parâmetros de jornada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Admin,
});
function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("Contatos");
  const [search, setSearch] = useState("");
  const [accessEmail, setAccessEmail] = useState("");
  const [editor, setEditor] = useState<{ kind: "rule" | "agreement"; id?: string } | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const getAdmin = useServerFn(adminData),
    mutate = useServerFn(adminMutate);
  const data = useQuery({
    queryKey: ["admin", session?.user.id],
    queryFn: () => getAdmin(),
    enabled: ready && !!session,
    retry: false,
  });
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) {
        setSession(data.session);
        setReady(true);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setReady(true);
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  async function auth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/admin",
        });
        if (error) throw error;
        setMessage("Enviamos um link para redefinir sua senha.");
      } else if (mode === "newpassword") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMode("login");
        setMessage("Senha atualizada.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + "/admin" },
        });
        if (error) throw error;
        setMessage(
          "Cadastro concluído, sem confirmação por e-mail. O acesso ao painel depende de autorização da Moura.",
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("newpassword");
    });
    return () => subscription.unsubscribe();
  }, []);
  async function social(provider: "google" | "lovable") {
    setMessage("");
    const r = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin + "/admin",
    });
    if (r.error) setMessage("Não foi possível entrar. Tente novamente.");
  }
  async function action(input: Parameters<typeof mutate>[0]["data"]) {
    setBusy(true);
    setMessage("");
    try {
      await mutate({ data: input });
      setMessage("Alteração salva.");
      setEditor(null);
      await data.refetch();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  function startEditor(kind: "rule" | "agreement", existing?: Record<string, unknown>) {
    const details = existing?.["details"];
    const values: Record<string, string> = {};
    if (existing)
      for (const [k, v] of Object.entries(existing))
        if (typeof v === "string" || typeof v === "number") values[k] = String(v);
    if (details && typeof details === "object")
      for (const [k, v] of Object.entries(details)) values[k] = String(v);
    setForm({
      kind: "weekly_max",
      minutes: "2640",
      weekly_hours: "44",
      updated_on: "2026-12-03",
      ...values,
    });
    setEditor(
      existing && typeof existing["id"] === "string" ? { kind, id: existing["id"] } : { kind },
    );
  }
  function f(key: string, label: string, type = "text", required = true) {
    return (
      <Field label={label} key={key}>
        <input
          required={required}
          type={type}
          value={form[key] ?? ""}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      </Field>
    );
  }
  function exportCSV() {
    const rows = data.data?.simulations ?? [];
    const csv = [
      "Empresa,CNPJ,Responsável,E-mail,WhatsApp,Data",
      ...rows.map((r) =>
        [r.company, r.cnpj, r.contact_name, r.email, r.phone, r.created_at]
          .map(
            (v) =>
              `"${String(v)
                .replace(/"/g, '""')
                .replace(/^[=+@-]/, "'")}"`,
          )
          .join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "JORNADAI-simulacoes.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  const simulations = (data.data?.simulations ?? []).filter(
    (r) =>
      `${r.company} ${r.cnpj} ${r.email} ${r.contact_name} ${r.phone}`
        .toLowerCase()
        .includes(search.toLowerCase().replace(/[.\/-]/g, "")) ||
      r.company.toLowerCase().includes(search.toLowerCase()),
  );
  const overrides = new Map((data.data?.access ?? []).map((row) => [row.email, row.status]));
  const issued = new Map<string, number>();
  const companyIssued = new Map<string, number>();
  for (const r of data.data?.simulations ?? []) {
    const cnpj = normalizeCnpj(r.cnpj);
    if (r.report_generated && cnpj.length === 14)
      companyIssued.set(cnpj, (companyIssued.get(cnpj) ?? 0) + 1);
  }
  for (const r of data.data?.simulations ?? [])
    if (r.report_generated)
      issued.set(normalizeEmail(r.email), (issued.get(normalizeEmail(r.email)) ?? 0) + 1);
  const accessOf = (email: string, cnpj = ""): TrialStatus =>
    trialStatus(overrides.get(normalizeEmail(email)), issued.get(normalizeEmail(email)) ?? 0, companyIssued.get(normalizeCnpj(cnpj)) ?? 0);
  const accessLabel: Record<TrialStatus, string> = {
    available: "Teste grátis disponível",
    used: "Teste grátis usado · sem acesso",
    released: "Liberado por você",
    blocked: "Bloqueado por você",
  };
  const accessControls = (email: string, cnpj = "") => {
    const status = accessOf(email, cnpj);
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={`text-[11px] font-semibold ${status === "released" || status === "available" ? "text-foreground" : "text-destructive"}`}
        >
          {accessLabel[status]}
        </span>
        {status !== "released" && (
          <Button size="sm" disabled={busy} onClick={() => action({ action: "access", email, status: "released" })}>
            Liberar
          </Button>
        )}
        {status !== "blocked" && (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => action({ action: "access", email, status: "blocked" })}>
            Bloquear
          </Button>
        )}
        {(status === "released" || status === "blocked") && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => action({ action: "access", email, status: "default" })}>
            Voltar ao padrão
          </Button>
        )}
      </div>
    );
  };
  const contactEmails = new Set((data.data?.simulations ?? []).map((r) => normalizeEmail(r.email)));
  const otherOverrides = [...overrides.keys()].filter((email) => !contactEmails.has(email));
  return (
    <>
      <Header />
      <main className="page-wrap py-9">
        {!session || mode === "newpassword" ? (
          <section className="form-panel mx-auto max-w-md">
            <div className="panel-head">
              <h1 className="text-xl font-bold">
                {mode === "signup"
                  ? "Criar conta"
                  : mode === "reset"
                    ? "Recuperar acesso"
                    : mode === "newpassword"
                      ? "Nova senha"
                      : "Área restrita JORNADAI"}
              </h1>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Simulações, convenções e gestão de jornadas. Acesso exclusivo a contas autorizadas.
              </p>
            </div>
            <form className="panel-body space-y-5" onSubmit={auth}>
              {mode !== "newpassword" && (
                <Field label="E-mail">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
              )}
              {mode !== "reset" && (
                <Field label="Senha">
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              )}
              <Button className="h-11 w-full" disabled={busy}>
                {busy
                  ? "Aguarde…"
                  : mode === "signup"
                    ? "Criar conta"
                    : mode === "reset"
                      ? "Enviar link"
                      : mode === "newpassword"
                        ? "Salvar senha"
                        : "Entrar"}
              </Button>
              {mode === "login" && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    onClick={() => social("google")}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    Continuar com Google
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    onClick={() => social("lovable")}
                  >
                    <LovableMark />
                    Continuar com Lovable
                  </Button>
                </>
              )}
              {message && (
                <p role="status" className="text-xs leading-5 text-warning">
                  {message}
                </p>
              )}
              <div className="flex justify-between">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => {
                    setMode(mode === "login" ? "signup" : "login");
                    setMessage("");
                  }}
                >
                  {mode === "login" ? "Criar conta" : "Voltar para entrar"}
                </Button>
                {mode === "login" && (
                  <Button type="button" variant="link" onClick={() => setMode("reset")}>
                    Esqueci minha senha
                  </Button>
                )}
              </div>
            </form>
          </section>
        ) : (
          <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground">
                  GESTÃO JORNADAI
                </span>
                <h1 className="headline mt-2">Painel de jornadas</h1>
                <p className="mt-2 text-xs text-muted-foreground">{session.user.email}{data.data?.roles.some((r) => r.user_id === session.user.id && r.role === "super_admin") ? " · Super administrador" : ""}</p>
              </div>
              <Button variant="outline" onClick={() => supabase.auth.signOut()}>
                <LogOut />
                Sair
              </Button>
            </div>
            {data.isPending ? (
              <p>Carregando painel…</p>
            ) : data.isError ? (
              <div className="alert-warning">
                <ShieldCheck className="mb-3" />
                <p>{data.error.message}</p>
                <p className="mt-2">
                  Sua conta está criada, mas apenas administradores autorizados pela Moura podem
                  consultar dados de clientes.
                </p>
                <Button variant="outline" className="mt-4" onClick={() => data.refetch()}>
                  Conferir acesso novamente
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4">
                  {[
                    "Contatos",
                    "Simulações",
                    "Empresas",
                    "Relatórios",
                    "Convenções",
                    "Regras",
                    "Parâmetros",
                    "Usuários",
                  ].map((t) => (
                    <Button
                      key={t}
                      variant={tab === t ? "ink" : "ghost"}
                      onClick={() => {
                        setTab(t);
                        setMessage("");
                      }}
                    >
                      {t}
                    </Button>
                  ))}
                </div>
                {message && (
                  <p role="status" className="alert-warning mb-5">
                    {message}
                  </p>
                )}
                {["Contatos", "Simulações", "Empresas", "Relatórios"].includes(tab) && (
                  <>
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Search size={16} />
                        <input
                          className="rounded border border-input bg-card p-2"
                          aria-label="Pesquisar contatos ou empresas"
                          placeholder="Nome, empresa, e-mail ou WhatsApp"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      <Button variant="outline" onClick={exportCSV}>
                        <Download />
                        Exportar CSV
                      </Button>
                    </div>
                    {tab === "Contatos" && (
                      <section className="form-panel mb-5 p-5">
                        <h2 className="text-sm font-semibold">Liberação do teste grátis</h2>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Cada e-mail emite um relatório grátis e depois perde o acesso. Libere ou
                          bloqueie um e-mail aqui ou direto em cada contato da lista.
                        </p>
                        <form
                          className="mt-4 flex flex-wrap items-end gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void action({ action: "access", email: accessEmail, status: "released" }).then(() => setAccessEmail(""));
                          }}
                        >
                          <Field label="E-mail do cliente">
                            <input
                              required
                              type="email"
                              placeholder="cliente@empresa.com.br"
                              value={accessEmail}
                              onChange={(e) => setAccessEmail(e.target.value)}
                            />
                          </Field>
                          <Button disabled={busy}>Liberar e-mail</Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy || !/^\S+@\S+\.\S+$/.test(accessEmail)}
                            onClick={() => void action({ action: "access", email: accessEmail, status: "blocked" }).then(() => setAccessEmail(""))}
                          >
                            Bloquear e-mail
                          </Button>
                        </form>
                        {otherOverrides.length > 0 && (
                          <ul className="mt-4 space-y-3 border-t border-border pt-4">
                            {otherOverrides.map((email) => (
                              <li key={email} className="text-xs">
                                <b>{email}</b>
                                {accessControls(email)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    )}
                    <div className="overflow-x-auto form-panel">
                      <table className="schedule-table">
                        <thead>
                          <tr>
                            <th>Empresa / CNPJ</th>
                            <th>Responsável / Contato</th>
                            <th>Data</th>
                            <th>Relatório</th>
                          </tr>
                        </thead>
                        <tbody>
                          {simulations
                            .filter((r, i, list) =>
                              tab === "Relatórios"
                                ? r.report_generated
                                : tab === "Empresas"
                                  ? list.findIndex((v) =>
                                      v.cnpj ? v.cnpj === r.cnpj : v.company === r.company,
                                    ) === i
                                  : true,
                            )
                            .map((r) => (
                              <tr key={r.id}>
                                <td>
                                  <b>{r.company}</b>
                                  <br />
                                  {r.cnpj || "CNPJ não informado"}
                                </td>
                                <td>
                                  <b>{r.contact_name}</b>
                                  <br />
                                  {r.email}
                                  <br />
                                  {r.phone}
                                  {tab === "Contatos" && (
                                    <div className="mt-2 flex flex-wrap gap-2">
                                      <Button asChild variant="outline" size="sm">
                                        <a href={`mailto:${encodeURIComponent(r.email)}`}><Mail /> E-mail</a>
                                      </Button>
                                      <Button asChild variant="outline" size="sm">
                                        <a href={`https://wa.me/${r.phone.replace(/\D/g, "").startsWith("55") && r.phone.replace(/\D/g, "").length >= 12 ? r.phone.replace(/\D/g, "") : `55${r.phone.replace(/\D/g, "")}`}?text=${encodeURIComponent(`Olá, ${r.contact_name}! Aqui é Wallace Moura. Recebi a simulação de jornada da empresa ${r.company} pelo JORNADAI e gostaria de revisar a escala com você.`)}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
                                      </Button>
                                    </div>
                                  )}
                                  {tab === "Contatos" && accessControls(r.email, r.cnpj)}
                                </td>
                                <td>{new Date(r.created_at).toLocaleDateString("pt-BR")}</td>
                                <td>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={async () => {
                                      const p = plannerSchema.safeParse(r.payload);
                                      if (p.success)
                                        await downloadReport(
                                          p.data,
                                          r.id,
                                          r.created_at,
                                          Number(data.data?.settings?.monthly_factor ?? 5),
                                        );
                                      else
                                        setMessage(
                                          "Registro incompatível com os parâmetros atuais.",
                                        );
                                    }}
                                  >
                                    <Download />
                                    Consultar PDF
                                  </Button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                      {!simulations.length && (
                        <p className="p-8 text-center text-sm text-muted-foreground">
                          Nenhum registro encontrado.
                        </p>
                      )}
                    </div>
                    <p className="mt-3 text-[10px] text-muted-foreground">
                      Até 500 registros recentes. Dados de clientes são restritos à administração.
                    </p>
                  </>
                )}
                {tab === "Regras" && (
                  <>
                    <div className="mb-5 flex justify-between">
                      <h2 className="text-lg font-semibold">Parâmetros trabalhistas</h2>
                      <Button onClick={() => startEditor("rule")}>
                        <Plus />
                        Cadastrar regra
                      </Button>
                    </div>
                    <p className="mb-4 text-xs text-muted-foreground">
                      Cada regra exige fonte e referência. Parâmetros cadastrados são aplicados às
                      simulações públicas.
                    </p>
                    <div className="space-y-3">
                      {data.data?.rules.map((r) => (
                        <div
                          key={r.id}
                          className="form-panel flex flex-wrap items-center justify-between gap-4 p-5"
                        >
                          <div>
                            <b>{r.title}</b>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {r.minutes} minutos · {r.reference} · {r.updated_on}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={() => startEditor("rule", r)}>
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Excluir ${r.title}`}
                              title="Excluir regra"
                              onClick={() => {
                                if (window.confirm("Excluir esta regra?"))
                                  action({ action: "delete", table: "labor_rules", id: r.id });
                              }}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {tab === "Convenções" && (
                  <>
                    <div className="mb-5 flex flex-wrap justify-between gap-3">
                      <h2 className="text-lg font-semibold">Instrumentos coletivos</h2>
                      <Button onClick={() => startEditor("agreement")}>
                        <Plus />
                        Cadastrar convenção
                      </Button>
                    </div>
                    <p className="mb-4 text-xs leading-5 text-muted-foreground">
                      Cadastro documental. A vinculação jurídica a cada empresa exige análise
                      humana; nenhuma convenção é inferida automaticamente pelo CNAE.
                    </p>
                    <div className="space-y-3">
                      {data.data?.agreements.map((r) => (
                        <div
                          key={r.id}
                          className="form-panel flex flex-wrap items-center justify-between gap-4 p-5"
                        >
                          <div>
                            <b>{r.title}</b>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {r.category} · {r.territory}
                              <br />
                              {r.starts_on} a {r.ends_on} · {r.weekly_hours}h
                            </p>
                          </div>
                          <Button variant="outline" onClick={() => startEditor("agreement", r)}>
                            Editar
                          </Button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {tab === "Parâmetros" && (
                  <form
                    className="form-panel max-w-lg p-6 space-y-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const values = new FormData(e.currentTarget);
                      action({
                        action: "settings",
                        value: {
                          whatsapp: String(values.get("whatsapp")),
                          monthly_factor: Number(values.get("factor")),
                          public_access_enabled: values.get("public_access_enabled") === "on",
                        },
                      });
                    }}
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-border pb-5">
                      <div>
                        <label htmlFor="public-access" className="text-sm font-semibold">Liberar uso do aplicativo</label>
                        <p className="mt-1 text-xs text-muted-foreground">Sem prazo automático. O painel continua acessível quando o aplicativo estiver bloqueado.</p>
                      </div>
                      <Switch id="public-access" name="public_access_enabled" defaultChecked={data.data?.settings?.public_access_enabled ?? true} />
                    </div>
                    <Field label="WhatsApp Moura (país + DDD + número)">
                      <input
                        name="whatsapp"
                        defaultValue={data.data?.settings?.whatsapp ?? ""}
                        placeholder="55 + DDD + número"
                        pattern="[0-9+\s()-]*"
                      />
                    </Field>
                    <Field
                      label="Fator mensal estimado"
                      hint="Multiplicador da carga semanal. Não representa divisor salarial."
                    >
                      <input
                        name="factor"
                        type="number"
                        min="1"
                        max="6"
                        step="0.01"
                        defaultValue={data.data?.settings?.monthly_factor ?? 5}
                      />
                    </Field>
                    <Button disabled={busy}>
                      <Save />
                      Salvar parâmetros
                    </Button>
                  </form>
                )}
                {tab === "Usuários" && (
                  <>
                    <form
                      className="form-panel max-w-lg p-6 space-y-5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const values = new FormData(e.currentTarget);
                        action({
                          action: "user",
                          email: String(values.get("email")),
                          role: values.get("role") === "admin" ? "admin" : "user",
                        });
                      }}
                    >
                      <h2 className="text-lg font-bold">Autorizar uma conta</h2>
                      <p className="text-xs text-muted-foreground">
                        O usuário precisa criar sua conta antes de receber permissão.
                      </p>
                      <Field label="E-mail do usuário">
                        <input required name="email" type="email" />
                      </Field>
                      <Field label="Perfil">
                        <select name="role">
                          <option value="user">Usuário (sem acesso ao painel)</option>
                          <option value="admin">Administrador</option>
                        </select>
                      </Field>
                      <Button disabled={busy}>
                        <Save />
                        Salvar permissão
                      </Button>
                    </form>
                    <div className="mt-5 space-y-2">
                      {data.data?.roles.map((r) => (
                        <p key={r.id} className="text-xs text-muted-foreground">
                          {r.user_id.slice(0, 8)}… ·{" "}
                          {r.role === "super_admin" ? "Super administrador" : r.role === "admin" ? "Administrador" : "Usuário"}
                        </p>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
      <Footer />
      <Dialog
        open={!!editor}
        onOpenChange={(v) => {
          if (!v) setEditor(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogTitle>
            {editor?.kind === "rule" ? "Parâmetro trabalhista" : "Instrumento coletivo"}
          </DialogTitle>
          <DialogDescription>
            Cadastre apenas informações documentadas e verificadas pela Moura.
          </DialogDescription>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editor) return;
              const id = editor.id ? { id: editor.id } : {};
              if (editor.kind === "rule")
                action({
                  action: "rule",
                  value: {
                    ...id,
                    title: form["title"] ?? "",
                    kind: (form["kind"] ?? "weekly_max") as "weekly_max",
                    minutes: Number(form["minutes"]),
                    source_url: form["source_url"] ?? "",
                    reference: form["reference"] ?? "",
                    updated_on: form["updated_on"] ?? "",
                    notes: form["notes"] ?? "",
                  },
                });
              else
                action({
                  action: "agreement",
                  value: {
                    ...id,
                    title: form["title"] ?? "",
                    source_url: form["source_url"] ?? "",
                    reference: form["reference"] ?? "",
                    starts_on: form["starts_on"] ?? "",
                    ends_on: form["ends_on"] ?? "",
                    territory: form["territory"] ?? "",
                    category: form["category"] ?? "",
                    employer_union: form["employer_union"] ?? "",
                    worker_union: form["worker_union"] ?? "",
                    weekly_hours: Number(form["weekly_hours"]),
                    details: {
                      salary_floor: form["salary_floor"] ?? "",
                      adjustments: form["adjustments"] ?? "",
                      benefits: form["benefits"] ?? "",
                      premiums: form["premiums"] ?? "",
                      special_rules: form["special_rules"] ?? "",
                    },
                  },
                });
            }}
          >
            {f("title", "Título")}
            {f("reference", "Referência normativa")}
            {f("source_url", "Link da fonte", "url")}
            {editor?.kind === "rule" ? (
              <>
                <Field label="Tipo de parâmetro">
                  <select
                    value={form["kind"]}
                    onChange={(e) => setForm({ ...form, kind: e.target.value })}
                  >
                    <option value="weekly_max">Limite semanal</option>
                    <option value="daily_max">Limite diário</option>
                    <option value="rest_min">Descanso mínimo entre jornadas</option>
                    <option value="break_min">Intervalo mínimo</option>
                  </select>
                </Field>
                {f("minutes", "Valor em minutos", "number")}
                {f("updated_on", "Data da conferência", "date")}
                {f("notes", "Observações", "text", false)}
              </>
            ) : (
              <>
                {f("starts_on", "Início da vigência", "date")}
                {f("ends_on", "Fim da vigência", "date")}
                {f("territory", "Abrangência territorial")}
                {f("category", "Categoria abrangida")}
                {f("weekly_hours", "Jornada semanal (horas)", "number")}
                {f("employer_union", "Sindicato patronal", "text", false)}
                {f("worker_union", "Sindicato profissional", "text", false)}
                {f("salary_floor", "Piso salarial documentado", "text", false)}
                {f("adjustments", "Reajustes", "text", false)}
                {f("benefits", "Benefícios", "text", false)}
                {f("premiums", "Adicionais", "text", false)}
                {f("special_rules", "Regras especiais", "text", false)}
              </>
            )}
            {message && <p className="full text-xs text-destructive">{message}</p>}
            <div className="full">
              <Button disabled={busy} className="w-full">
                <Save />
                {busy ? "Salvando…" : "Salvar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
