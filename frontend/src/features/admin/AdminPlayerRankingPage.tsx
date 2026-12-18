import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy, Copy, Download, Users, CalendarDays, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/axios';
import { FootballSpinner } from '@/components/ui/FootballSpinner';

interface RankingPlayer {
  position: number;
  user_id: number;
  user_name: string;
  nickname?: string | null;
  participaciones: number;
  ultima_pichanga?: string | null;
}

interface RankingResponse {
  data: RankingPlayer[];
  total_jugadores: number;
  total_participaciones: number;
}

export const AdminPlayerRankingPage = () => {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<RankingResponse>({
    queryKey: ['admin-player-signup-ranking'],
    queryFn: async () => {
      const response = await api.get('/admin/attendance-ranking');
      return response.data;
    },
  });

  const players = data?.data ?? [];

  const buildReportText = () => [
    '🏆 RANKING DE PICHANGAS INSCRITAS',
    'PICHANGAS DE BARRIO',
    '',
    ...players.map((player) =>
      `${player.position}. ${player.user_name}${player.nickname ? ` (@${player.nickname})` : ''} — ${player.participaciones} pichangas`
    ),
    '',
    `Jugadores: ${data?.total_jugadores ?? 0}`,
    `Total de inscripciones: ${data?.total_participaciones ?? 0}`,
    'Criterio: inscripciones confirmadas, aunque no se haya tomado lista.',
  ].join('\n');

  const copyRanking = async () => {
    if (!players.length) {
      toast.info('Todavía no hay jugadores en el ranking');
      return;
    }
    try {
      await navigator.clipboard.writeText(buildReportText());
      toast.success('Ranking copiado. Ya puedes compartirlo.');
    } catch {
      toast.error('No se pudo copiar. Revisa los permisos del navegador.');
    }
  };

  const downloadRanking = () => {
    if (!players.length) {
      toast.info('No hay datos para descargar');
      return;
    }
    const quote = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['Puesto', 'Jugador', 'Apodo', 'Pichangas inscritas', 'Última pichanga'].map(quote).join(';'),
      ...players.map((player) => [
        player.position,
        player.user_name,
        player.nickname ?? '',
        player.participaciones,
        player.ultima_pichanga ?? '',
      ].map(quote).join(';')),
    ];
    const blob = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ranking_pichangas_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('Ranking descargado en formato Excel (CSV)');
  };

  return (
    <main className="pdb-premium-page space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-lime-400 text-xs font-black uppercase tracking-[0.18em]">
            <Trophy size={16} /> Reportes de administración
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-white tracking-tight">Ranking de jugadores</h1>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Jugadores ordenados por cantidad de pichangas en las que se inscribieron.
            No depende de que se haya tomado lista.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 hover:border-lime-400/50 hover:text-lime-300 disabled:opacity-50"
        >
          <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} /> Actualizar
        </button>
      </header>

      <section className="rounded-2xl border border-emerald-500/20 bg-slate-950/85 p-4 sm:p-6 shadow-xl space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400"><Users size={15} /> Jugadores</div>
            <p className="mt-2 text-2xl font-black text-white tabular-nums">{data?.total_jugadores ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400"><Trophy size={15} /> Inscripciones</div>
            <p className="mt-2 text-2xl font-black text-lime-400 tabular-nums">{data?.total_participaciones ?? 0}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={copyRanking} disabled={!players.length || isLoading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-lime-400 px-4 text-xs font-black uppercase tracking-wide text-slate-950 hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-40">
            <Copy size={16} /> Copiar ranking
          </button>
          <button type="button" onClick={downloadRanking} disabled={!players.length || isLoading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 text-xs font-black uppercase tracking-wide text-emerald-300 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40">
            <Download size={16} /> Descargar Excel / CSV
          </button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><FootballSpinner /></div>
        ) : isError ? (
          <div className="py-10 text-center text-sm text-rose-300">No se pudo cargar el ranking. Intenta actualizar.</div>
        ) : players.length ? (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[540px] text-sm">
              <thead className="bg-slate-900 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-3 text-left">Puesto</th>
                  <th className="px-3 py-3 text-left">Jugador</th>
                  <th className="px-3 py-3 text-center">Pichangas inscritas</th>
                  <th className="px-3 py-3 text-left">Última pichanga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/60">
                {players.map((player) => (
                  <tr key={player.user_id} className="hover:bg-white/[0.035]">
                    <td className="px-3 py-3 font-black text-lime-400">#{player.position}</td>
                    <td className="px-3 py-3">
                      <span className="font-bold text-white">{player.user_name}</span>
                      {player.nickname && <span className="mt-0.5 block text-[11px] text-slate-500">@{player.nickname}</span>}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="inline-flex min-w-10 justify-center rounded-lg bg-emerald-500/15 px-3 py-1.5 font-black text-emerald-300">{player.participaciones}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} />{player.ultima_pichanga ? new Date(player.ultima_pichanga).toLocaleDateString('es-PE') : '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-slate-400">Todavía no hay inscripciones confirmadas para mostrar.</p>
        )}
        <p className="text-[11px] leading-relaxed text-slate-500">
          El conteo considera una sola inscripción confirmada por jugador y convocatoria. Las convocatorias sin lista también se incluyen; los invitados sin cuenta de jugador no forman parte del ranking individual.
        </p>
      </section>
    </main>
  );
};
