insert into public.user_units (user_id, unit_id)
select p.id, '22222222-2222-4222-8222-222222222222'::uuid from public.profiles p
where p.full_name = 'Jeisiane Tavares'
and not exists (select 1 from public.user_units u where u.user_id=p.id and u.unit_id='22222222-2222-4222-8222-222222222222');