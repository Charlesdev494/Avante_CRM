-- Integração com o Avante Questionários: cada avaliação criada lá vira um
-- questionário aqui, ligado pelo ID da avaliação.
alter table public.questionnaires add column if not exists external_ref text;
create unique index if not exists questionnaires_external_ref_key
  on public.questionnaires (external_ref) where external_ref is not null;
comment on column public.questionnaires.external_ref is 'ID da avaliação no Avante Questionários (integração).';
