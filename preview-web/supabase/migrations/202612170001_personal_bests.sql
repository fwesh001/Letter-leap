begin;

create table public.letter_leap_bests (
  user_id uuid not null references auth.users(id) on delete cascade,
  metric text not null check (metric in ('classic.easy', 'classic.medium', 'classic.hard', 'survival.floor')),
  value integer not null check (value between 1 and 1000000),
  primary key (user_id, metric)
);

alter table public.letter_leap_bests enable row level security;
revoke all on public.letter_leap_bests from public, anon, authenticated;
grant select on public.letter_leap_bests to authenticated;
create policy "Players read only their own bests"
  on public.letter_leap_bests for select to authenticated
  using ((select auth.uid()) = user_id);

-- The browser reports personal scores, not ranked or verified results.
-- The expected user guard prevents an in-flight sync after account switching
-- from writing one player's local scores to a different authenticated user.
create function public.letter_leap_record_best(expected_user uuid, best_metric text, best_value integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  stored_value integer;
begin
  if caller is null or expected_user is distinct from caller then
    raise exception 'Sign in to the matching account.' using errcode = '42501';
  end if;
  insert into public.letter_leap_bests as current_best (user_id, metric, value)
  values (caller, best_metric, best_value)
  on conflict (user_id, metric) do update
    set value = greatest(current_best.value, excluded.value)
  returning value into stored_value;
  return stored_value;
end;
$$;

revoke all on function public.letter_leap_record_best(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.letter_leap_record_best(uuid, text, integer) to authenticated;
commit;
