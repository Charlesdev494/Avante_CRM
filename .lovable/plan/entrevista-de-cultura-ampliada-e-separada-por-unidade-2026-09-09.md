# Entrevista de cultura ampliada e separada por unidade

Hoje a tela **Agentes** tem uma única "Entrevista de cultura da clínica" com 10 perguntas, válidas para todas as unidades e compartilhadas pelos 4 agentes. Vamos ampliar a lista e passar a responder unidade por unidade.

## 1. Uma entrevista por unidade

- No topo da entrevista entra um seletor de unidade (Campinas, Divinópolis, Itabuna e "Vale para todas").
- As respostas ficam guardadas por unidade. O que for respondido em "Vale para todas" serve de base; se a unidade tiver resposta própria, ela prevalece.
- Cada campo mostra se está usando a resposta geral ou a própria da unidade, com um botão para "usar a resposta geral" de volta.
- O contador passa a ser "X de Y respondidas nesta unidade".
- Os agentes e a IARA passam a montar o tom de voz com a cultura da unidade do paciente/lead em questão, caindo na geral quando não houver resposta específica.

## 2. Perguntas novas (lista única, para todos os agentes)

Mantemos os 4 blocos atuais e acrescentamos perguntas pertinentes ao negócio:

**Como falamos com o paciente** (atual: tratamento, frase da casa, palavras proibidas)
- Canal e horário: por onde falamos, em que horários e qual o tempo máximo de resposta.
- Como o paciente é recebido na primeira mensagem, quando ainda não nos conhece.
- Como falamos com o acompanhante ou familiar que decide junto.

**O que sustenta o cuidado** (atual: valores, o que nunca prometemos)
- O que o paciente sente de diferente aqui em relação a outros serviços.
- Como explicamos, em linguagem simples, o que tratamos e o que não tratamos.
- Como respondemos quando o caso não é para nós (encaminhamento).

**Dinheiro e decisão** (atual: valores/parcelamento, objeções, silêncio)
- Regras de desconto e de condição especial: o que pode e o que nunca pode ser oferecido.
- Como falamos de convênio (Unimed) e do que ele cobre ou não.
- Como registramos e tratamos uma desistência, sem constranger o paciente.

**Nossa identidade** (atual: frase da clínica, equipe e assinaturas)
- Quem assina cada tipo de mensagem nesta unidade e como cada pessoa se apresenta.
- Endereço, referência de chegada e orientações práticas do dia da consulta.
- Como pedimos avaliação no Google, e quando não pedimos.

**Novo bloco — Pós-atendimento e acompanhamento**
- O que precisa acontecer nos dias 1, 3, 5 e 7 nesta unidade, e quem faz.
- Como falamos com quem já iniciou tratamento e está em acompanhamento.
- O que fazemos quando o paciente falta ou remarca.

## 3. Ajuda para preencher

- Cada pergunta continua com dica e exemplo pronto.
- Botão "usar o exemplo" para preencher rápido e depois editar.
- Aviso no topo dos agentes quando a unidade selecionada tem menos da metade das perguntas respondidas.

## Detalhes técnicos

- `src/lib/agent-culture.ts`: ampliar `CULTURE_QUESTIONS` com as perguntas acima e o novo tópico "Pós-atendimento e acompanhamento".
- Migração: índice único em `agent_culture` por (`question_key`, `unit_id`) tratando `unit_id IS NULL` como escopo geral; RLS mantém o padrão atual com `can_access_unit`.
- `src/lib/data.ts`: `useAgentCulture(unitId?)` filtra por unidade + geral; `useSaveAgentCulture` passa a enviar `unit_id` e faz upsert pelo par (`question_key`, `unit_id`).
- `src/components/AgentPreparation.tsx`: seletor de unidade (usando `useBusinessUnits` e `useMyUnitScope`), resolução resposta-da-unidade → resposta-geral, badge de origem, botão "usar o exemplo" e contador por unidade.
- `src/routes/_authenticated/agentes.tsx` e `src/lib/iara.ts`/`agents.functions.ts`: montar o prompt de cultura a partir da unidade do contexto, com fallback para a geral.
