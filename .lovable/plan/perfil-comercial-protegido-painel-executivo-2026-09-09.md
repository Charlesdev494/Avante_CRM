# Perfil comercial protegido + Painel executivo

Dois blocos: (1) um novo perfil "Comercial" que nunca vê dados clínicos brutos, e (2) uma tela executiva com CAC, funil, tempo por etapa e motivos de perda.

## 1. Perfis e acesso

Perfis atuais: médico, enfermeira, secretária, consultor (IA) e administrador. Será acrescentado o perfil **Comercial**.

Regra de leitura dos dados clínicos (questionários, testes funcionais, bioimpedância e propostas de pacote):
- Médico, administrador e enfermeira: acesso completo (a enfermeira segue como hoje).
- Comercial e secretária: não leem questionários, testes funcionais nem bioimpedância.
- Comercial vê da proposta apenas o essencial de negociação (paciente, pacote, preço, status, objeção, data de retorno) e só depois de o médico ter aprovado; nunca o parecer clínico nem as observações da revisão.

Como isso é feito sem quebrar o que já existe: as telas comerciais passam a ler uma visão reduzida das propostas, e a tabela original fica bloqueada para quem não é médico, admin ou enfermeira. A bioimpedância é um teste funcional (com foto do laudo e relatório), então fica coberta pela mesma regra dos testes.

## 2. Registro do tempo em cada etapa

Hoje o sistema guarda só a etapa atual do lead, sem histórico. Será criado um registro automático de cada mudança de etapa (etapa anterior, nova etapa, data/hora, quem mudou). O tempo médio por etapa passa a ser contado a partir de agora e fica mais preciso a cada semana — os leads antigos entram com a etapa atual como ponto de partida.

## 3. Painel executivo

Nova aba **Executivo** (dentro de Resultados), visível apenas para médico e administrador, com filtro de período e unidade:

- **CAC ao longo do tempo** — gráfico de linha com o CAC total mês a mês e uma linha por canal de origem (Google, Instagram, indicação, outros).
- **CAC por procedimento** — gráfico de barras: quanto custou, em marketing, cada procedimento fechado, por canal e por unidade.
- **Funil da jornada** — conversão etapa a etapa (novo → em contato → agendado → compareceu → indicado → fechado → realizado), com o percentual entre cada passo.
- **Tempo médio por etapa** — quantos dias os leads ficam parados em cada etapa, destacando o gargalo.
- **Motivos de perda** — ranking unindo as objeções dos leads perdidos e das propostas recusadas/adiadas, com quantidade e valor deixado na mesa.

## Detalhes técnicos

- Migração: novo valor `comercial` no enum `app_role`; tabela `crm_lead_stage_events` (lead_id, from_status, to_status, changed_by, created_at) com trigger em `crm_leads`; carga inicial a partir do estado atual dos leads; GRANT + RLS no padrão do projeto.
- Funções `is_clinical_reader(uuid)` (médico/admin/enfermeira) e ajuste das políticas SELECT de `questionnaires`, `functional_tests` e `package_sales` para exigi-la, mantendo `can_access_patient` e `can_access_unit`.
- View `package_sales_commercial` com `security_invoker=on`, expondo apenas colunas de negociação e filtrando `doctor_approved = true`; `src/lib/data.ts` passa a ler essa view nas telas comerciais.
- `src/lib/roles.ts`: perfil `comercial` com permissões de CRM, propostas e pagamentos; sem `tasks.decide`, `finance.manage` nem leitura clínica.
- Cálculos em `src/lib/executive.ts` (séries de CAC por mês/canal, funil, tempo por etapa, ranking de perdas), reutilizando `src/lib/cac.ts` e `src/lib/finance.ts`.
- Nova rota `src/routes/_authenticated/executivo.tsx` usando recharts + `components/ui/chart`, com `head()` próprio e entrada em `SectionTabs`/`AppShell` condicionada à permissão.
