ALTER TABLE public.treatment_packages
  ADD COLUMN IF NOT EXISTS duration_weeks integer,
  ADD COLUMN IF NOT EXISTS credits integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credit_cost_cents integer NOT NULL DEFAULT 15000,
  ADD COLUMN IF NOT EXISTS components jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS extra_cost_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS target_margin numeric NOT NULL DEFAULT 0.65,
  ADD COLUMN IF NOT EXISTS commission_rate numeric NOT NULL DEFAULT 0.02,
  ADD COLUMN IF NOT EXISTS card_share numeric NOT NULL DEFAULT 0.70,
  ADD COLUMN IF NOT EXISTS installments integer NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS includes text,
  ADD COLUMN IF NOT EXISTS sales_note text,
  ADD COLUMN IF NOT EXISTS revisions integer NOT NULL DEFAULT 0;

UPDATE public.treatment_packages SET active = false WHERE price_cents IS NULL;

INSERT INTO public.treatment_packages
  (family, category, name, summary, includes, sales_note, blocks_description, blocks_count, therapy_sessions,
   price_cents, duration_weeks, credits, credit_cost_cents, components, target_margin, revisions, sort_order, active)
VALUES
('Articulações Grandes','articulacoes','Plano 1 — Controle da crise','Quadro agudo / controle inicial','Infiltração com corticoide + terapias físicas','Proposta de menor duração','4 créditos físicos',1,4,350000,4,4,15000,
 '[{"label":"Sala de procedimento","qty":1,"unit_cost_cents":45000}]'::jsonb,0.50,1,10,true),
('Articulações Grandes','articulacoes','Plano 2 — Acompanhamento articular','Dor persistente / acompanhamento','Corticoide + 1 ácido hialurônico + terapias físicas','Acompanhamento estruturado','6 créditos físicos',1,6,550000,8,6,15000,
 '[{"label":"Sala de procedimento","qty":1,"unit_cost_cents":45000},{"label":"Ácido hialurônico (ampola)","qty":1,"unit_cost_cents":27000}]'::jsonb,0.50,2,20,true),
('Articulações Grandes','articulacoes','Plano 3 — PRP','Quando houver indicação médica de PRP','2 PRPs + 4 AH + terapias físicas','Dois encontros de procedimento','8 créditos físicos',2,8,950000,8,8,15000,
 '[{"label":"Sala de procedimento","qty":2,"unit_cost_cents":45000},{"label":"Material de PRP","qty":2,"unit_cost_cents":40000},{"label":"Ácido hialurônico (ampola)","qty":4,"unit_cost_cents":27000}]'::jsonb,0.38,2,30,true),
('Articulações Grandes','articulacoes','Plano 4 — PRP + RF consultório','PRP associado à radiofrequência em consultório','Plano 3 + RF no segundo procedimento','Sem terceira ida à sala','8 créditos físicos',2,8,1250000,8,8,15000,
 '[{"label":"Sala de procedimento","qty":2,"unit_cost_cents":45000},{"label":"Material de PRP","qty":2,"unit_cost_cents":40000},{"label":"Ácido hialurônico (ampola)","qty":4,"unit_cost_cents":27000},{"label":"RF em consultório","qty":1,"unit_cost_cents":40000}]'::jsonb,0.45,2,40,true),
('Articulações Grandes','articulacoes','Plano 5 — Completo hospitalar','Tratamento mais completo','Plano 3 + RF hospitalar','Hospital e materiais incluídos','8 créditos físicos',2,8,2250000,12,8,15000,
 '[{"label":"Sala de procedimento","qty":2,"unit_cost_cents":45000},{"label":"Material de PRP","qty":2,"unit_cost_cents":40000},{"label":"Ácido hialurônico (ampola)","qty":4,"unit_cost_cents":27000},{"label":"Hospital","qty":1,"unit_cost_cents":120000},{"label":"Insumos de RF hospitalar","qty":1,"unit_cost_cents":50000}]'::jsonb,0.55,3,50,true),
('Articulações Grandes','articulacoes','Plano 6 — RF hospitalar + terapias','Radiofrequência hospitalar com suporte físico','1 RF hospitalar + 6 créditos físicos','Alternativa sem PRP','6 créditos físicos',1,6,1857500,8,6,15000,
 '[{"label":"Hospital","qty":1,"unit_cost_cents":120000},{"label":"Insumos de RF hospitalar","qty":1,"unit_cost_cents":50000}]'::jsonb,0.65,2,60,true),

('Cefaleias','cefaleia','Grupo 1 — Bloqueio inicial','Tratamento inicial, conforme indicação','Bloqueio simples + anestésico local + corticoide + BSV','Apresentar somente após indicação médica','Sem créditos físicos',1,0,690000,4,0,25000,
 '[{"label":"INOR (bloqueio)","qty":1,"unit_cost_cents":70000}]'::jsonb,0.70,1,110,true),
('Cefaleias','cefaleia','Grupo 2 — Bloqueio + terapias','Acompanhamento associado','Grupo 1 + 3 créditos de terapias físicas','INOR + clínica','3 créditos físicos',1,3,911500,8,3,25000,
 '[{"label":"INOR (bloqueio)","qty":1,"unit_cost_cents":70000}]'::jsonb,0.70,1,120,true),
('Cefaleias','cefaleia','Grupo 3 — Toxina botulínica','Plano de maior complexidade','Grupo 1 + toxina botulínica + 3 créditos físicos','INOR + clínica','3 créditos físicos',1,3,1420000,8,3,25000,
 '[{"label":"INOR (bloqueio)","qty":1,"unit_cost_cents":70000},{"label":"Toxina botulínica","qty":1,"unit_cost_cents":130000}]'::jsonb,0.65,2,130,true),
('Cefaleias','cefaleia','Grupo 4 — RF de nervos periféricos','Plano completo com radiofrequência periférica','Grupo 3 + RF de nervos periféricos (1 agulha)','INOR (2 dias) + clínica','3 créditos físicos',2,3,2760000,8,3,25000,
 '[{"label":"INOR (bloqueio)","qty":2,"unit_cost_cents":70000},{"label":"Toxina botulínica","qty":1,"unit_cost_cents":130000},{"label":"Material de RF","qty":1,"unit_cost_cents":75000}]'::jsonb,0.65,2,140,true),

('Fibromialgia','fibromialgia','Plano 1 — Programa inicial','Programa inicial sem cetamina','4 BSV + 1 bloqueio guiado por US + 2 créditos físicos','Quatro encontros de BSV','2 créditos físicos',4,2,1660000,8,2,25000,
 '[{"label":"BSV (sessão INOR)","qty":4,"unit_cost_cents":25000},{"label":"Bloqueio guiado por ultrassom","qty":1,"unit_cost_cents":20000}]'::jsonb,0.70,2,210,true),
('Fibromialgia','fibromialgia','Plano 2 — Programa com cetamina','Programa de maior complexidade com cetamina','4 BSV com cetamina + 1 bloqueio guiado por US + 4 créditos físicos','Custo da cetamina provisório: confirmar','4 créditos físicos',4,4,1840000,8,4,25000,
 '[{"label":"BSV (sessão INOR)","qty":4,"unit_cost_cents":25000},{"label":"Cetamina (sessão)","qty":4,"unit_cost_cents":15000},{"label":"Bloqueio guiado por ultrassom","qty":1,"unit_cost_cents":20000}]'::jsonb,0.65,2,220,true);