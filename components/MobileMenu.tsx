"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type MenuLink = { href: string; label: string };

/**
 * Menu pro telefon a tablet: jedno tlačítko v hlavičce místo dvou dalších
 * řádků navigace. Hlavička tak má jedinou řadu (logo, lupa, menu) a obsah
 * začíná o sto pixelů výš. Všechny položky mají dotykovou plochu aspoň 44 px.
 *
 * Zavírá klik na odkaz, klik mimo a Escape (ten vrací fokus na tlačítko).
 */
export function MobileMenu({
  labels,
  sections,
  professionsLabel,
  professions,
  allProfessions,
  extras,
  subscribe,
  children,
}: {
  labels: { menu: string; open: string; close: string; sections: string };
  sections: MenuLink[];
  professionsLabel: string;
  professions: MenuLink[];
  allProfessions: MenuLink;
  /** Doplňkové odkazy pod čarou (uložené články apod.). */
  extras: MenuLink[];
  subscribe: MenuLink;
  /** Přepínač jazyka — serverem vykreslený uzel. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent | TouchEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const linkClass =
    "flex min-h-[44px] items-center text-[15px] font-semibold text-ink no-underline hover:text-accent";

  return (
    <div ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 items-center gap-2 border-[1.5px] border-hairline-strong px-3 text-[13px] font-bold"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          {open ? (
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
          ) : (
            <path d="M1.5 4h13M1.5 8h13M1.5 12h13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
          )}
        </svg>
        {labels.menu}
      </button>

      <div
        id="mobile-menu"
        hidden={!open}
        // Klik na jakýkoli odkaz v panelu menu zavře — stránka se mění bez reloadu.
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className="absolute top-full right-0 left-0 z-20 max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-b-2 border-hairline border-b-hairline-strong bg-paper"
      >
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-4">
          <nav aria-label={labels.sections}>
            <p className="eyebrow mb-1 text-faint">{labels.sections}</p>
            <ul className="grid grid-cols-2 gap-x-6">
              {sections.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={professionsLabel} className="mt-3 border-t border-hairline pt-4">
            <p className="eyebrow mb-1 text-faint">{professionsLabel}</p>
            <ul className="grid grid-cols-2 gap-x-6">
              {professions.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={allProfessions.href} className={`${linkClass} text-muted`}>
                  {allProfessions.label} →
                </Link>
              </li>
            </ul>
          </nav>

          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline pt-4">
            {extras.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass}>
                {item.label}
              </Link>
            ))}
            {children}
            <Link
              href={subscribe.href}
              className="ml-auto inline-flex min-h-[44px] items-center bg-ink px-5 text-[13.5px] font-bold text-paper no-underline"
            >
              {subscribe.label}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
