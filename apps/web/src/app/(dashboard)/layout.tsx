'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearToken, getToken } from '@/lib/api';

const links = [
  { href: '/', label: 'Vista General' },
  { href: '/analisis', label: 'Análisis' },
  { href: '/detalle', label: 'Detalle operativo' },
  { href: '/importar', label: 'Importar' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
    } else {
      setReady(true);
    }
  }, [router]);

  function logout() {
    clearToken();
    router.replace('/login');
  }

  if (!ready) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="flex items-center justify-between bg-white px-6 py-3 shadow-sm">
        <div className="flex items-center gap-6">
          <span className="font-bold text-emerald-700">Dashboard de Reciclaje</span>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={
                pathname === l.href
                  ? 'font-medium text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900'
              }
            >
              {l.label}
            </Link>
          ))}
        </div>
        <button onClick={logout} className="text-sm text-slate-600 hover:text-slate-900">
          Salir
        </button>
      </nav>
      <main className="mx-auto max-w-7xl p-6">{children}</main>
    </div>
  );
}