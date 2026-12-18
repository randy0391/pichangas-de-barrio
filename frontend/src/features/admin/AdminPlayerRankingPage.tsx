import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Trophy, Copy, Download, Users, CalendarDays, RefreshCw, Wallet,
  ArrowLeft, ArrowDownLeft, ArrowUpRight, History, Search, FileText,
  ChevronRight, BarChart3
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/axios';
import { FootballSpinner } from '@/components/ui/FootballSpinner';

type ReportView = 'home' | 'ranking' | 'movements';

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
interface WalletPlayer {
  user_id: number;
  balance: number | string;
  user?: { id: number; name: string; nickname?: string | null; role?: string };
}
interface WalletPlayersResponse { data: WalletPlayer[] }
interface WalletTransaction {
  id: number;
  type: string;
  amount: number | string;
  balance_after: number | string;
  description?: string | null;
  status?: string | null;
  approver_name?: string | null;
  created_at?: string | null;
}
interface PlayerTransactionsResponse {
  user: { id: number; name: string; nickname?: string | null; balance: number | string };
  transactions: WalletTransaction[];
}

const money = (value: number | string | null | undefined) =>
  'S/ ' + Number(value ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateLabel = (value?: string | null) => value
  ? new Date(value).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
  : '—';
const csvCell = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';

export const AdminPlayerRankingPage = () => {
  const [view, setView] = useState<ReportView>('home');
  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | ''>('');

  const rankingQuery = useQuery<RankingResponse>({
    queryKey: ['admin-player-signup-ranking'],
    queryFn: async () => (await api.get('/admin/attendance-ranking')).data,
    enabled: view === 'ranking' || view === 'home',
  });

  const walletsQuery = useQuery<WalletPlayersResponse>({
    queryKey: ['admin-report-wallet-players'],
    queryFn: async () => (await api.get('/admin/wallets', { params: { all: true, per_page: 500 } })).data,
    enabled: view === 'movements',
  });

  const players = useMemo(() => (walletsQuery.data?.data ?? [])
    .filter((item) => item.user?.role !== 'admin' && item.user)
    .map((item) => ({
      id: Number(item.user_id || item.user?.id),
      name: item.user?.name || 'Jugador',
      nickname: item.user?.nickname || '',
      balance: Number(item.balance || 0),
    }))
    .filter((item) => item.id), [walletsQuery.data]);

  const filteredPlayers = players.filter((player) =>
    (player.name + ' ' + player.nickname).toLowerCase().includes(playerSearch.toLowerCase().trim())
  );

  const transactionsQuery = useQuery<PlayerTransactionsResponse>({
    queryKey: ['admin-player-wallet-transactions', selectedPlayerId],
    queryFn: async () => (await api.get(`/admin/wallets/${selectedPlayerId}/transactions`)).data,
    enabled: view === 'movements' && selectedPlayerId !== '',
  });

  const ranking = rankingQuery.data?.data ?? [];
  const transactions = transactionsQuery.data?.transactions ?? [];

  const downloadCsv = (filename: string, headers: string[], rows: unknown[][]) => {
    const lines = [headers, ...rows].map((row) => row.map(csvCell).join(';'));
    const blob = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('Reporte descargado en formato CSV compatible con Excel');
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label + ' copiado');
    } catch {
      toast.error('No se pudo copiar. Revisa los permisos del navegador.');
    }
  };

  const transactionLabel = (type: string) => {
    const labels: Record<string, string> = {
      recarga: 'Recarga', consumo: 'Consumo', pago_multa: 'Pago de multa',
      multa: 'Multa', devolucion: 'Devolución', ajuste: 'Ajuste',
      reembolso: 'Reembolso', pago: 'Pago',
    };
    return labels[type] || type.replace(/_/g, ' ').replace(/^./, (s) => s.toUpperCase());
  };

  const movementText = () => [
    'HISTORIAL DE MOVIMIENTOS - PICHANGAS DE BARRIO',
    `Jugador: ${transactionsQuery.data?.user?.name || ''}`,
    `Saldo actual: ${money(transactionsQuery.data?.user?.balance)}`,
    '',
    ...transactions.map((tx) => `${dateLabel(tx.created_at)} | ${transactionLabel(tx.type)} | ${money(tx.amount)} | ${tx.status || 'registrado'} | ${tx.description || ''} | Saldo: ${money(tx.balance_after)}`),
  ].join('\n');

  const downloadMovementImage = () => {
    const player = transactionsQuery.data?.user;
    if (!player || transactions.length === 0) return;

    const canvas = document.createElement('canvas');
    const width = 1200;
    const padding = 64;
    const contentWidth = width - padding * 2;
    const rowHeight = 76;
    const headerHeight = 360;
    const canvasHeight = headerHeight + transactions.length * rowHeight + 100;
    canvas.width = width;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      toast.error('No se pudo generar la captura en este dispositivo.');
      return;
    }

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, width, canvasHeight);

    const roundedRect = (x: number, y: number, w: number, h: number, radius: number) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
    };

    ctx.fillStyle = '#a5e900';
    ctx.font = '800 22px Arial, sans-serif';
    ctx.fillText('PICHANGAS DE BARRIO FC', padding, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px Arial, sans-serif';
    ctx.fillText('HISTORIAL DE MOVIMIENTOS', padding, 132);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '24px Arial, sans-serif';
    ctx.fillText('Reporte individual de billetera', padding, 174);

    roundedRect(padding, 210, contentWidth, 112, 18);
    ctx.fillStyle = '#111b2b';
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('JUGADOR', padding + 28, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial, sans-serif';
    const playerName = player.name.length > 42 ? player.name.slice(0, 39) + '...' : player.name;
    ctx.fillText(playerName, padding + 28, 290);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('SALDO ACTUAL', width - padding - 28, 250);
    ctx.fillStyle = '#a5e900';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(money(player.balance), width - padding - 28, 290);
    ctx.textAlign = 'left';

    const tableY = headerHeight;
    roundedRect(padding, tableY, contentWidth, 62, 12);
    ctx.fillStyle = '#172338';
    ctx.fill();
    const cols = { date: padding + 22, type: padding + 230, amount: padding + 405, description: padding + 590, balance: width - padding - 22 };
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('FECHA', cols.date, tableY + 38);
    ctx.fillText('MOVIMIENTO', cols.type, tableY + 38);
    ctx.fillText('MONTO', cols.amount, tableY + 38);
    ctx.fillText('CONCEPTO', cols.description, tableY + 38);
    ctx.textAlign = 'right';
    ctx.fillText('SALDO', cols.balance, tableY + 38);
    ctx.textAlign = 'left';

    const truncate = (value: string, max: number) => value.length > max ? value.slice(0, max - 1) + '…' : value;
    transactions.forEach((tx, index) => {
      const y = tableY + 62 + index * rowHeight;
      ctx.fillStyle = index % 2 === 0 ? '#0d1523' : '#0a111d';
      ctx.fillRect(padding, y, contentWidth, rowHeight);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '17px Arial, sans-serif';
      ctx.fillText(truncate(dateLabel(tx.created_at), 19), cols.date, y + 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(truncate(transactionLabel(tx.type), 17), cols.type, y + 44);
      ctx.fillStyle = Number(tx.amount) < 0 ? '#fda4af' : '#6ee7b7';
      ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(truncate(money(tx.amount), 15), cols.amount, y + 44);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText(truncate(tx.description || '—', 32), cols.description, y + 44);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(money(tx.balance_after), cols.balance, y + 44);
      ctx.textAlign = 'left';
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(padding, y + rowHeight);
      ctx.lineTo(width - padding, y + rowHeight);
      ctx.stroke();
    });

    const footerY = tableY + 62 + transactions.length * rowHeight + 48;
    ctx.fillStyle = '#64748b';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText(`Total: ${transactions.length} movimientos · Generado: ${new Date().toLocaleString('es-PE')}`, padding, footerY);

    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error('No se pudo generar la imagen.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `historial_movimientos_${selectedPlayerId}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Captura PNG descargada. Ya puedes compartirla por WhatsApp.');
    }, 'image/png');
  };

  const backToMenu = () => setView('home');

  return (
    <main className="pdb-premium-page space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-lime-400 text-xs font-black uppercase tracking-[0.18em]">
            <BarChart3 size={16} /> Administración · Centro de reportes
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-white tracking-tight">Reportes</h1>
          <p className="mt-1 text-sm text-slate-400">Consulta, revisa y descarga información del club desde un solo lugar.</p>
        </div>
        {view !== 'home' && (
          <button type="button" onClick={backToMenu}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 text-xs font-bold text-slate-200 hover:border-lime-400/50 hover:text-lime-300">
            <ArrowLeft size={15} /> Volver a reportes
          </button>
        )}
      </header>

      {view === 'home' && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <button type="button" onClick={() => setView('ranking')}
            className="group flex aspect-square min-w-0 flex-col items-center justify-between rounded-2xl border border-lime-400/25 bg-slate-950/85 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-lime-400/60 hover:bg-slate-900 sm:p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-lime-400/30 bg-lime-400/10 text-lime-300 sm:h-12 sm:w-12"><Trophy size={22} /></div>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-1">
              <h2 className="text-sm font-black leading-tight text-white sm:text-base">Ranking de jugadores</h2>
              <p className="mt-2 text-[10px] leading-snug text-slate-400 sm:text-xs">Quiénes se inscribieron a más pichangas.</p>
            </div>
            <ChevronRight className="shrink-0 rotate-90 text-lime-400 transition-transform group-hover:translate-y-1" />
          </button>
          <button type="button" onClick={() => setView('movements')}
            className="group flex aspect-square min-w-0 flex-col items-center justify-between rounded-2xl border border-emerald-400/25 bg-slate-950/85 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-400/60 hover:bg-slate-900 sm:p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 sm:h-12 sm:w-12"><Wallet size={22} /></div>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-1">
              <h2 className="text-sm font-black leading-tight text-white sm:text-base">Movimientos por jugador</h2>
              <p className="mt-2 text-[10px] leading-snug text-slate-400 sm:text-xs">Recargas, pagos, multas, devoluciones y ajustes.</p>
            </div>
            <ChevronRight className="shrink-0 rotate-90 text-emerald-400 transition-transform group-hover:translate-y-1" />
          </button>
          <div className="flex aspect-square min-w-0 flex-col items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/55 p-3 text-center opacity-75 sm:p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 sm:h-12 sm:w-12"><CalendarDays size={22} /></div>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-1">
              <h2 className="text-sm font-black leading-tight text-slate-200 sm:text-base">Reportes de convocatorias</h2>
              <p className="mt-2 text-[10px] leading-snug text-slate-500 sm:text-xs">Próximamente: resumen de inscripciones y actividad.</p>
            </div>
            <CalendarDays size={16} className="shrink-0 text-slate-600" />
          </div>
        </section>
      )}

      {view === 'ranking' && (
        <section className="rounded-2xl border border-emerald-500/20 bg-slate-950/85 p-4 sm:p-6 shadow-xl space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-xl font-black text-white">Ranking de jugadores</h2><p className="mt-1 text-sm text-slate-400">Cuenta inscripciones confirmadas, aunque no se haya tomado lista.</p></div>
            <button type="button" onClick={() => rankingQuery.refetch()} disabled={rankingQuery.isFetching}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 disabled:opacity-50">
              <RefreshCw size={15} className={rankingQuery.isFetching ? 'animate-spin' : ''} /> Actualizar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3"><div className="flex items-center gap-2 text-xs text-slate-400"><Users size={15} /> Jugadores</div><p className="mt-2 text-2xl font-black text-white">{rankingQuery.data?.total_jugadores ?? 0}</p></div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3"><div className="flex items-center gap-2 text-xs text-slate-400"><Trophy size={15} /> Inscripciones</div><p className="mt-2 text-2xl font-black text-lime-400">{rankingQuery.data?.total_participaciones ?? 0}</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!ranking.length} onClick={() => copyText(['RANKING DE PICHANGAS INSCRITAS','',...ranking.map(p => `${p.position}. ${p.user_name} — ${p.participaciones} pichangas`)].join('\n'),'Ranking')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-lime-400 px-4 text-xs font-black text-slate-950 disabled:opacity-40"><Copy size={15} /> Copiar ranking</button>
            <button type="button" disabled={!ranking.length} onClick={() => downloadCsv('ranking_pichangas.csv',['Puesto','Jugador','Apodo','Pichangas inscritas','Última pichanga'],ranking.map(p => [p.position,p.user_name,p.nickname,p.participaciones,p.ultima_pichanga]))}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 text-xs font-black text-emerald-300 disabled:opacity-40"><Download size={15} /> Descargar CSV</button>
          </div>
          {rankingQuery.isLoading ? <div className="flex justify-center py-10"><FootballSpinner /></div> : rankingQuery.isError ? <p className="py-8 text-center text-sm text-rose-300">No se pudo cargar el ranking.</p> : (
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-900 text-[10px] uppercase text-slate-400"><tr><th className="px-3 py-3 text-left">Puesto</th><th className="px-3 py-3 text-left">Jugador</th><th className="px-3 py-3 text-center">Pichangas inscritas</th><th className="px-3 py-3 text-left">Última pichanga</th></tr></thead>
                <tbody className="divide-y divide-slate-800">{ranking.map(p => <tr key={p.user_id}><td className="px-3 py-3 font-black text-lime-400">#{p.position}</td><td className="px-3 py-3 font-bold text-white">{p.user_name}{p.nickname && <span className="block text-[11px] text-slate-500">@{p.nickname}</span>}</td><td className="px-3 py-3 text-center font-black text-emerald-300">{p.participaciones}</td><td className="px-3 py-3 text-xs text-slate-400">{p.ultima_pichanga ? new Date(p.ultima_pichanga).toLocaleDateString('es-PE') : '—'}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <p className="text-[11px] text-slate-500">Se cuenta una sola inscripción confirmada por jugador y convocatoria. No depende de la asistencia.</p>
        </section>
      )}

      {view === 'movements' && (
        <section className="space-y-4 rounded-2xl border border-emerald-500/20 bg-slate-950/85 p-4 sm:p-6 shadow-xl">
          <div><h2 className="text-xl font-black text-white">Movimientos por jugador</h2><p className="mt-1 text-sm text-slate-400">Selecciona un jugador para consultar todos los movimientos registrados en su billetera.</p></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <label className="space-y-1.5"><span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Buscar jugador</span><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={playerSearch} onChange={e => setPlayerSearch(e.target.value)} placeholder="Nombre o apodo..." className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900 pl-9 pr-3 text-sm text-white outline-none focus:border-lime-400" /></div></label>
            <label className="space-y-1.5"><span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Seleccionar jugador</span><select value={selectedPlayerId} onChange={e => setSelectedPlayerId(e.target.value ? Number(e.target.value) : '')} className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none focus:border-lime-400"><option value="">Selecciona un jugador...</option>{filteredPlayers.map(p => <option key={p.id} value={p.id}>{p.name}{p.nickname ? ` (@${p.nickname})` : ''}</option>)}</select></label>
          </div>
          {walletsQuery.isLoading ? <div className="flex justify-center py-8"><FootballSpinner /></div> : walletsQuery.isError ? <p className="py-6 text-center text-sm text-rose-300">No se pudo cargar la lista de jugadores.</p> : null}
          {selectedPlayerId !== '' && (
            transactionsQuery.isLoading ? <div className="flex justify-center py-10"><FootballSpinner /></div> : transactionsQuery.isError ? <p className="py-6 text-center text-sm text-rose-300">No se pudo cargar el historial de este jugador.</p> : (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><div className="flex items-center gap-2 text-xs text-slate-400"><History size={15} /> Historial de billetera</div><h3 className="mt-1 font-black text-white">{transactionsQuery.data?.user?.name || 'Jugador'}</h3><p className="text-xs text-slate-500">{transactions.length} movimientos registrados</p></div>
                  <div><p className="text-[10px] font-bold uppercase text-slate-400">Saldo actual</p><p className="text-2xl font-black text-lime-300 tabular-nums">{money(transactionsQuery.data?.user?.balance)}</p></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!transactions.length} onClick={downloadMovementImage} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-lime-400 px-4 text-xs font-black text-slate-950 transition hover:bg-lime-300 disabled:opacity-40"><FileText size={16} /> Generar captura PNG</button>
                  <button type="button" disabled={!transactions.length} onClick={() => downloadCsv(`movimientos_jugador_${selectedPlayerId}.csv`,['Fecha','Tipo','Monto','Estado','Concepto','Saldo después','Aprobado por'],transactions.map(tx => [dateLabel(tx.created_at),transactionLabel(tx.type),tx.amount,tx.status,tx.description,tx.balance_after,tx.approver_name]))} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 text-xs font-black text-emerald-300 disabled:opacity-40"><Download size={15} /> Descargar CSV</button>
                </div>
                {transactions.length ? <div className="overflow-x-auto rounded-xl border border-slate-800"><table className="w-full min-w-[680px] text-sm"><thead className="bg-slate-900 text-[10px] uppercase tracking-wide text-slate-400"><tr><th className="px-3 py-3 text-left">Fecha</th><th className="px-3 py-3 text-left">Movimiento</th><th className="px-3 py-3 text-right">Monto</th><th className="px-3 py-3 text-left">Estado</th><th className="px-3 py-3 text-left">Concepto</th><th className="px-3 py-3 text-right">Saldo después</th></tr></thead><tbody className="divide-y divide-slate-800">{transactions.map(tx => <tr key={tx.id} className="hover:bg-white/[0.025]"><td className="whitespace-nowrap px-3 py-3 text-xs text-slate-400">{dateLabel(tx.created_at)}</td><td className="px-3 py-3"><span className="inline-flex items-center gap-1.5 font-bold text-white">{Number(tx.amount) >= 0 ? <ArrowDownLeft size={14} className="text-emerald-400" /> : <ArrowUpRight size={14} className="text-rose-400" />}{transactionLabel(tx.type)}</span></td><td className={`px-3 py-3 text-right font-black tabular-nums ${Number(tx.amount) < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{money(tx.amount)}</td><td className="px-3 py-3 text-xs text-slate-300">{tx.status || 'registrado'}</td><td className="max-w-[220px] px-3 py-3 text-xs text-slate-400">{tx.description || '—'}</td><td className="px-3 py-3 text-right font-bold text-white tabular-nums">{money(tx.balance_after)}</td></tr>)}</tbody></table></div> : <div className="rounded-xl border border-dashed border-slate-700 py-10 text-center"><FileText className="mx-auto mb-2 text-slate-500" /><p className="text-sm text-slate-400">Este jugador todavía no tiene movimientos registrados.</p></div>}
              </div>
            )
          )}
        </section>
      )}
    </main>
  );
};
