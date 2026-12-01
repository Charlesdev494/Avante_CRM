# CRM por unidade e passagem de bastão em Divinópolis

## O que muda

Somente Campinas e Divinópolis aparecem no CRM geral (Itabuna segue isolada, como já está).

O lead nasce com a Aline. Quando ela encaminha o lead para Divinópolis, o sistema entende
que ali nasceu uma consulta: o lead passa a exigir data de agendamento e tipo de
atendimento (particular ou Unimed), e o responsável muda de Aline para a pessoa que vai
seguir o contato.

## Sobre a origem (Google, Instagram, indicação)

Sim, vale registrar — mas só na entrada, com a Aline. É essa informação que alimenta o
painel de CAC por origem e mostra quanto cada canal custa por consulta e por procedimento.
Da secretaria em diante ela aparece apenas como informação de leitura, para ninguém ter
que redigitar. Recomendo manter obrigatória no cadastro do lead.

## Fluxo das 4 pessoas em Divinópolis

```text
Aline (central)      -> registra o lead, origem, WhatsApp, unidade
   |  encaminhar
Secretaria (Geisiele)-> define particular ou Unimed, marca a data
   |  compareceu
Enfermeira (Jeise)   -> assume quando vira paciente em atendimento
   |
Médico (gestor)      -> enxerga tudo e atua em qualquer etapa
```

Cada passagem fica registrada: quem entregou, para quem, quando. A tela mostra em qual
etapa o lead está e de quem é a bola no momento.

## Na tela do CRM

- Abas: Todos, Campinas, Divinópolis, Unimed.
- Botão "Encaminhar" em cada lead: escolhe unidade de destino e a pessoa responsável
  (Aline, Geisiele, Jeise ou o médico), com campo de observação da passagem.
- Ao encaminhar para Divinópolis, o sistema pede data da consulta e tipo (particular /
  Unimed) antes de concluir — é o momento em que a consulta é considerada gerada.
- Dentro de Divinópolis, dois blocos separados: Particular e Unimed, cada um com seus
  números (leads, consultas, indicação, fechamento, receita) e a comparação entre eles.
- Coluna "Responsável agora" e histórico curto da passagem no próprio cartão/linha.
- Filtro "meus leads" para cada pessoa ver primeiro o que é dela.

## Simulação de leads

Botão "Gerar leads de exemplo" (visível só para o gestor) que cria um conjunto de leads
fictícios em Campinas e Divinópolis, distribuídos entre Google, Instagram e indicação,
particular e Unimed, em etapas diferentes — para você testar a passagem de bastão e ver
os números do CAC se movimentando. Um botão ao lado apaga só esses exemplos.

## Detalhes técnicos

- `crm_leads`: novas colunas `owner_role` (atendimento / secretaria / enfermagem / medico),
  `owner_user_id`, `handoff_at`, `handoff_note`; tabela `crm_lead_handoffs`
  (lead_id, from/to, papel, autor, data, nota) com GRANTs, RLS por unidade
  (`can_access_unit`) e trigger de auditoria.
- Regra de consulta gerada: ao gravar unidade Divinópolis com `scheduled_date` e `payer`
  definidos, status avança para `agendado` e a data entra nos indicadores de consulta.
  Validação no formulário e trigger de consistência no banco.
- `src/routes/_authenticated/crm.tsx`: diálogo de encaminhamento reescrito, blocos
  Particular/Unimed dentro da aba Divinópolis, coluna de responsável e filtro "meus leads".
- `src/lib/data.ts`: hooks `useCrmHandoffs`, `useHandoffCrmLead`, `useSeedDemoLeads`.
- `src/lib/cac.ts` segue lendo `source`/`campaign` do lead — nada muda no cálculo,
  só passa a ter mais dados reais.
