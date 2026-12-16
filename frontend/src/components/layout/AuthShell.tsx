import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthShellProps {
  /** Small label at the top of the form card, e.g. "Account / Sign in". */
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Large headline on the right-hand panel. */
  headline: ReactNode;
  /** Small label above the headline. */
  panelLabel: string;
  /** Small note at the bottom of the right-hand panel. */
  panelNote: string;
  children: ReactNode;
  /** Content under the form inside the card, e.g. the "Create account" link. */
  footer?: ReactNode;
}

export const authLabel = 'block text-xs font-medium text-night-text';

export const authInput =
  'mt-2 h-11 w-full rounded-md border border-night-line bg-night-field px-3 text-sm text-night-text placeholder:text-night-muted/60 focus:border-cyan focus:outline-none focus-visible:outline-none focus:ring-1 focus:ring-cyan';

export const authButton =
  'inline-flex h-11 w-full items-center justify-center rounded-md bg-cyan text-sm font-medium text-night transition-colors hover:bg-cyan-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan';

export const authLink =
  'font-medium text-cyan hover:text-cyan-hover hover:underline focus-visible:outline-cyan';

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="mt-5 rounded-md border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-xs text-red-200"
    >
      {children}
    </div>
  );
}

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  headline,
  panelLabel,
  panelNote,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-night text-night-text">
      {/* Translucent vertical band on the far right, behind everything. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-[5%] hidden w-[16%] border-l border-cyan/25 bg-cyan/[0.03] lg:block"
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="px-6 py-6 sm:px-10">
          <Link to="/login" className="inline-flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-cyan text-xs font-bold text-night">
              IM
            </span>
            InvoMind
          </Link>
        </header>

        <main className="flex flex-1 items-center px-6 pb-10 sm:px-10">
          <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-12">
            {/* Form card */}
            <section className="rounded-lg border border-night-line bg-night-card p-7 sm:p-8">
              <p className="text-[10px] font-medium uppercase tracking-widest text-cyan">
                {eyebrow}
              </p>
              <h1 className="mt-3 font-sans text-3xl font-normal tracking-tight text-night-text">
                {title}
              </h1>
              {subtitle && <p className="mt-2 text-xs text-night-muted">{subtitle}</p>}
              {children}
              {footer && <div className="mt-6 text-center text-xs text-night-muted">{footer}</div>}
            </section>

            {/* Headline panel */}
            <aside
              aria-hidden="true"
              className="relative hidden min-h-[28rem] overflow-hidden rounded-lg border border-cyan/20 lg:block"
            >
              {/* Soft teal shape */}
              <div className="absolute -right-10 top-8 h-[85%] w-[88%] rounded-[3rem] bg-gradient-to-b from-cyan/35 via-[#0f3a4a]/70 to-night/0" />
              {/* Guide lines */}
              <div className="absolute inset-x-0 bottom-[22%] h-px bg-cyan/30" />
              <div className="absolute inset-y-0 right-[28%] w-px bg-cyan/20" />

              <div className="relative flex h-full flex-col justify-center px-10 py-12">
                <p className="text-[10px] font-medium uppercase tracking-widest text-night-muted">
                  {panelLabel}
                </p>
                <p className="mt-6 max-w-sm font-sans text-5xl font-normal leading-[1.05] tracking-tight text-night-text xl:text-6xl">
                  {headline}
                </p>
              </div>
              <p className="absolute bottom-6 left-10 text-[10px] font-medium uppercase tracking-widest text-night-muted">
                {panelNote}
              </p>
            </aside>
          </div>
        </main>

        <footer className="flex gap-6 px-6 py-6 text-xs text-night-muted sm:px-10">
          <span>Privacy policy</span>
          <span>Terms</span>
        </footer>
      </div>
    </div>
  );
}
