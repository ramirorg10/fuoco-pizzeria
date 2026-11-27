-- =============================================================================
-- Eliminar una mesa (además de deshabilitarla).
-- Solo admin y solo por función: no hay grant de DELETE directo sobre la tabla.
-- Las FK de table_sessions, orders y waiter_calls son "on delete cascade", así que
-- al borrar la mesa se borra también su historial (ya cobrado) y su QR deja de existir.
-- =============================================================================

create or replace function public.delete_table(p_table_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  -- Bloquea la fila para que nadie abra una cuenta mientras se comprueba.
  perform 1 from public.dining_tables t where t.id = p_table_id for update;
  if not found then
    raise exception 'Mesa no encontrada' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.table_sessions s where s.table_id = p_table_id and s.status <> 'closed'
  ) then
    raise exception 'La mesa tiene la cuenta abierta' using errcode = '22023';
  end if;

  delete from public.dining_tables t where t.id = p_table_id;
end;
$$;

revoke execute on function public.delete_table(uuid) from public, anon;
grant execute on function public.delete_table(uuid) to authenticated;
