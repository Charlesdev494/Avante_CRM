<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->


## Decisões técnicas
- Relatório de Saúde Muscular: classificação e metas são determinísticas em src/lib/muscular.ts (tabela clinical_references); a IA só redige o texto — evita números inventados.
- Aprovação/envio do relatório muscular é protegida por gatilho no banco (muscular_approval_guard) — o paciente nunca recebe texto não aprovado.

- Relatórios de sono: escores e regra de envio (liberado x aguardando aprovação) calculados em src/lib/sleep-report.ts; gatilho sleep_report_guard no banco impede envio sem aprovação quando há alerta/faixa moderada — a IA só redige.
- Avaliação D0 lombar: pontuação ODI/STarT Back/DN4 em src/lib/instruments.ts; alertas críticos (PHQ-9 item 9, bandeiras vermelhas) gravados em patients.critical_alert/auto_send_blocked pelo endpoint público de respostas; sleep_report_guard respeita o bloqueio — envio automático nunca passa por cima de alerta.
- Plano lombar: etapas geradas por src/lib/lumbar-plan.ts; decisão do bloqueio aplicada no banco (block_decision_apply) e sessão hospitalar protegida por lumbar_step_guard (exige OPME autorizada/entregue).
- Plano de coluna (lombar|cervical): um só motor — templates por código em src/lib/lumbar-plan.ts (campo region), relatórios L1/L2/L3/RM em src/lib/spine-report.ts + tabela spine_reports protegida por spine_report_guard (L2/RM sempre com aprovação; alerta crítico bloqueia envio automático).
- Licença de instrumentos: questionnaire_instruments.licenca/substituto; gatilho qi_license_guard desativa licença paga; createScreeningLink troca pelo substituto e nunca envia paga; histórico antigo mapeado em REPLACED_INSTRUMENTS (src/lib/instruments.ts).
- Cefaleia: regras em src/lib/headache.ts (fenótipo sugerido determinístico, médico confirma); bandeira vermelha encerra o link e grava patients.headache_gate; gatilho headache_doctor_guard — só médico libera/registra conduta, fenótipo, ICHD-3, BNI.
- Área do paciente: dados lidos só por server function (portal.functions.ts) filtrando pela ficha ligada em patient_accounts; conta sem papel em user_roles = paciente e can_access_patient exige is_staff — paciente nunca lê tabelas clínicas direto.
