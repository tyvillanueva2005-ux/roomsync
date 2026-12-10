"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const TABS = [
  { href: "", label: "Dashboard" },
  { href: "/expenses", label: "Expenses" },
  { href: "/payments", label: "Payments" },
  { href: "/chores", label: "Chores" },
  { href: "/roommates", label: "Roommates" },
];

export function Tabs({ code }) {
  const pathname = usePathname();
  return (
    <nav className="tabs" aria-label="Household sections">
      {TABS.map((t) => {
        const href = `/h/${code}${t.href}`;
        const active = pathname === href;
        return (
          <Link key={t.label} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function CopyCode({ code }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const link = `${window.location.origin}/h/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link to share with your roommates:", link);
    }
  }

  return (
    <span className="code-chip" title="Roommates open this household with this code">
      Join code <strong>{code}</strong>
      <button type="button" className="ghost small" onClick={copy}>{copied ? "Copied!" : "Copy link"}</button>
    </span>
  );
}

// Remembers households opened on this device, for the home page's quick links.
export function RememberHousehold({ code, name }) {
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("recentHouseholds") || "[]").filter((h) => h.code !== code);
      list.unshift({ code, name });
      localStorage.setItem("recentHouseholds", JSON.stringify(list.slice(0, 5)));
    } catch {}
  }, [code, name]);
  return null;
}

// A delete/undo button that asks first. `action` is a server action taking FormData.
export function ConfirmButton({ action, fields, label, confirmText, className = "danger small" }) {
  return (
    <form action={action} onSubmit={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={className}>{label}</button>
    </form>
  );
}
