# Triagem clínica, lembretes e perfil consolidado

## O que muda para a equipe

1. **Nova etapa "Triagem em andamento"** no funil do CRM, entre "Agendado" e "Compareceu". Ao mover um lead para essa etapa, o sistema gera automaticamente o link do questionário e monta a mensagem de WhatsApp pronta para enviar em um clique.
2. **Tela pública do paciente** (sem senha), aberta por um link com código único. O paciente responde ao questionário e a resposta cai direto na ficha dele.
3. **Lembrete diário automático**: todo dia o sistema procura pacientes com questionário, teste funcional ou bioimpedância parados há mais de 3 dias e cria um lembrete da IARA para a secretária, com a mensagem já escrita.
4. **Painel de triagem (visão do time)**: uma lista por paciente mostrando, item a item, se está pendente, enviado ou respondido/realizado — com as cores de sempre (vermelho, amarelo, verde).
5. **Perfil clínico consolidado**: uma página por paciente reunindo respostas de questionários, testes funcionais e bioimpedância em um resumo único. Visível apenas para médico e administrador.
6. **Resumo semanal por e-mail**: toda segunda-feira de manhã, cada responsável recebe o resumo dos pacientes sob o cuidado dele, e médico e administrador recebem o panorama geral da semana (consultas, triagens, pendências, propostas e fechamentos).

## Observações importantes

- O envio de e-mail é novo neste projeto. Vou configurar o serviço de envio; enquanto um domínio próprio não estiver verificado, os e-mails saem de um remetente padrão. Também deixo uma tela de configuração para ligar/desligar o resumo e escolher quem recebe.
- O link do questionário é público por código único, sem senha, conforme escolhido. Ele expira em 14 dias e deixa de funcionar depois de respondido.
- A bioimpedância continua tratada como um teste funcional com foto obrigatória, como já está hoje.
- O funil hoje não possui a etapa de triagem: ela será criada agora, e os leads existentes não mudam de etapa.

## Detalhes técnicos

**Banco de dados (migrações)**
- `crm_lead_status`: novo valor `triagem_em_andamento`.
- Nova tabela `screening_links`: `token` (único), `patient_id`, `lead_id`, `questionnaire_id`, `expires_at`, `answered_at`, `unit_id`. Grants: `authenticated` leitura/escrita via RLS por unidade; `anon` sem acesso direto.
- Nova tabela `questionnaire_responses`: `questionnaire_id`, `patient_id`, `payload jsonb`, `score`, `submitted_at`, `source` (`paciente`/`equipe`). Leitura restrita a `is_clinical_reader`; escrita pública apenas pela rota de servidor com token válido (service role).
- Nova tabela `weekly_digest_settings`: `user_id`, `enabled`, `scope` (`meus_pacientes`/`geral`), `email`.
- Nova tabela `screening_reminders` para idempotência do job (`patient_id`, `item_kind`, `item_id`, `sent_on` único).

**Fluxo de disparo**
- `src/lib/screening.functions.ts`: `createScreeningLink` (autenticada) gera token, cria/garante o registro em `questionnaires` com status `enviado`, grava `follow_ups` com `author="ia"` e devolve a mensagem de WhatsApp pronta.
- Gatilho no CRM: ao salvar `status = triagem_em_andamento`, a tela chama a função e abre o modal com o link + botão WhatsApp.

**Tela pública**
- Rota `src/routes/q.$token.tsx` (fora de `_authenticated`), com loader chamando uma server fn pública que valida token/expiração.
- Envio via rota `src/routes/api/public/screening-submit.ts`, validando token com Zod e gravando com service role.

**Job diário**
- Rota `src/routes/api/public/hooks/screening-reminders.ts` com verificação de token (`IARA_WEBHOOK_TOKEN`), lote limitado por execução, marcação idempotente em `screening_reminders` e parada em erro do gateway de IA.
- Agendamento via `pg_cron` diário às 11:00 UTC (08:00 Bahia) chamando a URL estável do projeto.

**Resumo semanal**
- Rota `src/routes/api/public/hooks/weekly-digest.ts`, agendada por `pg_cron` às segundas 11:00 UTC, montando o HTML por destinatário a partir de `weekly_digest_settings`, com lote limitado e registro de envio.
- Configuração do envio de e-mail (domínio/remetente) e tela de preferências em `/configuracoes`.

**Telas internas**
- `src/routes/_authenticated/triagem.tsx`: matriz paciente × item (questionário, teste funcional, bioimpedância) com status e ações, atualizada em tempo real.
- `src/routes/_authenticated/perfil-clinico.$id.tsx`: consolidado clínico, protegido por `is_clinical_reader` no servidor e escondido do menu para papéis sem permissão.
- Itens novos no menu do `AppShell`: "Triagem" e, na ficha do paciente, botão "Perfil clínico".
