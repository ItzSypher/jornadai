import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 40 42" className="brand-mark" aria-hidden="true">
        <path
          d="M3 36V8L20 24 37 8v28M3 36l9-21 8 9 8-9 9 21"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M3 4l17 16L37 4" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <div className="brand">
        MOURA<small>ASSESSORIA EMPRESARIAL</small>
      </div>
    </div>
  );
}
export function Header() {
  return (
    <header className="topbar">
      <div className="page-wrap flex h-[94px] items-center justify-between gap-4">
        <Link to="/" aria-label="Moura — início">
          <Brand />
        </Link>
        <div className="flex items-center gap-7">
          <span className="desktop-label text-xs text-gold">PLANEJADOR DE JORNADA</span>
          <Button asChild variant="ghost" className="text-ink-foreground">
            <Link to="/admin">
              <LockKeyhole />
              <span className="desktop-label">Área Moura</span>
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
      </div>
    </footer>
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
