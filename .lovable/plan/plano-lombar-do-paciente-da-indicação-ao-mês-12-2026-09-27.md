# Plano lombar do paciente — da indicação ao mês 12

O documento é grande. Proponho entregar em 4 fases, cada uma utilizável sozinha, conferindo na tela ao fim de cada uma.

## Fase 1 — Plano lombar e linha do tempo
- Quando o médico indica um pacote P1–P5 (ou P1 Essencial), o sistema cria o "Plano lombar" com todas as etapas datadas a partir da sessão 1 (datas editáveis):
  - D-2: orientações pré-procedimento (texto fixo por pacote, escrito pela clínica).
  - D1 após cada sessão: checagem de complicações (5 perguntas sim/não; qualquer "sim" gera alerta imediato). P3/P4: também no D3. P5: D2–D3, com o aviso de que a dor reacional é esperada.
  - Terapias: início entre D3 e D14 após a última sessão (P5: após a sessão 2).
  - Reavaliações: semana 2, semana 4, mês 3, mês 6 e mês 12, com os questionários do documento. No P5, também no mês 1.
  - Check-in semanal de exercícios em casa (0–7 dias).
- Nova aba "Plano lombar" na ficha: linha do tempo com o status de cada etapa (feita / pendente / atrasada) e botão de WhatsApp para cada envio.

## Fase 2 — Diário do bloqueio e OPME (P2, P3, P4, P5)
- Registro do alívio do bloqueio feito pelo médico, na hora do bloqueio (sem link para o paciente e sem a sequência de 1–8 h): dor antes, dor depois e o tipo de anestésico. O sistema calcula o % de alívio; o limiar é configurável por médico (padrão 80%).
- Sugestão "positivo" ou "negativo", confirmada pelo médico com 1 clique:
  - Positivo: libera a sessão 2 e cria a solicitação de OPME.
  - Negativo: cancela a sessão 2 e a OPME pendente, e o paciente volta para revisão médica.
  - Também há a opção "bloqueio confirmatório".
- OPME:
  - Cada solicitação fica registrada com status: a solicitar, solicitado, autorizado, negado, entregue, utilizado ou cancelado.
  - A sessão no hospital só pode ser confirmada com a OPME autorizada ou entregue.
  - No Comercial: um painel de OPME por status, com o prazo médio de autorização e as pendências de mais de 7 dias em destaque.

## Fase 3 — Terapias, regras de resposta e alertas
- Terapias: local AVANTE ou parceiro (com cadastro de parceiros), contador "x de N sessões" e alerta quando o paciente falta 2 sessões seguidas ou fica mais de 10 dias sem sessão.
- Regras, calculadas pelo sistema (sem IA):
  - Respondedor: dor cai 30% ou mais, e/ou o ODI cai 10 pontos ou mais.
  - Queda de 50% na dor gera o cartão "Considerar redução de medicação", só para o médico.
  - Não respondedor volta para revisão médica.
  - Piora de 2 pontos na dor ou PGIC "pior" geram alerta.
  - Retorno da dor nos meses 6 e 12 (P2–P4) gera alerta.
  - Bandeira vermelha nova gera alerta.
  - No P5, o alerta de não resposta fica bloqueado antes do mês 3.
- Painel do médico com os pacientes lombares por situação: em tratamento, aguardando decisão do bloqueio, não respondedores, retorno da dor e alertas.

## Fase 4 — Hexágono lombar e relatórios
- Hexágono com 6 eixos, usando as âncoras do documento em tabela marcada "revisar", com a avaliação anterior tracejada. Abaixo, 2 gráficos empilhados (dor e ODI), marcando as sessões e o início das terapias.
- Relatórios: L1 (ponto de partida), L2 (resultado do bloqueio, sempre com aprovação), L3 (evolução) e o resumo técnico ao médico. A IA só redige. Envio automático só com evolução positiva e sem alertas, e nunca quando o paciente está com alerta crítico.

## Pontos que assumi (me corrija se precisar)
- **WhatsApp:** os envios começam manuais (botão que abre o WhatsApp com a mensagem pronta) até ser contratado um serviço de envio automático.
- **"Singular" = AVANTE**, como nos outros módulos.
- **Eixo "Força do tronco":** como o senhor definiu que a força é opcional na dor lombar e não existe teste de força próprio para a coluna, esse eixo aparece como "não avaliado" quando não houver teste.
- **Textos de orientação pré e pós-procedimento:** começam como textos provisórios, para a clínica escrever e aprovar.

## Detalhes técnicos
- Novas tabelas: lumbar_plans, lumbar_plan_steps, block_results, opme_requests, therapy_partners, therapy_sessions e lumbar_axis_anchors. Todas com RLS por papel e unidade (OPME legível pelo comercial; o diário e o resumo técnico só pela equipe clínica).
- Regras e datas determinísticas em src/lib/lumbar-plan.ts. Gatilho no banco: a sessão hospitalar exige OPME autorizada ou entregue; um bloqueio negativo confirmado cancela a OPME pendente.
- Checagens por link público, no mesmo padrão dos questionários, sem mudar o fluxo existente.
- Reaproveita o componente do hexágono, a interpolação do Sono e o padrão de aprovação dos relatórios de sono.
