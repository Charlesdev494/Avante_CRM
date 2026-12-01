-- Equipe = quem tem algum papel. Paciente com conta não tem papel.
create or replace function public.is_staff(_user_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id)
$$;

create or replace function public.can_access_patient(_patient_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  SELECT public.is_staff(auth.uid()) AND NOT public.is_crm_only(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.patients p
    WHERE p.id = _patient_id AND public.can_access_unit(p.unit_id));
$$;

alter policy "Equipe autenticada escreve a cultura dos agentes" on public.agent_culture using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
alter policy "Equipe autenticada le a cultura dos agentes" on public.agent_culture using (public.is_staff(auth.uid()));
alter policy fs_read on public.financial_settings using (public.is_staff(auth.uid()));
alter policy "read standard costs" on public.standard_costs using (public.is_staff(auth.uid()));
alter policy cr_select on public.clinical_references using (public.is_staff(auth.uid()));
alter policy follow_ups_outcome_update on public.follow_ups using (public.can_access_patient(patient_id)) with check (public.can_access_patient(patient_id));
alter policy profiles_select_authenticated on public.profiles using (public.is_staff(auth.uid()) or id = auth.uid());
alter policy user_roles_select on public.user_roles using (public.is_staff(auth.uid()) or user_id = auth.uid());
alter policy user_units_select on public.user_units using (public.is_staff(auth.uid()) or user_id = auth.uid());
alter policy diagnosis_maps_select on public.diagnosis_maps using (public.is_staff(auth.uid()));
alter policy ttc_select on public.task_type_configs using (public.is_staff(auth.uid()));
alter policy followup_settings_read on public.followup_settings using (public.is_staff(auth.uid()));

-- Convite do paciente
alter table public.patients add column if not exists portal_invite_code text unique;

create table public.patient_accounts (
  user_id uuid primary key,
  patient_id uuid not null unique references public.patients(id) on delete cascade,
  created_at timestamptz not null default now()
);
grant select on public.patient_accounts to authenticated;
grant all on public.patient_accounts to service_role;
alter table public.patient_accounts enable row level security;
create policy "Paciente vê a própria conta" on public.patient_accounts for select to authenticated using (user_id = auth.uid() or public.can_access_patient(patient_id));

-- Orientações por doença (texto da clínica)
create table public.condition_guides (
  id uuid primary key default gen_random_uuid(),
  condition text not null,
  keywords text[] not null default '{}',
  title text not null,
  body_md text not null,
  active boolean not null default true,
  sort integer not null default 0,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.condition_guides to authenticated;
grant all on public.condition_guides to service_role;
alter table public.condition_guides enable row level security;
create policy "Leitura das orientações ativas" on public.condition_guides for select to authenticated using (active or public.is_staff(auth.uid()));
create policy "Médico e admin editam orientações" on public.condition_guides for all to authenticated using (public.has_role(auth.uid(),'medico') or public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'medico') or public.has_role(auth.uid(),'admin'));
create trigger condition_guides_updated before update on public.condition_guides for each row execute function public.set_updated_at();

insert into public.condition_guides (condition, keywords, title, body_md, sort) values
('Dor lombar', array['lombar','coluna lombar','lombalgia','ciatica'], 'Entendendo a sua dor lombar', '[TEXTO DA CLÍNICA — escrito e aprovado pelo Dr. Charles]', 1),
('Dor cervical', array['cervical','pescoco','cervicalgia'], 'Entendendo a sua dor no pescoço', '[TEXTO DA CLÍNICA — escrito e aprovado pelo Dr. Charles]', 1),
('Fibromialgia', array['fibromialgia'], 'Entendendo a fibromialgia', '[TEXTO DA CLÍNICA — escrito e aprovado pelo Dr. Charles]', 1),
('Cefaleia', array['cefaleia','dor de cabeca','enxaqueca','migranea','trigemeo'], 'Entendendo a sua dor de cabeça', '[TEXTO DA CLÍNICA — escrito e aprovado pelo Dr. Charles]', 1),
('Sono', array['sono','insonia','apneia'], 'Cuidando do seu sono', '[TEXTO DA CLÍNICA — escrito e aprovado pelo Dr. Charles]', 1);