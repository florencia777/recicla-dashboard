'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { formatKg } from '@/lib/format';

interface RecordRow {
  date: string;
  code: string;
  name: string;
  category: string;
  subcategory: string;
  income: number;
  consumption: number;
  stock: number;
}
interface RecordsResponse {
  data: RecordRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
interface Material {
  id: string;
  code: string;
  name: string;
  category: string;
  subcategory: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  MP: 'Materia prima',
  SEMI: 'Semielaborado',
  PT: 'Producto terminado',
};

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const inputClass = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2';

export default function DetallePage() {
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [materialId, setMaterialId] = useState('');

  const materials = useQuery({
    queryKey: ['materials'],
    queryFn: () => apiFetch<Material[]>('/dashboard/materials'),
  });

  const params = new URLSearchParams({ page: String(page) });
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (category) params.set('category', category);
  if (subcategory) params.set('subcategory', subcategory);
  if (materialId) params.set('materialId', materialId);

  const records = useQuery({
    queryKey: ['records', page, from, to, category, subcategory, materialId],
    queryFn: () => apiFetch<RecordsResponse>(`/dashboard/records?${params.toString()}`),
    placeholderData: (previous) => previous,
  });

  // El desplegable de materiales respeta categoría y subcategoría elegidas
  const materialOptions = (materials.data ?? []).filter(
    (m) => (!category || m.category === category) && (!subcategory || m.subcategory === subcategory),
  );

  function changeFilter(setter: (v: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  function clearFilters() {
    setFrom('');
    setTo('');
    setCategory('');
    setSubcategory('');
    setMaterialId('');
    setPage(1);
  }

  const result = records.data;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Detalle operativo</h1>

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-4 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-sm text-slate-600">
          Desde
          <input
            type="date"
            value={from}
            onChange={(e) => changeFilter(setFrom)(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="text-sm text-slate-600">
          Hasta
          <input
            type="date"
            value={to}
            onChange={(e) => changeFilter(setTo)(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="text-sm text-slate-600">
          Categoría
          <select
            value={category}
            onChange={(e) => {
              changeFilter(setCategory)(e.target.value);
              setMaterialId('');
            }}
            className={inputClass}
          >
            <option value="">Todas</option>
            <option value="MP">Materia prima</option>
            <option value="SEMI">Semielaborado</option>
            <option value="PT">Producto terminado</option>
          </select>
        </label>
        <label className="text-sm text-slate-600">
          Subcategoría
          <select
            value={subcategory}
            onChange={(e) => {
              changeFilter(setSubcategory)(e.target.value);
              setMaterialId('');
            }}
            className={inputClass}
          >
            <option value="">Todas</option>
            <option value="PEAD">PEAD</option>
            <option value="PEBD">PEBD</option>
            <option value="PP">PP</option>
          </select>
        </label>
        <label className="text-sm text-slate-600">
          Material
          <select
            value={materialId}
            onChange={(e) => changeFilter(setMaterialId)(e.target.value)}
            className={inputClass}
          >
            <option value="">Todos</option>
            {materialOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.category})
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            onClick={clearFilters}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      {records.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {(records.error as Error).message}
        </p>
      )}

      {/* Tabla */}
      <div className="rounded-xl bg-white p-5 shadow-sm">
        {records.isLoading ? (
          <p className="text-slate-500">Cargando...</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Fecha</th>
                    <th className="py-2 pr-4">Material</th>
                    <th className="py-2 pr-4">Categoría</th>
                    <th className="py-2 pr-4">Subcategoría</th>
                    <th className="py-2 pr-4 text-right">Ingreso (kg)</th>
                    <th className="py-2 pr-4 text-right">Consumo (kg)</th>
                    <th className="py-2 text-right">Stock (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  {(result?.data ?? []).map((row, i) => (
                    <tr key={`${row.date}-${row.code}-${row.category}-${i}`} className="border-b border-slate-100">
                      <td className="py-2 pr-4">{formatDate(row.date)}</td>
                      <td className="py-2 pr-4">{row.name}</td>
                      <td className="py-2 pr-4">{CATEGORY_LABELS[row.category] ?? row.category}</td>
                      <td className="py-2 pr-4">{row.subcategory}</td>
                      <td className="py-2 pr-4 text-right">{formatKg(row.income)}</td>
                      <td className="py-2 pr-4 text-right">{formatKg(row.consumption)}</td>
                      <td className="py-2 text-right font-medium">{formatKg(row.stock)}</td>
                    </tr>
                  ))}
                  {result?.data.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        No hay registros para los filtros seleccionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
              <span>
                {formatKg(result?.total ?? 0)} registros · Página {result?.page ?? 1} de{' '}
                {result?.totalPages ?? 1}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= (result?.totalPages ?? 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}