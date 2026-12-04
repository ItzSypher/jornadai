import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, LockKeyhole, ShieldCheck, CalendarClock, MessageCircle, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
export function BrandName() {
  return (
    <span className="inline-flex items-center gap-[0.16em] whitespace-nowrap">
      <span>JORNAD<span className="text-gold underline decoration-[0.06em] underline-offset-[0.12em]">AI</span></span>
      <Bot className="h-[0.65em] w-[0.65em] shrink-0 text-gold" aria-hidden="true" strokeWidth={1.8} />
    </span>
  );
}
export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <CalendarClock className="brand-mark" aria-hidden="true" />
      <div className="brand">
        <BrandName /><small>o seu gerenciador de jornada</small>
      </div>
    </div>
  );
}
export function Header() {
  return (
    <header className="topbar">
      <div className="page-wrap flex h-[94px] items-center justify-between gap-4">
        <Link to="/" aria-label="JORNADAI — início">
          <Brand />
        </Link>
        <div className="flex items-center gap-7">
          <Button asChild variant="ghost" className="desktop-label text-ink-foreground">
            <Link to="/planejador">Usar a ferramenta</Link>
          </Button>
          <Button asChild variant="ghost" className="text-ink-foreground">
            <Link to="/admin">
              <LockKeyhole />
              <span className="desktop-label">Administração</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <div className="page-wrap flex flex-wrap items-center justify-between gap-4">
        <div>
          <strong className="text-foreground">MOURA ASSESSORIA EMPRESARIAL</strong>
          <p className="mt-2"><BrandName /> · Titularidade e criação: Moura Assessoria Empresarial</p>
          <p className="mt-2">
            Contabilidade · Assessoria Empresarial · Gestão · Consultoria Trabalhista
          </p>
        </div>
        <a
          href="https://moura.app.br"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1"
        >
          moura.app.br
          <ArrowUpRight size={12} />
        </a>
        <span className="flex items-center gap-1">
          <ShieldCheck size={13} /> Seus dados protegidos
        </span>
        <TechnologyContact />
      </div>
    </footer>
  );
}
export function TechnologyContact() {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={`https://wa.me/552120706931?text=${encodeURIComponent("Olá! Gostaria de falar com a Moura Tecnologia sobre o JORNADAI.")}`} target="_blank" rel="noreferrer">
        <MessageCircle /> Moura Tecnologia <ArrowUpRight />
      </a>
    </Button>
  );
}
export function Field({
  label,
  children,
  full = false,
  hint,
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
  hint?: string;
}) {
  return (
    <label className={`field ${full ? "full" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && (
        <span className="text-[10px] font-normal leading-relaxed text-muted-foreground">
          {hint}
        </span>
      )}
    </label>
  );
}
export function Choice({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="choice">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
