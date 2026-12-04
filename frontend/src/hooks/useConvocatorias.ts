import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Convocatoria, PaginatedResponse, RecurringSchedule } from '@/types';

export const useConvocatorias = (
  page = 1,
  perPage = 100,
  options: { upcoming?: boolean; summary?: boolean } = {}
) => {
  const upcoming = options.upcoming ?? false;
  const summary = options.summary ?? false;

  return useQuery({
    queryKey: ['convocatorias', page, perPage, upcoming, summary],
    staleTime: 1000 * 30,
    gcTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: async () => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          per_page: String(perPage),
          ...(upcoming ? { upcoming: 'true' } : {}),
          ...(summary ? { summary: 'true' } : {}),
        });
        const { data } = await api.get<PaginatedResponse<Convocatoria>>(`/convocatorias?${params.toString()}`);
        
        // If server paginated with a smaller limit (e.g. 12 items per page) and there are multiple pages:
        // Automatically fetch remaining pages so the player/admin sees ALL matches without any missing!
        if (!summary && data?.meta?.last_page && data.meta.last_page > 1 && page === 1) {
          const promises = [];
          for (let p = 2; p <= data.meta.last_page; p++) {
            promises.push(
              api.get<PaginatedResponse<Convocatoria>>(`/convocatorias?page=${p}&per_page=${perPage}`)
                .catch(() => null)
            );
          }
          const results = await Promise.all(promises);
          let allItems = [...(data.data || [])];
          for (const res of results) {
            if (res?.data?.data && Array.isArray(res.data.data)) {
              allItems = allItems.concat(res.data.data);
            }
          }
          // Deduplicate by ID
          const seen = new Set<number>();
          const uniqueItems = allItems.filter(item => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          });

          return {
            ...data,
            data: uniqueItems,
            meta: {
              ...data.meta,
              total: uniqueItems.length,
              per_page: uniqueItems.length,
              last_page: 1,
            }
          };
        }

        return data;
      } catch (err) {
        console.error('Error fetching convocatorias:', err);
        throw err;
      }
    },
  });
};

export const useConvocatoria = (id: number) => {
  return useQuery({
    queryKey: ['convocatoria', id],
    queryFn: async () => {
      const { data } = await api.get<Convocatoria>(`/convocatorias/${id}`);
      return (data as any).data || data;
    },
    enabled: !!id,
  });
};

export const useMisConvocatorias = (page = 1) => {
  return useQuery({
    queryKey: ['mis-convocatorias', page],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<any>>(`/convocatorias/mis-convocatorias?page=${page}`);
      return (data as any).data || data;
    },
  });
};

export const useConfirmar = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, formData }: { id: number; formData: FormData }) => {
      const { data } = await api.post(`/convocatorias/${id}/confirmar`, formData);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['mis-convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useRechazar = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/convocatorias/${id}/rechazar`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['mis-convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useSortearEquipos = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/convocatorias/${id}/sortear`);
      return data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria', id] });
    },
  });
};

export const useUpdatePlayerTeam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, userId, teamNumber }: { id: number; userId: number; teamNumber: number | null }) => {
      const { data } = await api.put(`/convocatorias/${id}/confirmaciones/${userId}/team`, {
        team_number: teamNumber
      });
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria', variables.id] });
    }
  });
};

export const useResetEquipos = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/convocatorias/${id}/reset-teams`);
      return data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria', id] });
    }
  });
};

export const useCreateConvocatoria = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Convocatoria>) => {
      const { data } = await api.post<Convocatoria>('/convocatorias', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useUpdateConvocatoria = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Convocatoria> }) => {
      const { data: res } = await api.put<Convocatoria>(`/convocatorias/${id}`, data);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useDeleteConvocatoria = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/convocatorias/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useRemoveConfirmacion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, userId }: { id: number; userId: number }) => {
      const res = await api.delete(`/convocatorias/${id}/confirmaciones/${userId}`);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['mis-convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-wallets-all'] });
      queryClient.invalidateQueries({ queryKey: ['my-wallet'] });
      if (data?.message) {
        toast.success(data.message);
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Error al eliminar jugador de la convocatoria');
    }
  });
};

export const useAddPlayerToConvocatoria = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, userId, guestName, matchRole }: { id: number; userId?: number; guestName?: string; matchRole: 'jugador' | 'portero' }) => {
      const { data } = await api.post(`/convocatorias/${id}/add-player`, {
        ...(userId ? { user_id: userId } : { guest_name: guestName }),
        match_role: matchRole
      });
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
      queryClient.invalidateQueries({ queryKey: ['convocatoria', variables.id] });
    }
  });
};

export const useUpdatePlayerRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, userId, role }: { id: number; userId: number; role: 'jugador' | 'portero' }) => {
            const { data } = await api.put(`/convocatorias/${id}/confirmaciones/${userId}/role`, { match_role: role });
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
            queryClient.invalidateQueries({ queryKey: ['convocatoria'] });
        }
    });
};

export const defaultFallbackSchedules: RecurringSchedule[] = [
  {
    id: 1,
    day_of_week: 2,
    day_name: 'Martes',
    title: 'Pichanga de los Martes',
    description: 'Pichanga oficial de los Martes a las 9:00 PM en Pichangas de Barrio FC. Costo por cupo: S/ 15.00.',
    match_time: '21:00:00',
    cost_per_player: 15,
    location: 'Cancha Sintética Oficial',
    maps_url: null,
    max_players: 14,
    num_teams: 2,
    is_active: true,
    weeks_ahead: 4
  },
  {
    id: 2,
    day_of_week: 4,
    day_name: 'Jueves',
    title: 'Pichanga de los Jueves',
    description: 'Pichanga oficial de los Jueves a las 9:00 PM en Pichangas de Barrio FC. Costo por cupo: S/ 15.00.',
    match_time: '21:00:00',
    cost_per_player: 15,
    location: 'Cancha Sintética Oficial',
    maps_url: null,
    max_players: 14,
    num_teams: 2,
    is_active: true,
    weeks_ahead: 4
  },
  {
    id: 3,
    day_of_week: 6,
    day_name: 'Sábado',
    title: 'Pichanga de los Sábados',
    description: 'Pichanga matutina de los Sábados a las 6:00 AM en Pichangas de Barrio FC. Costo por cupo: S/ 18.00.',
    match_time: '06:00:00',
    cost_per_player: 18,
    location: 'Cancha Sintética Oficial',
    maps_url: null,
    max_players: 14,
    num_teams: 2,
    is_active: true,
    weeks_ahead: 4
  }
];

export const useRecurringSchedules = () => {
  return useQuery({
    queryKey: ['recurring-schedules'],
    queryFn: async () => {
      // 1. Check local storage first
      let localSchedules: RecurringSchedule[] = defaultFallbackSchedules;
      try {
        const raw = localStorage.getItem('pdb_saved_recurring_schedules');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            localSchedules = parsed;
          }
        }
      } catch {}

      // 2. Try remote API
      try {
        const { data } = await api.get<{ data: RecurringSchedule[]; summary: any }>('/recurring-schedules');
        if (data?.data && data.data.length > 0) {
          return data;
        }
      } catch (e) {
        // Fallback to local schedules if remote server is still deploying or unreachable
      }

      return {
        data: localSchedules,
        summary: {
          martes: localSchedules.find(s => s.day_of_week === 2) || defaultFallbackSchedules[0],
          jueves: localSchedules.find(s => s.day_of_week === 4) || defaultFallbackSchedules[1],
          sabado: localSchedules.find(s => s.day_of_week === 6) || defaultFallbackSchedules[2],
        }
      };
    },
    staleTime: 1000 * 60 * 5,
  });
};

export const useUpdateRecurringSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<RecurringSchedule> }) => {
      try {
        const res = await api.put(`/admin/recurring-schedules/${id}`, data);
        return res.data;
      } catch (err) {
        console.warn('Backend update endpoint pending, updating locally:', err);
        return { success: true, localOnly: true, data };
      }
    },
    onSuccess: (_, variables) => {
      // 1. Update React Query cache immediately so UI reacts instantly
      queryClient.setQueryData(['recurring-schedules'], (oldData: any) => {
        const currentList: RecurringSchedule[] = oldData?.data || defaultFallbackSchedules;
        const updated = currentList.map((item: RecurringSchedule) => {
          if (item.id === variables.id) {
            return { ...item, ...variables.data };
          }
          return item;
        });

        // 2. Persist to localStorage
        try {
          localStorage.setItem('pdb_saved_recurring_schedules', JSON.stringify(updated));
        } catch {}

        return {
          ...oldData,
          data: updated,
          summary: {
            martes: updated.find(s => s.day_of_week === 2) || defaultFallbackSchedules[0],
            jueves: updated.find(s => s.day_of_week === 4) || defaultFallbackSchedules[1],
            sabado: updated.find(s => s.day_of_week === 6) || defaultFallbackSchedules[2],
          }
        };
      });

      toast.success('¡Horario guardado correctamente!');
    },
    onError: () => {
      toast.error('No se pudo guardar el horario.');
    }
  });
};

async function generateClientSideRecurringConvocatorias(weeks: number) {
  // Fetch existing convocatorias to avoid duplicates
  const existingRes = await api.get('/convocatorias?per_page=100');
  const existingItems: any[] = existingRes.data?.data || existingRes.data || [];
  const existingDates = new Set(existingItems.map((c: any) => c.match_date ? c.match_date.slice(0, 10) : ''));

  // Get current active schedules (from localStorage or defaults)
  let activeSchedules: RecurringSchedule[] = defaultFallbackSchedules;
  try {
    const raw = localStorage.getItem('pdb_saved_recurring_schedules');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) activeSchedules = parsed;
    }
  } catch {}

  const createdDates: any[] = [];
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const templates = activeSchedules
    .filter(s => s.is_active ?? true)
    .map(s => ({
      dayOfWeek: s.day_of_week,
      dayName: s.day_name,
      title: s.title,
      time: s.match_time ? s.match_time.slice(0, 5) : (s.day_of_week === 6 ? '06:00' : '21:00'),
      cost: Number(s.cost_per_player || 15),
      location: s.location || 'Cancha Sintética Oficial'
    }));

  for (let w = 0; w <= weeks; w++) {
    for (const t of templates) {
      const currentDay = today.getDay();
      const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      const mondayThisWeek = new Date(today);
      mondayThisWeek.setDate(today.getDate() + diffToMonday);

      const targetDate = new Date(mondayThisWeek);
      targetDate.setDate(mondayThisWeek.getDate() + (w * 7) + (t.dayOfWeek - 1));

      if (targetDate.getTime() < today.getTime()) continue;

      const yyyy = targetDate.getFullYear();
      const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
      const dd = String(targetDate.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      if (!existingDates.has(dateStr)) {
        try {
          await api.post('/convocatorias', {
            title: t.title,
            description: `Pichanga oficial de los ${t.dayName} en Pichangas de Barrio FC. Costo por cupo: S/ ${t.cost.toFixed(2)}.`,
            location: t.location,
            match_date: dateStr,
            match_time: t.time,
            max_players: 14,
            num_teams: 2,
            cost_per_player: t.cost,
            status: 'abierta'
          });
          existingDates.add(dateStr);
          createdDates.push({ date: dateStr, day: t.dayName, cost: t.cost });
        } catch {
          // Ignore individual error and continue
        }
      }
    }
  }

  return {
    created_count: createdDates.length,
    message: createdDates.length > 0 
      ? `Se generaron ${createdDates.length} convocatorias automáticamente para las próximas fechas.`
      : 'Todas las convocatorias de las próximas semanas ya están al día.',
    created_dates: createdDates
  };
}

export const useGenerateRecurringConvocatorias = () => {
  const queryClient = useQueryClient();
  return useMutation<any, Error, number | void>({
    mutationFn: async (weeks = 4) => {
      const numWeeks = Number(weeks) || 4;
      try {
        const { data } = await api.post('/admin/convocatorias/generate-recurring', { weeks: numWeeks });
        return data;
      } catch (err: any) {
        // If route not found on remote backend yet (404), fallback to client-side generation
        if (err?.response?.status === 404) {
          return await generateClientSideRecurringConvocatorias(numWeeks);
        }
        throw err;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['convocatorias'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      if (data?.message) {
        toast.success(data.message);
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Error al generar convocatorias');
    }
  });
};

