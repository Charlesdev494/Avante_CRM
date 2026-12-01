insert into public.treatment_packages (name, family, category, summary, includes, blocks_count, blocks_description, notes, components, credits, credit_cost_cents, therapy_sessions, revisions, revision_cost_cents, price_cents, duration_weeks, installments, commission_rate, doctor_commission_rate, therapy_commission_rate, card_share, target_margin, operational_hours, extra_cost_cents, is_premium, active, sort_order)
values ('C1 — Bloqueio de raiz ou facetas + planos fasciais', 'Dor Cervical', 'cervical',
'Bloqueio cervical guiado por ultrassom (raiz e/ou facetas) + bloqueio de planos fasciais + 4 terapias físicas',
'1 sessão no consultório: bloqueio guiado por ultrassom de raiz OU facetas (ou ambos, conforme indicação) + bloqueio de planos fasciais; 4 terapias físicas; 1 reavaliação médica. OPME: nenhum.',
1, 'Sessão 1: bloqueio guiado por ultrassom de raiz e/ou facetas + bloqueio de planos fasciais (consultório)',
'Selecionar na indicação: raiz, facetas ou ambos. Julgar resposta na semana 4. Se facetas: gerar diário de alívio e usar como bloqueio diagnóstico.',
'[{"label":"Sala de procedimento (consultório, guiado por ultrassom)","qty":1,"unit_cost_cents":45000},{"label":"Material do bloqueio de planos fasciais","qty":1,"unit_cost_cents":15000}]'::jsonb,
4, 20000, 4, 1, 15000, 637000, 4, 4, 0.02, 0.18, 0.05, 1, 0.25, 5, 0, false, true, 400);