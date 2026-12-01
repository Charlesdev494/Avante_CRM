# Questionários respondidos pelo paciente

Hoje o sistema **pede e acompanha** os instrumentos (EVA, Mapa da dor, HADS, FIQR, Oswestry etc.), mas o link enviado ao paciente abre sempre o mesmo formulário curto de triagem — as perguntas de cada instrumento ainda não existem. O plano é transformar os instrumentos em formulários de verdade, respondidos pelo paciente no link, com pontuação calculada sozinha.

## Como vai funcionar

**Um link, vários instrumentos.** Ao pedir os itens no painel de ações, sai um único link para o WhatsApp. O paciente abre, vê quantas etapas tem, responde uma de cada vez e pode parar e voltar depois pelo mesmo link. No fim, cada instrumento vira uma resposta separada na ficha, com pontuação e data.

**EVA e Mapa da dor entram sempre.** Todo link começa por eles, sem precisar marcar.

**Diagnóstico composto.** No campo de queixa você escreve `dor lombar + depressão` (ou `fibromialgia e ansiedade`) e o sistema reconhece os dois, junta os instrumentos das duas linhas sem repetir, e mostra a lista em bullets do que será pedido — com o diagnóstico de origem ao lado de cada item. Você confirma, tira o que não quiser, e só então vira pedido.

**Ansiedade e depressão ficam separadas.** Continuam como linhas próprias no cadastro de diagnósticos (GAD-7, PHQ-9, HADS, WHOQOL-BREF), entrando só quando você escrever isso na queixa.

**SF-36 fica de fora do automático.** Segue disponível para você marcar à mão quando quiser, por ser longo.

## Formulários a construir

Ordem de entrega, do mais curto ao mais longo:

1. **Bloco base:** EVA, Mapa da dor (região do corpo + tipo de dor), PGIC, PSFS
2. **Humor:** PHQ-9, GAD-7, HADS
3. **Coluna e dor:** Oswestry, NDI, FABQ, TSK, PCS, DN4, PEG, Roland-Morris
4. **Articulações:** SPADI, HOOS, KOOS-12, PROMIS função física, PROMIS Mobility
5. **Sono:** ISI, Epworth, STOP-Bang, PSQI
6. **Fibromialgia e qualidade de vida:** FIQR, WHOQOL-BREF, Nantes, PPDI, PPS, Karnofsky, SF-36

Cada um com suas perguntas e escalas reais, pontuação automática e faixa de interpretação (ex.: "incapacidade moderada", "depressão leve") aparecendo na ficha e no perfil clínico.

## Detalhes técnicos

- Nova tabela `questionnaire_instruments` (nome, itens, escala, regra de pontuação, faixas) — editável por você, mesmo padrão do cadastro de diagnósticos. Os formulários ficam no banco, não no código.
- `screening_links` passa a aceitar vários instrumentos por token (coluna de lista + progresso parcial); os links já emitidos continuam funcionando com o formulário atual.
- Rota `/q/$token` renderiza cada instrumento a partir da definição do banco, salvando em `questionnaire_responses` (payload + score) e marcando o item correspondente como respondido.
- `matchDiagnosis` passa a aceitar múltiplos termos separados por `+`, `e`, `,` — retorna lista de matches; `DiagnosisSuggest` exibe os bullets unificados com a origem de cada item.
- EVA e Mapa da dor entram como itens fixos na geração do link, sem duplicar se já pedidos.

## Entrega

Começo pelo bloco base, pelo link com vários instrumentos e pelo diagnóstico composto em bullets — é o que muda a rotina no dia seguinte. Os demais blocos entram em seguida, na ordem acima.
