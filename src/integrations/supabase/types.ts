export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agent_culture: {
        Row: {
          answer: string
          created_at: string
          id: string
          question: string
          question_key: string
          unit_id: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          answer?: string
          created_at?: string
          id?: string
          question: string
          question_key: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          question?: string
          question_key?: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_culture_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent: string
          created_at: string
          created_by: string | null
          id: string
          input: Json
          output: string
          subject_id: string | null
          subject_kind: string
          title: string
          unit_id: string | null
        }
        Insert: {
          agent: string
          created_at?: string
          created_by?: string | null
          id?: string
          input?: Json
          output?: string
          subject_id?: string | null
          subject_kind?: string
          title?: string
          unit_id?: string | null
        }
        Update: {
          agent?: string
          created_at?: string
          created_by?: string | null
          id?: string
          input?: Json
          output?: string
          subject_id?: string | null
          subject_kind?: string
          title?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          client_message_id: string | null
          created_at: string
          id: string
          parts: Json
          role: string
          thread_id: string
          user_id: string
        }
        Insert: {
          client_message_id?: string | null
          created_at?: string
          id?: string
          parts?: Json
          role: string
          thread_id: string
          user_id: string
        }
        Update: {
          client_message_id?: string | null
          created_at?: string
          id?: string
          parts?: Json
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ai_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_threads: {
        Row: {
          created_at: string
          id: string
          patient_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          patient_id?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          patient_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_threads_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          patient_id: string | null
          user_id: string | null
          user_label: string | null
        }
        Insert: {
          action: string
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id?: string | null
          user_id?: string | null
          user_label?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id?: string | null
          user_id?: string | null
          user_label?: string | null
        }
        Relationships: []
      }
      block_results: {
        Row: {
          anesthetic: string | null
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision: string | null
          id: string
          nrs_post: number
          nrs_pre: number
          patient_id: string
          plan_id: string
          relief_pct: number | null
          suggestion: string | null
          threshold: number
        }
        Insert: {
          anesthetic?: string | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          nrs_post: number
          nrs_pre: number
          patient_id: string
          plan_id: string
          relief_pct?: number | null
          suggestion?: string | null
          threshold?: number
        }
        Update: {
          anesthetic?: string | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          nrs_post?: number
          nrs_pre?: number
          patient_id?: string
          plan_id?: string
          relief_pct?: number | null
          suggestion?: string | null
          threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "block_results_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "block_results_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lumbar_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      business_units: {
        Row: {
          active: boolean
          city: string | null
          created_at: string
          doctor_hours: number | null
          id: string
          name: string
          nurse_hours: number | null
          ops_fixed_cost_cents: number | null
          room_hours: number | null
          rooms_count: number | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          city?: string | null
          created_at?: string
          doctor_hours?: number | null
          id?: string
          name: string
          nurse_hours?: number | null
          ops_fixed_cost_cents?: number | null
          room_hours?: number | null
          rooms_count?: number | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          city?: string | null
          created_at?: string
          doctor_hours?: number | null
          id?: string
          name?: string
          nurse_hours?: number | null
          ops_fixed_cost_cents?: number | null
          room_hours?: number | null
          rooms_count?: number | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      clinic_profiles: {
        Row: {
          address: string | null
          clinic_values: string
          created_at: string
          created_by: string | null
          doctor_bio: string
          doctor_name: string
          hours_note: string | null
          id: string
          payer_note: string | null
          phone: string | null
          price_note: string | null
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          clinic_values?: string
          created_at?: string
          created_by?: string | null
          doctor_bio?: string
          doctor_name?: string
          hours_note?: string | null
          id?: string
          payer_note?: string | null
          phone?: string | null
          price_note?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          clinic_values?: string
          created_at?: string
          created_by?: string | null
          doctor_bio?: string
          doctor_name?: string
          hours_note?: string | null
          id?: string
          payer_note?: string | null
          phone?: string | null
          price_note?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_profiles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: true
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_access_log: {
        Row: {
          context: string | null
          created_at: string
          id: string
          patient_id: string | null
          patient_label: string | null
          resource: string
          user_id: string | null
          user_label: string | null
        }
        Insert: {
          context?: string | null
          created_at?: string
          id?: string
          patient_id?: string | null
          patient_label?: string | null
          resource: string
          user_id?: string | null
          user_label?: string | null
        }
        Update: {
          context?: string | null
          created_at?: string
          id?: string
          patient_id?: string | null
          patient_label?: string | null
          resource?: string
          user_id?: string | null
          user_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clinical_access_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_references: {
        Row: {
          age_max: number
          age_min: number
          classification: string
          created_at: string
          id: string
          label: string | null
          max_value: number | null
          min_value: number | null
          sex: string | null
          sort_order: number
          source: string | null
          test_key: string
          updated_at: string
        }
        Insert: {
          age_max?: number
          age_min?: number
          classification: string
          created_at?: string
          id?: string
          label?: string | null
          max_value?: number | null
          min_value?: number | null
          sex?: string | null
          sort_order?: number
          source?: string | null
          test_key: string
          updated_at?: string
        }
        Update: {
          age_max?: number
          age_min?: number
          classification?: string
          created_at?: string
          id?: string
          label?: string | null
          max_value?: number | null
          min_value?: number | null
          sex?: string | null
          sort_order?: number
          source?: string | null
          test_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      condition_guides: {
        Row: {
          active: boolean
          body_md: string
          condition: string
          created_at: string
          id: string
          keywords: string[]
          sort: number
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          active?: boolean
          body_md: string
          condition: string
          created_at?: string
          id?: string
          keywords?: string[]
          sort?: number
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          body_md?: string
          condition?: string
          created_at?: string
          id?: string
          keywords?: string[]
          sort?: number
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      consultation_prices: {
        Row: {
          created_at: string
          id: string
          payer: Database["public"]["Enums"]["payer_kind"]
          price_cents: number
          unit_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          payer: Database["public"]["Enums"]["payer_kind"]
          price_cents?: number
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          payer?: Database["public"]["Enums"]["payer_kind"]
          price_cents?: number
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultation_prices_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_checkins: {
        Row: {
          created_at: string
          created_by: string | null
          day_offset: number
          done_at: string
          id: string
          notes: string | null
          outcome: string | null
          patient_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          day_offset: number
          done_at?: string
          id?: string
          notes?: string | null
          outcome?: string | null
          patient_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_offset?: number
          done_at?: string
          id?: string
          notes?: string | null
          outcome?: string | null
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_checkins_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_items: {
        Row: {
          active: boolean
          amount_cents: number
          campaign: string | null
          created_at: string
          depreciation_rate: number
          id: string
          kind: Database["public"]["Enums"]["cost_kind"]
          name: string
          notes: string | null
          source: Database["public"]["Enums"]["lead_source"] | null
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount_cents?: number
          campaign?: string | null
          created_at?: string
          depreciation_rate?: number
          id?: string
          kind: Database["public"]["Enums"]["cost_kind"]
          name: string
          notes?: string | null
          source?: Database["public"]["Enums"]["lead_source"] | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_cents?: number
          campaign?: string | null
          created_at?: string
          depreciation_rate?: number
          id?: string
          kind?: Database["public"]["Enums"]["cost_kind"]
          name?: string
          notes?: string | null
          source?: Database["public"]["Enums"]["lead_source"] | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_handoffs: {
        Row: {
          created_at: string
          created_by: string | null
          from_label: string | null
          from_unit_id: string | null
          id: string
          lead_id: string
          note: string | null
          to_label: string
          to_role: string
          to_unit_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_label?: string | null
          from_unit_id?: string | null
          id?: string
          lead_id: string
          note?: string | null
          to_label: string
          to_role: string
          to_unit_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_label?: string | null
          from_unit_id?: string | null
          id?: string
          lead_id?: string
          note?: string | null
          to_label?: string
          to_role?: string
          to_unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_handoffs_from_unit_id_fkey"
            columns: ["from_unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_handoffs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_handoffs_to_unit_id_fkey"
            columns: ["to_unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_stage_events: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["crm_lead_status"] | null
          id: string
          lead_id: string
          to_status: Database["public"]["Enums"]["crm_lead_status"]
          unit_id: string | null
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["crm_lead_status"] | null
          id?: string
          lead_id: string
          to_status: Database["public"]["Enums"]["crm_lead_status"]
          unit_id?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["crm_lead_status"] | null
          id?: string
          lead_id?: string
          to_status?: Database["public"]["Enums"]["crm_lead_status"]
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_stage_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_stage_events_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          acquisition_cost_cents: number
          attendant_label: string
          attended: boolean
          campaign: string | null
          created_at: string
          created_by: string | null
          first_contact_at: string
          full_name: string
          handoff_at: string | null
          handoff_note: string | null
          id: string
          is_demo: boolean
          notes: string | null
          objection: string | null
          objection_notes: string | null
          owner_id: string | null
          owner_label: string | null
          owner_role: string | null
          patient_id: string | null
          payer: Database["public"]["Enums"]["payer_kind"]
          phone: string | null
          procedure_closed: boolean
          procedure_indicated: boolean
          procedure_revenue_cents: number
          scheduled_date: string | null
          source: Database["public"]["Enums"]["lead_source"]
          status: Database["public"]["Enums"]["crm_lead_status"]
          transferred_at: string | null
          transferred_from_unit_id: string | null
          unimed_slot_date: string | null
          unit_id: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          whatsapp: string | null
        }
        Insert: {
          acquisition_cost_cents?: number
          attendant_label?: string
          attended?: boolean
          campaign?: string | null
          created_at?: string
          created_by?: string | null
          first_contact_at?: string
          full_name: string
          handoff_at?: string | null
          handoff_note?: string | null
          id?: string
          is_demo?: boolean
          notes?: string | null
          objection?: string | null
          objection_notes?: string | null
          owner_id?: string | null
          owner_label?: string | null
          owner_role?: string | null
          patient_id?: string | null
          payer?: Database["public"]["Enums"]["payer_kind"]
          phone?: string | null
          procedure_closed?: boolean
          procedure_indicated?: boolean
          procedure_revenue_cents?: number
          scheduled_date?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["crm_lead_status"]
          transferred_at?: string | null
          transferred_from_unit_id?: string | null
          unimed_slot_date?: string | null
          unit_id?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          whatsapp?: string | null
        }
        Update: {
          acquisition_cost_cents?: number
          attendant_label?: string
          attended?: boolean
          campaign?: string | null
          created_at?: string
          created_by?: string | null
          first_contact_at?: string
          full_name?: string
          handoff_at?: string | null
          handoff_note?: string | null
          id?: string
          is_demo?: boolean
          notes?: string | null
          objection?: string | null
          objection_notes?: string | null
          owner_id?: string | null
          owner_label?: string | null
          owner_role?: string | null
          patient_id?: string | null
          payer?: Database["public"]["Enums"]["payer_kind"]
          phone?: string | null
          procedure_closed?: boolean
          procedure_indicated?: boolean
          procedure_revenue_cents?: number
          scheduled_date?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["crm_lead_status"]
          transferred_at?: string | null
          transferred_from_unit_id?: string | null
          unimed_slot_date?: string | null
          unit_id?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_transferred_from_unit_id_fkey"
            columns: ["transferred_from_unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnosis_maps: {
        Row: {
          active: boolean
          aliases: string[]
          created_at: string
          created_by: string | null
          function_items: string[]
          functional_tests: string[]
          id: string
          name: string
          notes: string | null
          questionnaires: string[]
          sleep_items: string[]
          updated_at: string
        }
        Insert: {
          active?: boolean
          aliases?: string[]
          created_at?: string
          created_by?: string | null
          function_items?: string[]
          functional_tests?: string[]
          id?: string
          name: string
          notes?: string | null
          questionnaires?: string[]
          sleep_items?: string[]
          updated_at?: string
        }
        Update: {
          active?: boolean
          aliases?: string[]
          created_at?: string
          created_by?: string | null
          function_items?: string[]
          functional_tests?: string[]
          id?: string
          name?: string
          notes?: string | null
          questionnaires?: string[]
          sleep_items?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      financial_settings: {
        Row: {
          card_fee_rate: number
          conversion_goal: number
          created_at: string
          depreciation_rate: number
          doctor_hours: number
          id: string
          monthly_goal_cents: number
          nurse_hours: number
          ops_fixed_cost_cents: number
          tax_rate: number
          updated_at: string
        }
        Insert: {
          card_fee_rate?: number
          conversion_goal?: number
          created_at?: string
          depreciation_rate?: number
          doctor_hours?: number
          id?: string
          monthly_goal_cents?: number
          nurse_hours?: number
          ops_fixed_cost_cents?: number
          tax_rate?: number
          updated_at?: string
        }
        Update: {
          card_fee_rate?: number
          conversion_goal?: number
          created_at?: string
          depreciation_rate?: number
          doctor_hours?: number
          id?: string
          monthly_goal_cents?: number
          nurse_hours?: number
          ops_fixed_cost_cents?: number
          tax_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      follow_ups: {
        Row: {
          author: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          lead_id: string | null
          outcome: string | null
          outcome_at: string | null
          outcome_notes: string | null
          patient_id: string | null
          sale_id: string | null
          step_day: number | null
          summary: string
          unit_id: string | null
        }
        Insert: {
          author?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          lead_id?: string | null
          outcome?: string | null
          outcome_at?: string | null
          outcome_notes?: string | null
          patient_id?: string | null
          sale_id?: string | null
          step_day?: number | null
          summary: string
          unit_id?: string | null
        }
        Update: {
          author?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          lead_id?: string | null
          outcome?: string | null
          outcome_at?: string | null
          outcome_notes?: string | null
          patient_id?: string | null
          sale_id?: string | null
          step_day?: number | null
          summary?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "package_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_settings: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          notes: string | null
          nps_days: number
          reengage_days: number[]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          notes?: string | null
          nps_days?: number
          reengage_days?: number[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          notes?: string | null
          nps_days?: number
          reengage_days?: number[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      functional_tests: {
        Row: {
          ai_report: string | null
          ai_report_at: string | null
          assignee_id: string | null
          assignee_label: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          elapsed_seconds: number | null
          guidance: string | null
          id: string
          is_custom: boolean
          location: string | null
          name: string
          needs_doctor_review: boolean
          patient_id: string
          result_file_path: string | null
          result_text: string | null
          review_task_id: string | null
          status: Database["public"]["Enums"]["functional_test_status"]
          updated_at: string
        }
        Insert: {
          ai_report?: string | null
          ai_report_at?: string | null
          assignee_id?: string | null
          assignee_label?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          elapsed_seconds?: number | null
          guidance?: string | null
          id?: string
          is_custom?: boolean
          location?: string | null
          name: string
          needs_doctor_review?: boolean
          patient_id: string
          result_file_path?: string | null
          result_text?: string | null
          review_task_id?: string | null
          status?: Database["public"]["Enums"]["functional_test_status"]
          updated_at?: string
        }
        Update: {
          ai_report?: string | null
          ai_report_at?: string | null
          assignee_id?: string | null
          assignee_label?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          elapsed_seconds?: number | null
          guidance?: string | null
          id?: string
          is_custom?: boolean
          location?: string | null
          name?: string
          needs_doctor_review?: boolean
          patient_id?: string
          result_file_path?: string | null
          result_text?: string | null
          review_task_id?: string | null
          status?: Database["public"]["Enums"]["functional_test_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "functional_tests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_entries: {
        Row: {
          campaign: string | null
          consultations_particular: number
          consultations_unimed: number
          created_at: string
          created_by: string | null
          credit_revenue_cents: number
          entry_date: string
          id: string
          indications: number
          leads: number
          notes: string | null
          procedure_revenue_cents: number
          procedures_closed: number
          source: Database["public"]["Enums"]["lead_source"]
          unit_id: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          campaign?: string | null
          consultations_particular?: number
          consultations_unimed?: number
          created_at?: string
          created_by?: string | null
          credit_revenue_cents?: number
          entry_date?: string
          id?: string
          indications?: number
          leads?: number
          notes?: string | null
          procedure_revenue_cents?: number
          procedures_closed?: number
          source?: Database["public"]["Enums"]["lead_source"]
          unit_id: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          campaign?: string | null
          consultations_particular?: number
          consultations_unimed?: number
          created_at?: string
          created_by?: string | null
          credit_revenue_cents?: number
          entry_date?: string
          id?: string
          indications?: number
          leads?: number
          notes?: string | null
          procedure_revenue_cents?: number
          procedures_closed?: number
          source?: Database["public"]["Enums"]["lead_source"]
          unit_id?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funnel_entries_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      headache_diary_entries: {
        Row: {
          attacks: Json
          created_at: string
          entry_date: string
          had_pain: boolean
          id: string
          patient_id: string
          source: string
          updated_at: string
        }
        Insert: {
          attacks?: Json
          created_at?: string
          entry_date: string
          had_pain: boolean
          id?: string
          patient_id: string
          source?: string
          updated_at?: string
        }
        Update: {
          attacks?: Json
          created_at?: string
          entry_date?: string
          had_pain?: boolean
          id?: string
          patient_id?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "headache_diary_entries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      headache_packages: {
        Row: {
          active: boolean
          created_at: string
          id: string
          judge_after: string
          name: string
          opme: string | null
          phenotypes: string[]
          sessions: Json
          therapies: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          judge_after?: string
          name: string
          opme?: string | null
          phenotypes?: string[]
          sessions?: Json
          therapies?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          judge_after?: string
          name?: string
          opme?: string | null
          phenotypes?: string[]
          sessions?: Json
          therapies?: number
          updated_at?: string
        }
        Relationships: []
      }
      headache_procedures: {
        Row: {
          active: boolean
          created_at: string
          id: string
          location: string
          name: string
          opme: string | null
          post_check: Json
          post_text: string | null
          pre_text: string | null
          sort: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          location?: string
          name: string
          opme?: string | null
          post_check?: Json
          post_text?: string | null
          pre_text?: string | null
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          location?: string
          name?: string
          opme?: string | null
          post_check?: Json
          post_text?: string | null
          pre_text?: string | null
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      iara_training: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          pergunta: string
          resposta: string
          sort_order: number
          tema: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          pergunta: string
          resposta?: string
          sort_order?: number
          tema?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          pergunta?: string
          resposta?: string
          sort_order?: number
          tema?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "iara_training_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      integrated_reports: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_label: string | null
          created_at: string
          created_by: string | null
          data_signature: string
          edited_md: string | null
          id: string
          patient_id: string
          patient_md: string | null
          payload: Json
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          created_at?: string
          created_by?: string | null
          data_signature: string
          edited_md?: string | null
          id?: string
          patient_id: string
          patient_md?: string | null
          payload: Json
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          created_at?: string
          created_by?: string | null
          data_signature?: string
          edited_md?: string | null
          id?: string
          patient_id?: string
          patient_md?: string | null
          payload?: Json
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrated_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_checkin_scores: {
        Row: {
          checkin_id: string
          created_at: string
          id: string
          key: string
          label: string
          patient_id: string
          value: number | null
        }
        Insert: {
          checkin_id: string
          created_at?: string
          id?: string
          key: string
          label: string
          patient_id: string
          value?: number | null
        }
        Update: {
          checkin_id?: string
          created_at?: string
          id?: string
          key?: string
          label?: string
          patient_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "journey_checkin_scores_checkin_id_fkey"
            columns: ["checkin_id"]
            isOneToOne: false
            referencedRelation: "journey_checkins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journey_checkin_scores_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_checkins: {
        Row: {
          answered_at: string | null
          answers: Json
          created_at: string
          cycle_no: number
          due_on: string
          id: string
          patient_id: string
          status: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          answered_at?: string | null
          answers?: Json
          created_at?: string
          cycle_no?: number
          due_on?: string
          id?: string
          patient_id: string
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          answered_at?: string | null
          answers?: Json
          created_at?: string
          cycle_no?: number
          due_on?: string
          id?: string
          patient_id?: string
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_checkins_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journey_checkins_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      lumbar_plan_steps: {
        Row: {
          created_at: string
          done_at: string | null
          due_date: string
          id: string
          instruments: string[]
          kind: string
          label: string
          notes: string | null
          patient_id: string
          plan_id: string
          requires_opme: boolean
          session_no: number | null
          sort: number
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          done_at?: string | null
          due_date: string
          id?: string
          instruments?: string[]
          kind: string
          label: string
          notes?: string | null
          patient_id: string
          plan_id: string
          requires_opme?: boolean
          session_no?: number | null
          sort?: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_date?: string
          id?: string
          instruments?: string[]
          kind?: string
          label?: string
          notes?: string | null
          patient_id?: string
          plan_id?: string
          requires_opme?: boolean
          session_no?: number | null
          sort?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumbar_plan_steps_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lumbar_plan_steps_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lumbar_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      lumbar_plans: {
        Row: {
          block_threshold: number
          created_at: string
          created_by: string | null
          id: string
          package_code: string
          package_id: string | null
          package_name: string
          patient_id: string
          session1_date: string
          status: string
          therapies_total: number
          updated_at: string
        }
        Insert: {
          block_threshold?: number
          created_at?: string
          created_by?: string | null
          id?: string
          package_code: string
          package_id?: string | null
          package_name: string
          patient_id: string
          session1_date: string
          status?: string
          therapies_total?: number
          updated_at?: string
        }
        Update: {
          block_threshold?: number
          created_at?: string
          created_by?: string | null
          id?: string
          package_code?: string
          package_id?: string | null
          package_name?: string
          patient_id?: string
          session1_date?: string
          status?: string
          therapies_total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumbar_plans_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "treatment_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lumbar_plans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          title: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_goals: {
        Row: {
          consult_goal: number
          created_at: string
          created_by: string | null
          id: string
          ideal_conversion: number
          indication_rate: number
          min_conversion: number
          month: string
          notes: string | null
          revenue_goal_cents: number
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          consult_goal?: number
          created_at?: string
          created_by?: string | null
          id?: string
          ideal_conversion?: number
          indication_rate?: number
          min_conversion?: number
          month: string
          notes?: string | null
          revenue_goal_cents?: number
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          consult_goal?: number
          created_at?: string
          created_by?: string | null
          id?: string
          ideal_conversion?: number
          indication_rate?: number
          min_conversion?: number
          month?: string
          notes?: string | null
          revenue_goal_cents?: number
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_goals_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      muscular_assessments: {
        Row: {
          age: number | null
          ai_audit: Json | null
          appendicular_muscle_kg: number | null
          approved_at: string | null
          approved_by: string | null
          approved_label: string | null
          assessed_on: string
          assessor_label: string | null
          assessor_notes: string | null
          bal_closed_l: number | null
          bal_closed_r: number | null
          bal_l1: number | null
          bal_l2: number | null
          bal_l3: number | null
          bal_not_done: boolean
          bal_not_done_reason: string | null
          bal_notes: string | null
          bal_r1: number | null
          bal_r2: number | null
          bal_r3: number | null
          bmr_kcal: number | null
          classifications: Json | null
          created_at: string
          created_by: string | null
          device_model: string | null
          device_refs: Json
          dominant_hand: string | null
          edited_report_json: Json | null
          evolution: Json | null
          fat_mass_kg: number | null
          fat_pct: number | null
          gait_aid: string | null
          gait_not_done: boolean
          gait_not_done_reason: string | null
          gait_notes: string | null
          gait_pain: number | null
          gait_t1_s: number | null
          gait_t2_s: number | null
          goals: Json | null
          grip_left_kgf: number | null
          grip_right_kgf: number | null
          height_cm: number | null
          hexagon_scores: Json | null
          hydration_index: number | null
          id: string
          lean_mass_kg: number | null
          lean_mass_pct: number | null
          main_complaint: string | null
          muscle_fat_ratio: number | null
          muscle_mass_kg: number | null
          muscle_mass_pct: number | null
          normative_version: string | null
          pain_during_test: number | null
          pain_eva: number | null
          patient_id: string
          phase_angle: number | null
          report_json: Json | null
          sent_at: string | null
          sex: string | null
          status: string
          sts5_seconds: number | null
          sts5_with_support: boolean
          tug_seconds: number | null
          updated_at: string
          walking_aid: boolean
          water_extra_l: number | null
          water_intra_l: number | null
          water_lean_pct: number | null
          water_total_l: number | null
          weight_kg: number | null
        }
        Insert: {
          age?: number | null
          ai_audit?: Json | null
          appendicular_muscle_kg?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          assessed_on?: string
          assessor_label?: string | null
          assessor_notes?: string | null
          bal_closed_l?: number | null
          bal_closed_r?: number | null
          bal_l1?: number | null
          bal_l2?: number | null
          bal_l3?: number | null
          bal_not_done?: boolean
          bal_not_done_reason?: string | null
          bal_notes?: string | null
          bal_r1?: number | null
          bal_r2?: number | null
          bal_r3?: number | null
          bmr_kcal?: number | null
          classifications?: Json | null
          created_at?: string
          created_by?: string | null
          device_model?: string | null
          device_refs?: Json
          dominant_hand?: string | null
          edited_report_json?: Json | null
          evolution?: Json | null
          fat_mass_kg?: number | null
          fat_pct?: number | null
          gait_aid?: string | null
          gait_not_done?: boolean
          gait_not_done_reason?: string | null
          gait_notes?: string | null
          gait_pain?: number | null
          gait_t1_s?: number | null
          gait_t2_s?: number | null
          goals?: Json | null
          grip_left_kgf?: number | null
          grip_right_kgf?: number | null
          height_cm?: number | null
          hexagon_scores?: Json | null
          hydration_index?: number | null
          id?: string
          lean_mass_kg?: number | null
          lean_mass_pct?: number | null
          main_complaint?: string | null
          muscle_fat_ratio?: number | null
          muscle_mass_kg?: number | null
          muscle_mass_pct?: number | null
          normative_version?: string | null
          pain_during_test?: number | null
          pain_eva?: number | null
          patient_id: string
          phase_angle?: number | null
          report_json?: Json | null
          sent_at?: string | null
          sex?: string | null
          status?: string
          sts5_seconds?: number | null
          sts5_with_support?: boolean
          tug_seconds?: number | null
          updated_at?: string
          walking_aid?: boolean
          water_extra_l?: number | null
          water_intra_l?: number | null
          water_lean_pct?: number | null
          water_total_l?: number | null
          weight_kg?: number | null
        }
        Update: {
          age?: number | null
          ai_audit?: Json | null
          appendicular_muscle_kg?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          assessed_on?: string
          assessor_label?: string | null
          assessor_notes?: string | null
          bal_closed_l?: number | null
          bal_closed_r?: number | null
          bal_l1?: number | null
          bal_l2?: number | null
          bal_l3?: number | null
          bal_not_done?: boolean
          bal_not_done_reason?: string | null
          bal_notes?: string | null
          bal_r1?: number | null
          bal_r2?: number | null
          bal_r3?: number | null
          bmr_kcal?: number | null
          classifications?: Json | null
          created_at?: string
          created_by?: string | null
          device_model?: string | null
          device_refs?: Json
          dominant_hand?: string | null
          edited_report_json?: Json | null
          evolution?: Json | null
          fat_mass_kg?: number | null
          fat_pct?: number | null
          gait_aid?: string | null
          gait_not_done?: boolean
          gait_not_done_reason?: string | null
          gait_notes?: string | null
          gait_pain?: number | null
          gait_t1_s?: number | null
          gait_t2_s?: number | null
          goals?: Json | null
          grip_left_kgf?: number | null
          grip_right_kgf?: number | null
          height_cm?: number | null
          hexagon_scores?: Json | null
          hydration_index?: number | null
          id?: string
          lean_mass_kg?: number | null
          lean_mass_pct?: number | null
          main_complaint?: string | null
          muscle_fat_ratio?: number | null
          muscle_mass_kg?: number | null
          muscle_mass_pct?: number | null
          normative_version?: string | null
          pain_during_test?: number | null
          pain_eva?: number | null
          patient_id?: string
          phase_angle?: number | null
          report_json?: Json | null
          sent_at?: string | null
          sex?: string | null
          status?: string
          sts5_seconds?: number | null
          sts5_with_support?: boolean
          tug_seconds?: number | null
          updated_at?: string
          walking_aid?: boolean
          water_extra_l?: number | null
          water_intra_l?: number | null
          water_lean_pct?: number | null
          water_total_l?: number | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "muscular_assessments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      normative_refs: {
        Row: {
          age_max: number
          age_min: number
          created_at: string
          cutoff: number
          direction: string
          id: string
          needs_review: boolean
          reference: number
          sex: string | null
          source: string | null
          test: string
          unit: string
          updated_at: string
        }
        Insert: {
          age_max?: number
          age_min?: number
          created_at?: string
          cutoff: number
          direction: string
          id?: string
          needs_review?: boolean
          reference: number
          sex?: string | null
          source?: string | null
          test: string
          unit: string
          updated_at?: string
        }
        Update: {
          age_max?: number
          age_min?: number
          created_at?: string
          cutoff?: number
          direction?: string
          id?: string
          needs_review?: boolean
          reference?: number
          sex?: string | null
          source?: string | null
          test?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      opme_requests: {
        Row: {
          authorized_at: string | null
          created_at: string
          delivered_at: string | null
          id: string
          items: string | null
          notes: string | null
          owner_id: string | null
          package_name: string | null
          patient_id: string
          payer: string
          plan_id: string | null
          requested_at: string | null
          status: string
          supplier: string | null
          updated_at: string
        }
        Insert: {
          authorized_at?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          items?: string | null
          notes?: string | null
          owner_id?: string | null
          package_name?: string | null
          patient_id: string
          payer?: string
          plan_id?: string | null
          requested_at?: string | null
          status?: string
          supplier?: string | null
          updated_at?: string
        }
        Update: {
          authorized_at?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          items?: string | null
          notes?: string | null
          owner_id?: string | null
          package_name?: string | null
          patient_id?: string
          payer?: string
          plan_id?: string | null
          requested_at?: string | null
          status?: string
          supplier?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opme_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opme_requests_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lumbar_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      package_sales: {
        Row: {
          ai_draft: string | null
          ai_review_notes: string | null
          ai_review_status: string
          ai_reviewed_at: string | null
          approved_at: string | null
          approved_by: string | null
          closed_at: string | null
          closed_value_cents: number | null
          created_at: string
          created_by: string | null
          doctor_approved: boolean
          follow_up_date: string | null
          id: string
          loss_notes: string | null
          loss_reason: string | null
          notes: string | null
          objection: string | null
          package_id: string | null
          package_name: string
          patient_guide: string | null
          patient_guide_at: string | null
          patient_id: string
          payment_terms: string | null
          price_cents: number | null
          seller_id: string | null
          seller_label: string | null
          sent_to_commercial_at: string | null
          sent_to_patient_at: string | null
          status: Database["public"]["Enums"]["package_sale_status"]
          updated_at: string
        }
        Insert: {
          ai_draft?: string | null
          ai_review_notes?: string | null
          ai_review_status?: string
          ai_reviewed_at?: string | null
          approved_at?: string | null
          approved_by?: string | null
          closed_at?: string | null
          closed_value_cents?: number | null
          created_at?: string
          created_by?: string | null
          doctor_approved?: boolean
          follow_up_date?: string | null
          id?: string
          loss_notes?: string | null
          loss_reason?: string | null
          notes?: string | null
          objection?: string | null
          package_id?: string | null
          package_name: string
          patient_guide?: string | null
          patient_guide_at?: string | null
          patient_id: string
          payment_terms?: string | null
          price_cents?: number | null
          seller_id?: string | null
          seller_label?: string | null
          sent_to_commercial_at?: string | null
          sent_to_patient_at?: string | null
          status?: Database["public"]["Enums"]["package_sale_status"]
          updated_at?: string
        }
        Update: {
          ai_draft?: string | null
          ai_review_notes?: string | null
          ai_review_status?: string
          ai_reviewed_at?: string | null
          approved_at?: string | null
          approved_by?: string | null
          closed_at?: string | null
          closed_value_cents?: number | null
          created_at?: string
          created_by?: string | null
          doctor_approved?: boolean
          follow_up_date?: string | null
          id?: string
          loss_notes?: string | null
          loss_reason?: string | null
          notes?: string | null
          objection?: string | null
          package_id?: string | null
          package_name?: string
          patient_guide?: string | null
          patient_guide_at?: string | null
          patient_id?: string
          payment_terms?: string | null
          price_cents?: number | null
          seller_id?: string | null
          seller_label?: string | null
          sent_to_commercial_at?: string | null
          sent_to_patient_at?: string | null
          status?: Database["public"]["Enums"]["package_sale_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_sales_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "treatment_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_sales_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_accounts: {
        Row: {
          created_at: string
          patient_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          patient_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          patient_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_accounts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_consents: {
        Row: {
          created_at: string
          created_by: string | null
          document_ref: string | null
          granted_on: string
          id: string
          method: string
          notes: string | null
          patient_id: string
          purposes: string[]
          revoke_reason: string | null
          revoked_on: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          document_ref?: string | null
          granted_on?: string
          id?: string
          method: string
          notes?: string | null
          patient_id: string
          purposes?: string[]
          revoke_reason?: string | null
          revoked_on?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          document_ref?: string | null
          granted_on?: string
          id?: string
          method?: string
          notes?: string | null
          patient_id?: string
          purposes?: string[]
          revoke_reason?: string | null
          revoked_on?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_consents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          alt_phone: string | null
          auto_send_blocked: boolean
          birth_date: string | null
          care_preference: string | null
          city: string | null
          close_propensity: boolean | null
          consult_date: string
          consult_reasoning: string | null
          consult_transcript: string | null
          cpap_adherent: boolean
          created_at: string
          created_by: string | null
          critical_alert: string | null
          critical_alert_at: string | null
          current_medications: string | null
          decision_notes: string | null
          decisions_at: string | null
          doctor_name: string | null
          email: string | null
          external_record_id: string | null
          financial_capacity: string | null
          full_name: string
          headache_baseline_waived: boolean
          headache_bni: number | null
          headache_conduct: string | null
          headache_conduct_at: string | null
          headache_diary_time: string
          headache_diary_token: string | null
          headache_gate: string | null
          headache_ichd3: string | null
          headache_meds: Json
          headache_phenotypes: string[]
          hipervigilante: boolean
          id: string
          journey_paused: boolean
          journey_started_at: string | null
          journey_token: string | null
          lab_checklist: Json
          main_condition: string | null
          main_goal: string | null
          next_step: string | null
          next_step_due: string | null
          notes: string | null
          occupation: string | null
          operational_summary: string | null
          opioid_meds: Json
          owner_id: string | null
          pain_urgent: boolean | null
          payment_type: Database["public"]["Enums"]["payment_type"] | null
          phone: string | null
          portal_invite_code: string | null
          premium_wearable: boolean
          procedure_suggested: boolean | null
          psg_iah: number | null
          psg_iah_residual: number | null
          source: Database["public"]["Enums"]["patient_source"] | null
          stage: Database["public"]["Enums"]["patient_stage"]
          unit_id: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          alt_phone?: string | null
          auto_send_blocked?: boolean
          birth_date?: string | null
          care_preference?: string | null
          city?: string | null
          close_propensity?: boolean | null
          consult_date?: string
          consult_reasoning?: string | null
          consult_transcript?: string | null
          cpap_adherent?: boolean
          created_at?: string
          created_by?: string | null
          critical_alert?: string | null
          critical_alert_at?: string | null
          current_medications?: string | null
          decision_notes?: string | null
          decisions_at?: string | null
          doctor_name?: string | null
          email?: string | null
          external_record_id?: string | null
          financial_capacity?: string | null
          full_name: string
          headache_baseline_waived?: boolean
          headache_bni?: number | null
          headache_conduct?: string | null
          headache_conduct_at?: string | null
          headache_diary_time?: string
          headache_diary_token?: string | null
          headache_gate?: string | null
          headache_ichd3?: string | null
          headache_meds?: Json
          headache_phenotypes?: string[]
          hipervigilante?: boolean
          id?: string
          journey_paused?: boolean
          journey_started_at?: string | null
          journey_token?: string | null
          lab_checklist?: Json
          main_condition?: string | null
          main_goal?: string | null
          next_step?: string | null
          next_step_due?: string | null
          notes?: string | null
          occupation?: string | null
          operational_summary?: string | null
          opioid_meds?: Json
          owner_id?: string | null
          pain_urgent?: boolean | null
          payment_type?: Database["public"]["Enums"]["payment_type"] | null
          phone?: string | null
          portal_invite_code?: string | null
          premium_wearable?: boolean
          procedure_suggested?: boolean | null
          psg_iah?: number | null
          psg_iah_residual?: number | null
          source?: Database["public"]["Enums"]["patient_source"] | null
          stage?: Database["public"]["Enums"]["patient_stage"]
          unit_id?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          alt_phone?: string | null
          auto_send_blocked?: boolean
          birth_date?: string | null
          care_preference?: string | null
          city?: string | null
          close_propensity?: boolean | null
          consult_date?: string
          consult_reasoning?: string | null
          consult_transcript?: string | null
          cpap_adherent?: boolean
          created_at?: string
          created_by?: string | null
          critical_alert?: string | null
          critical_alert_at?: string | null
          current_medications?: string | null
          decision_notes?: string | null
          decisions_at?: string | null
          doctor_name?: string | null
          email?: string | null
          external_record_id?: string | null
          financial_capacity?: string | null
          full_name?: string
          headache_baseline_waived?: boolean
          headache_bni?: number | null
          headache_conduct?: string | null
          headache_conduct_at?: string | null
          headache_diary_time?: string
          headache_diary_token?: string | null
          headache_gate?: string | null
          headache_ichd3?: string | null
          headache_meds?: Json
          headache_phenotypes?: string[]
          hipervigilante?: boolean
          id?: string
          journey_paused?: boolean
          journey_started_at?: string | null
          journey_token?: string | null
          lab_checklist?: Json
          main_condition?: string | null
          main_goal?: string | null
          next_step?: string | null
          next_step_due?: string | null
          notes?: string | null
          occupation?: string | null
          operational_summary?: string | null
          opioid_meds?: Json
          owner_id?: string | null
          pain_urgent?: boolean | null
          payment_type?: Database["public"]["Enums"]["payment_type"] | null
          phone?: string | null
          portal_invite_code?: string | null
          premium_wearable?: boolean
          procedure_suggested?: boolean | null
          psg_iah?: number | null
          psg_iah_residual?: number | null
          source?: Database["public"]["Enums"]["patient_source"] | null
          stage?: Database["public"]["Enums"]["patient_stage"]
          unit_id?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          id: string
          installment_no: number
          installments_total: number
          method: string | null
          notes: string | null
          paid_at: string | null
          patient_id: string
          receipt: string | null
          sale_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          id?: string
          installment_no?: number
          installments_total?: number
          method?: string | null
          notes?: string | null
          paid_at?: string | null
          patient_id: string
          receipt?: string | null
          sale_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          id?: string
          installment_no?: number
          installments_total?: number
          method?: string | null
          notes?: string | null
          paid_at?: string | null
          patient_id?: string
          receipt?: string | null
          sale_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "package_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          job_title: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          job_title?: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          job_title?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      psfs_activities: {
        Row: {
          activity: string
          created_at: string
          created_by: string | null
          id: string
          patient_id: string
          position: number
          questionnaire_id: string
          score: number | null
          updated_at: string
        }
        Insert: {
          activity?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id: string
          position: number
          questionnaire_id: string
          score?: number | null
          updated_at?: string
        }
        Update: {
          activity?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id?: string
          position?: number
          questionnaire_id?: string
          score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "psfs_activities_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "psfs_activities_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaires"
            referencedColumns: ["id"]
          },
        ]
      }
      questionnaire_instruments: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          intro: string | null
          items: Json
          licenca: string
          name: string
          panel: string
          permissao_arquivo: string | null
          scoring: Json
          sort_order: number
          substituto: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          intro?: string | null
          items?: Json
          licenca?: string
          name: string
          panel?: string
          permissao_arquivo?: string | null
          scoring?: Json
          sort_order?: number
          substituto?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          intro?: string | null
          items?: Json
          licenca?: string
          name?: string
          panel?: string
          permissao_arquivo?: string | null
          scoring?: Json
          sort_order?: number
          substituto?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      questionnaire_responses: {
        Row: {
          created_at: string
          id: string
          link_id: string | null
          patient_id: string
          payload: Json
          questionnaire_id: string | null
          questionnaire_name: string
          score: number | null
          source: string
          submitted_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          link_id?: string | null
          patient_id: string
          payload?: Json
          questionnaire_id?: string | null
          questionnaire_name: string
          score?: number | null
          source?: string
          submitted_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          link_id?: string | null
          patient_id?: string
          payload?: Json
          questionnaire_id?: string | null
          questionnaire_name?: string
          score?: number | null
          source?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaire_responses_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "screening_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaire_responses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaire_responses_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaires"
            referencedColumns: ["id"]
          },
        ]
      }
      questionnaires: {
        Row: {
          assignee_id: string | null
          assignee_label: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          expected_result: string | null
          external_system: string | null
          frequency: string | null
          guidance: string | null
          id: string
          is_custom: boolean
          name: string
          needs_doctor_review: boolean
          panel: string
          patient_id: string
          pgic_score: number | null
          result_file_path: string | null
          result_link: string | null
          review_task_id: string | null
          status: Database["public"]["Enums"]["questionnaire_status"]
          task_id: string | null
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          assignee_label?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          expected_result?: string | null
          external_system?: string | null
          frequency?: string | null
          guidance?: string | null
          id?: string
          is_custom?: boolean
          name: string
          needs_doctor_review?: boolean
          panel?: string
          patient_id: string
          pgic_score?: number | null
          result_file_path?: string | null
          result_link?: string | null
          review_task_id?: string | null
          status?: Database["public"]["Enums"]["questionnaire_status"]
          task_id?: string | null
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          assignee_label?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          expected_result?: string | null
          external_system?: string | null
          frequency?: string | null
          guidance?: string | null
          id?: string
          is_custom?: boolean
          name?: string
          needs_doctor_review?: boolean
          panel?: string
          patient_id?: string
          pgic_score?: number | null
          result_file_path?: string | null
          result_link?: string | null
          review_task_id?: string | null
          status?: Database["public"]["Enums"]["questionnaire_status"]
          task_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaires_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaires_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaires_review_task_id_fkey"
            columns: ["review_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaires_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      screening_links: {
        Row: {
          answered_at: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          items: Json
          lead_id: string | null
          patient_id: string | null
          patient_name: string
          questionnaire_id: string | null
          questionnaire_name: string
          token: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          answered_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          items?: Json
          lead_id?: string | null
          patient_id?: string | null
          patient_name: string
          questionnaire_id?: string | null
          questionnaire_name: string
          token: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          items?: Json
          lead_id?: string | null
          patient_id?: string | null
          patient_name?: string
          questionnaire_id?: string | null
          questionnaire_name?: string
          token?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "screening_links_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_links_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_links_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_links_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      screening_reminders: {
        Row: {
          created_at: string
          id: string
          item_id: string
          item_kind: string
          message: string | null
          patient_id: string
          sent_on: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          item_kind: string
          message?: string | null
          patient_id: string
          sent_on?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          item_kind?: string
          message?: string | null
          patient_id?: string
          sent_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "screening_reminders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      sleep_axis_anchors: {
        Row: {
          axis: string
          cutoff: number
          direction: string
          floor_value: number
          needs_review: boolean
          reference: number
          reference_max: number | null
          unit: string
          updated_at: string
        }
        Insert: {
          axis: string
          cutoff: number
          direction: string
          floor_value: number
          needs_review?: boolean
          reference: number
          reference_max?: number | null
          unit: string
          updated_at?: string
        }
        Update: {
          axis?: string
          cutoff?: number
          direction?: string
          floor_value?: number
          needs_review?: boolean
          reference?: number
          reference_max?: number | null
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      sleep_diary_entries: {
        Row: {
          awakenings: number | null
          bed_time: string | null
          created_at: string
          created_by: string | null
          entry_date: string
          id: string
          latency_min: number | null
          naps_min: number | null
          notes: string | null
          out_of_bed_time: string | null
          pain_bed: number | null
          pain_wake: number | null
          patient_id: string
          quality: number | null
          questionnaire_id: string
          sleep_time: string | null
          updated_at: string
          used_sleep_med: boolean | null
          wake_time: string | null
          waso_min: number | null
        }
        Insert: {
          awakenings?: number | null
          bed_time?: string | null
          created_at?: string
          created_by?: string | null
          entry_date: string
          id?: string
          latency_min?: number | null
          naps_min?: number | null
          notes?: string | null
          out_of_bed_time?: string | null
          pain_bed?: number | null
          pain_wake?: number | null
          patient_id: string
          quality?: number | null
          questionnaire_id: string
          sleep_time?: string | null
          updated_at?: string
          used_sleep_med?: boolean | null
          wake_time?: string | null
          waso_min?: number | null
        }
        Update: {
          awakenings?: number | null
          bed_time?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          latency_min?: number | null
          naps_min?: number | null
          notes?: string | null
          out_of_bed_time?: string | null
          pain_bed?: number | null
          pain_wake?: number | null
          patient_id?: string
          quality?: number | null
          questionnaire_id?: string
          sleep_time?: string | null
          updated_at?: string
          used_sleep_med?: boolean | null
          wake_time?: string | null
          waso_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sleep_diary_entries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sleep_diary_entries_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaires"
            referencedColumns: ["id"]
          },
        ]
      }
      sleep_reports: {
        Row: {
          approval_reasons: string[]
          approved_at: string | null
          approved_by: string | null
          approved_label: string | null
          conduta: string[]
          created_at: string
          created_by: string | null
          doctor_summary: string | null
          edited_md: string | null
          id: string
          kind: string
          needs_approval: boolean
          patient_id: string
          patient_md: string | null
          payload: Json
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approval_reasons?: string[]
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          conduta?: string[]
          created_at?: string
          created_by?: string | null
          doctor_summary?: string | null
          edited_md?: string | null
          id?: string
          kind: string
          needs_approval?: boolean
          patient_id: string
          patient_md?: string | null
          payload?: Json
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approval_reasons?: string[]
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          conduta?: string[]
          created_at?: string
          created_by?: string | null
          doctor_summary?: string | null
          edited_md?: string | null
          id?: string
          kind?: string
          needs_approval?: boolean
          patient_id?: string
          patient_md?: string | null
          payload?: Json
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sleep_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      spine_reports: {
        Row: {
          approval_reasons: string[]
          approved_at: string | null
          approved_by: string | null
          approved_label: string | null
          created_at: string
          created_by: string | null
          doctor_summary: string | null
          edited_md: string | null
          id: string
          kind: string
          needs_approval: boolean
          patient_id: string
          patient_md: string | null
          payload: Json
          plan_id: string | null
          region: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approval_reasons?: string[]
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          created_at?: string
          created_by?: string | null
          doctor_summary?: string | null
          edited_md?: string | null
          id?: string
          kind: string
          needs_approval?: boolean
          patient_id: string
          patient_md?: string | null
          payload?: Json
          plan_id?: string | null
          region?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approval_reasons?: string[]
          approved_at?: string | null
          approved_by?: string | null
          approved_label?: string | null
          created_at?: string
          created_by?: string | null
          doctor_summary?: string | null
          edited_md?: string | null
          id?: string
          kind?: string
          needs_approval?: boolean
          patient_id?: string
          patient_md?: string | null
          payload?: Json
          plan_id?: string | null
          region?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spine_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spine_reports_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lumbar_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      standard_costs: {
        Row: {
          id: string
          key: string
          label: string
          match_terms: string[]
          sort_order: number
          unit_cost_cents: number
          updated_at: string
        }
        Insert: {
          id?: string
          key: string
          label: string
          match_terms?: string[]
          sort_order?: number
          unit_cost_cents?: number
          updated_at?: string
        }
        Update: {
          id?: string
          key?: string
          label?: string
          match_terms?: string[]
          sort_order?: number
          unit_cost_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      stock_items: {
        Row: {
          active: boolean
          category: string
          created_at: string
          created_by: string | null
          expires_on: string | null
          id: string
          measure: string
          min_quantity: number
          name: string
          notes: string | null
          quantity: number
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          measure?: string
          min_quantity?: number
          name: string
          notes?: string | null
          quantity?: number
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          measure?: string
          min_quantity?: number
          name?: string
          notes?: string | null
          quantity?: number
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          kind: string
          patient_id: string | null
          quantity: number
          reason: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          kind?: string
          patient_id?: string | null
          quantity: number
          reason?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          kind?: string
          patient_id?: string | null
          quantity?: number
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      task_type_configs: {
        Row: {
          active: boolean
          created_at: string
          default_days: number
          id: string
          label: string
          type: Database["public"]["Enums"]["task_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          default_days?: number
          id?: string
          label: string
          type: Database["public"]["Enums"]["task_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          default_days?: number
          id?: string
          label?: string
          type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assignee_id: string | null
          assignee_label: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          depends_on_task_id: string | null
          details: string | null
          due_date: string | null
          expected_result: string | null
          id: string
          needs_doctor_review: boolean
          next_step: string | null
          observation: string | null
          patient_id: string
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          type: Database["public"]["Enums"]["task_type"]
          updated_at: string
          waiting_on: string | null
        }
        Insert: {
          assignee_id?: string | null
          assignee_label?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          depends_on_task_id?: string | null
          details?: string | null
          due_date?: string | null
          expected_result?: string | null
          id?: string
          needs_doctor_review?: boolean
          next_step?: string | null
          observation?: string | null
          patient_id: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
          waiting_on?: string | null
        }
        Update: {
          assignee_id?: string | null
          assignee_label?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          depends_on_task_id?: string | null
          details?: string | null
          due_date?: string | null
          expected_result?: string | null
          id?: string
          needs_doctor_review?: boolean
          next_step?: string | null
          observation?: string | null
          patient_id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
          waiting_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_depends_on_task_id_fkey"
            columns: ["depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      therapy_partners: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          phone: string | null
          unit_id: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          phone?: string | null
          unit_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "therapy_partners_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      therapy_sessions: {
        Row: {
          attended: boolean | null
          created_at: string
          created_by: string | null
          id: string
          location: string
          notes: string | null
          partner_id: string | null
          patient_id: string
          plan_id: string
          session_date: string
          status: string
        }
        Insert: {
          attended?: boolean | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string
          notes?: string | null
          partner_id?: string | null
          patient_id: string
          plan_id: string
          session_date: string
          status?: string
        }
        Update: {
          attended?: boolean | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string
          notes?: string | null
          partner_id?: string | null
          patient_id?: string
          plan_id?: string
          session_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "therapy_sessions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "therapy_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "therapy_sessions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "therapy_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lumbar_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_packages: {
        Row: {
          active: boolean
          blocks_count: number
          blocks_description: string | null
          card_share: number
          category: string
          commission_rate: number
          components: Json
          created_at: string
          credit_cost_cents: number
          credits: number
          doctor_commission_rate: number
          duration_weeks: number | null
          extra_cost_cents: number
          family: string
          id: string
          includes: string | null
          installments: number
          is_premium: boolean
          name: string
          notes: string | null
          operational_hours: number
          price_cents: number | null
          revision_cost_cents: number
          revisions: number
          sales_note: string | null
          sort_order: number
          summary: string | null
          target_margin: number
          therapy_commission_rate: number
          therapy_sessions: number
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          blocks_count?: number
          blocks_description?: string | null
          card_share?: number
          category?: string
          commission_rate?: number
          components?: Json
          created_at?: string
          credit_cost_cents?: number
          credits?: number
          doctor_commission_rate?: number
          duration_weeks?: number | null
          extra_cost_cents?: number
          family?: string
          id?: string
          includes?: string | null
          installments?: number
          is_premium?: boolean
          name: string
          notes?: string | null
          operational_hours?: number
          price_cents?: number | null
          revision_cost_cents?: number
          revisions?: number
          sales_note?: string | null
          sort_order?: number
          summary?: string | null
          target_margin?: number
          therapy_commission_rate?: number
          therapy_sessions?: number
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          blocks_count?: number
          blocks_description?: string | null
          card_share?: number
          category?: string
          commission_rate?: number
          components?: Json
          created_at?: string
          credit_cost_cents?: number
          credits?: number
          doctor_commission_rate?: number
          duration_weeks?: number | null
          extra_cost_cents?: number
          family?: string
          id?: string
          includes?: string | null
          installments?: number
          is_premium?: boolean
          name?: string
          notes?: string | null
          operational_hours?: number
          price_cents?: number | null
          revision_cost_cents?: number
          revisions?: number
          sales_note?: string | null
          sort_order?: number
          summary?: string | null
          target_margin?: number
          therapy_commission_rate?: number
          therapy_sessions?: number
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_packages_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_units: {
        Row: {
          created_at: string
          id: string
          unit_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          unit_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          unit_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
        ]
      }
      wearable_connections: {
        Row: {
          aggregator: string | null
          auth_expires_at: string | null
          auth_url: string | null
          brand: string
          connected_at: string | null
          created_at: string
          created_by: string | null
          disconnected_at: string | null
          external_user_id: string | null
          id: string
          last_error: string | null
          last_sync_at: string | null
          manual_only: boolean
          notes: string | null
          patient_id: string
          status: string
          updated_at: string
        }
        Insert: {
          aggregator?: string | null
          auth_expires_at?: string | null
          auth_url?: string | null
          brand: string
          connected_at?: string | null
          created_at?: string
          created_by?: string | null
          disconnected_at?: string | null
          external_user_id?: string | null
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          manual_only?: boolean
          notes?: string | null
          patient_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          aggregator?: string | null
          auth_expires_at?: string | null
          auth_url?: string | null
          brand?: string
          connected_at?: string | null
          created_at?: string
          created_by?: string | null
          disconnected_at?: string | null
          external_user_id?: string | null
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          manual_only?: boolean
          notes?: string | null
          patient_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wearable_connections_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      wearable_sleep_nights: {
        Row: {
          avg_heart_rate: number | null
          awake_minutes: number | null
          awakenings: number | null
          connection_id: string | null
          created_at: string
          created_by: string | null
          deep_minutes: number | null
          id: string
          latency_minutes: number | null
          light_minutes: number | null
          night_date: string
          patient_id: string
          raw: Json | null
          rem_minutes: number | null
          source: string
          total_minutes: number | null
          updated_at: string
        }
        Insert: {
          avg_heart_rate?: number | null
          awake_minutes?: number | null
          awakenings?: number | null
          connection_id?: string | null
          created_at?: string
          created_by?: string | null
          deep_minutes?: number | null
          id?: string
          latency_minutes?: number | null
          light_minutes?: number | null
          night_date: string
          patient_id: string
          raw?: Json | null
          rem_minutes?: number | null
          source?: string
          total_minutes?: number | null
          updated_at?: string
        }
        Update: {
          avg_heart_rate?: number | null
          awake_minutes?: number | null
          awakenings?: number | null
          connection_id?: string | null
          created_at?: string
          created_by?: string | null
          deep_minutes?: number | null
          id?: string
          latency_minutes?: number | null
          light_minutes?: number | null
          night_date?: string
          patient_id?: string
          raw?: Json | null
          rem_minutes?: number | null
          source?: string
          total_minutes?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wearable_sleep_nights_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "wearable_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wearable_sleep_nights_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_digest_log: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          recipient: string
          scope: string
          status: string
          week_start: string
        }
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          recipient: string
          scope: string
          status?: string
          week_start: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          recipient?: string
          scope?: string
          status?: string
          week_start?: string
        }
        Relationships: []
      }
      weekly_digest_settings: {
        Row: {
          created_at: string
          email: string
          enabled: boolean
          id: string
          scope: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          enabled?: boolean
          id?: string
          scope?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          enabled?: boolean
          id?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_patient: { Args: { _patient_id: string }; Returns: boolean }
      can_access_unit: { Args: { _unit_id: string }; Returns: boolean }
      commercial_package_sales: {
        Args: never
        Returns: {
          closed_at: string
          closed_value_cents: number
          created_at: string
          doctor_approved: boolean
          follow_up_date: string
          id: string
          loss_notes: string
          loss_reason: string
          objection: string
          package_id: string
          package_name: string
          patient_id: string
          payment_terms: string
          price_cents: number
          seller_id: string
          seller_label: string
          sent_to_commercial_at: string
          sent_to_patient_at: string
          status: Database["public"]["Enums"]["package_sale_status"]
          updated_at: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_clinical_reader: { Args: { _user_id: string }; Returns: boolean }
      is_commercial_reader: { Args: { _user_id: string }; Returns: boolean }
      is_crm_only: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_supervisor: { Args: { _user_id: string }; Returns: boolean }
      user_is_unit_restricted: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "medico"
        | "enfermeira"
        | "secretaria"
        | "consultor"
        | "admin"
        | "comercial"
        | "atendimento"
      cost_kind: "marketing" | "fixo" | "equipamento"
      crm_lead_status:
        | "novo"
        | "em_contato"
        | "agendado"
        | "triagem_em_andamento"
        | "compareceu"
        | "faltou"
        | "procedimento_indicado"
        | "procedimento_fechado"
        | "procedimento_realizado"
        | "em_acompanhamento"
        | "perdido"
        | "sem_resposta"
      functional_test_status:
        | "solicitado"
        | "agendado"
        | "realizado"
        | "resultado_registrado"
        | "encaminhado_medico"
        | "revisado"
        | "cancelado"
      lead_source: "google" | "instagram" | "indicacao" | "outros"
      package_sale_status:
        | "rascunho"
        | "proposta"
        | "negociacao"
        | "aceito"
        | "adiado"
        | "recusado"
        | "aprovada_medico"
        | "enviada"
        | "fechada"
        | "perdida"
      patient_source:
        | "google"
        | "instagram"
        | "site"
        | "indicacao_paciente"
        | "indicacao_medica"
        | "convenio"
        | "retorno"
        | "outro"
      patient_stage:
        | "pos_consulta"
        | "em_investigacao"
        | "proposta_enviada"
        | "tratamento_iniciado"
        | "em_acompanhamento"
        | "encerrado"
      payer_kind: "particular" | "unimed"
      payment_status: "pendente" | "pago" | "cancelado"
      payment_type: "convenio" | "particular"
      questionnaire_status:
        | "solicitado"
        | "enviado"
        | "em_preenchimento"
        | "concluido"
        | "resultado_recebido"
        | "encaminhado_medico"
        | "revisado"
        | "cancelado"
      task_priority: "baixa" | "media" | "alta" | "imediata"
      task_status:
        | "pendente"
        | "em_andamento"
        | "aguardando_externo"
        | "concluida"
        | "cancelada"
      task_type:
        | "exame"
        | "encaminhamento"
        | "documento"
        | "proposta"
        | "agendamento"
        | "contato"
        | "outro"
        | "questionario"
        | "teste_funcional"
        | "tratamento"
        | "acompanhamento"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "medico",
        "enfermeira",
        "secretaria",
        "consultor",
        "admin",
        "comercial",
        "atendimento",
      ],
      cost_kind: ["marketing", "fixo", "equipamento"],
      crm_lead_status: [
        "novo",
        "em_contato",
        "agendado",
        "triagem_em_andamento",
        "compareceu",
        "faltou",
        "procedimento_indicado",
        "procedimento_fechado",
        "procedimento_realizado",
        "em_acompanhamento",
        "perdido",
        "sem_resposta",
      ],
      functional_test_status: [
        "solicitado",
        "agendado",
        "realizado",
        "resultado_registrado",
        "encaminhado_medico",
        "revisado",
        "cancelado",
      ],
      lead_source: ["google", "instagram", "indicacao", "outros"],
      package_sale_status: [
        "rascunho",
        "proposta",
        "negociacao",
        "aceito",
        "adiado",
        "recusado",
        "aprovada_medico",
        "enviada",
        "fechada",
        "perdida",
      ],
      patient_source: [
        "google",
        "instagram",
        "site",
        "indicacao_paciente",
        "indicacao_medica",
        "convenio",
        "retorno",
        "outro",
      ],
      patient_stage: [
        "pos_consulta",
        "em_investigacao",
        "proposta_enviada",
        "tratamento_iniciado",
        "em_acompanhamento",
        "encerrado",
      ],
      payer_kind: ["particular", "unimed"],
      payment_status: ["pendente", "pago", "cancelado"],
      payment_type: ["convenio", "particular"],
      questionnaire_status: [
        "solicitado",
        "enviado",
        "em_preenchimento",
        "concluido",
        "resultado_recebido",
        "encaminhado_medico",
        "revisado",
        "cancelado",
      ],
      task_priority: ["baixa", "media", "alta", "imediata"],
      task_status: [
        "pendente",
        "em_andamento",
        "aguardando_externo",
        "concluida",
        "cancelada",
      ],
      task_type: [
        "exame",
        "encaminhamento",
        "documento",
        "proposta",
        "agendamento",
        "contato",
        "outro",
        "questionario",
        "teste_funcional",
        "tratamento",
        "acompanhamento",
      ],
    },
  },
} as const
