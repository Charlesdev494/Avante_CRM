create table public.integrated_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  payload jsonb not null,
  data_signature text not null,
  patient_md text,
  edited_md text,
  status text not null default 'aguardando_revisao' check (status in ('aguardando_revisao','liberado','enviado')),
  approved_by uuid,
  approved_label text,
  approved_at timestamptz,
  sent_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (patient_id, data_signature)
);
grant select, insert, update on public.integrated_reports to authenticated;
grant all on public.integrated_reports to service_role;
alter table public.integrated_reports enable row level security;
create policy "Equipe clínica lê" on public.integrated_reports for select to authenticated using (public.can_access_patient(patient_id) and public.is_clinical_reader(auth.uid()));
create policy "Equipe clínica cria" on public.integrated_reports for insert to authenticated with check (public.can_access_patient(patient_id) and public.is_clinical_reader(auth.uid()) and status = 'aguardando_revisao');
create policy "Equipe clínica atualiza" on public.integrated_reports for update to authenticated using (public.can_access_patient(patient_id) and public.is_clinical_reader(auth.uid()));

create or replace function public.integrated_report_guard() returns trigger language plpgsql set search_path = public as $$
declare ok boolean;
begin
  ok := public.has_role(auth.uid(),'medico') or public.has_role(auth.uid(),'enfermeira') or public.has_role(auth.uid(),'admin');
  if new.status <> 'aguardando_revisao' and (tg_op = 'INSERT' or old.status = 'aguardando_revisao') then
    if not ok then raise exception 'Somente enfermeira ou médico liberam o relatório ao paciente.'; end if;
    new.approved_by := auth.uid(); new.approved_at := now();
  end if;
  if new.status = 'enviado' and new.approved_at is null then raise exception 'Relatório não revisado.'; end if;
  if tg_op = 'UPDATE' and old.status <> 'aguardando_revisao' and new.edited_md is distinct from old.edited_md then
    raise exception 'Relatório já liberado não pode ser alterado.';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger integrated_report_guard before insert or update on public.integrated_reports for each row execute function public.integrated_report_guard();
create trigger integrated_report_audit after insert or update on public.integrated_reports for each row execute function public.record_audit();