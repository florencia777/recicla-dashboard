'use client';

import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { formatKg } from '@/lib/format';

interface ImportResult {
  success: boolean;
  recordCount: number;
}
interface ImportLogItem {
  id: string;
  filename: string;
  recordCount: number;
  status: 'SUCCESS' | 'ERROR';
  timestamp: string;
  user: string;
}

export default function ImportarPage() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const history = useQuery({
    queryKey: ['import-history'],
    queryFn: () => apiFetch<ImportLogItem[]>('/import/history'),
  });

  const upload = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiFetch<ImportResult>('/import/excel', { method: 'POST', body: formData });
    },
    onSettled: () => {
      // refresca historial y todos los datos del dashboard
      queryClient.invalidateQueries();
    },
  });

  function handleFile(file?: File) {
    setLocalError('');
    upload.reset();
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setLocalError('El archivo debe ser un Excel (.xlsx).');
      return;
    }
    upload.mutate(file);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Importar datos</h1>

      {/* Zona de carga */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-12 text-center transition ${
          dragging ? 'border-emerald-600 bg-emerald-50' : 'border-slate-300 bg-white hover:bg-slate-50'
        }`}
      >
        <p className="text-lg font-medium text-slate-700">
          {upload.isPending ? 'Importando...' : 'Arrastrá el archivo Excel acá'}
        </p>
        <p className="mt-1 text-sm text-slate-500">o hacé clic para seleccionarlo (.xlsx)</p>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      {/* Feedback */}
      {localError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{localError}</p>}
      {upload.isError && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Error al importar: {(upload.error as Error).message}
        </p>
      )}
      {upload.isSuccess && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Importación exitosa: {formatKg(upload.data.recordCount)} registros procesados.
        </p>
      )}

      {/* Historial */}
      <div className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-semibold">Últimas importaciones</h2>
        {history.isLoading ? (
          <p className="text-slate-500">Cargando...</p>
        ) : (history.data ?? []).length === 0 ? (
          <p className="text-slate-500">Todavía no hay importaciones.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Fecha</th>
                  <th className="py-2 pr-4">Archivo</th>
                  <th className="py-2 pr-4">Usuario</th>
                  <th className="py-2 pr-4 text-right">Registros</th>
                  <th className="py-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {history.data!.map((log) => (
                  <tr key={log.id} className="border-b border-slate-100">
                    <td className="py-2 pr-4">{new Date(log.timestamp).toLocaleString('es-AR')}</td>
                    <td className="py-2 pr-4">{log.filename}</td>
                    <td className="py-2 pr-4">{log.user}</td>
                    <td className="py-2 pr-4 text-right">{formatKg(log.recordCount)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {log.status === 'SUCCESS' ? 'Exitosa' : 'Error'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
