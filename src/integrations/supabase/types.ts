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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      academic_evaluation_scores: {
        Row: {
          competency_id: string
          evaluation_id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          competency_id: string
          evaluation_id: string
          score: number
        }
        Update: {
          competency_id?: string
          evaluation_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "academic_evaluation_scores_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_evaluation_scores_evaluation_id_fkey"
            columns: ["evaluation_id"]
            isOneToOne: false
            referencedRelation: "academic_evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_evaluations: {
        Row: {
          cycle_id: string
          employee_id: string
          evaluator_employee_id: string
          id: string
          result: number | null
          seed_batch_id: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          employee_id: string
          evaluator_employee_id: string
          id: string
          result?: number | null
          seed_batch_id: string
          submitted_at?: string | null
        }
        Update: {
          cycle_id?: string
          employee_id?: string
          evaluator_employee_id?: string
          id?: string
          result?: number | null
          seed_batch_id?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_evaluations_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "evaluation_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_evaluations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_evaluations_evaluator_employee_id_fkey"
            columns: ["evaluator_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_evaluations_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_notification_receipts: {
        Row: {
          notification_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          notification_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_notification_receipts_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "academic_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_notification_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_notifications: {
        Row: {
          created_at: string
          employee_id: string
          event_code: string
          id: string
          resource_id: string | null
          seed_batch_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          employee_id: string
          event_code: string
          id: string
          resource_id?: string | null
          seed_batch_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          event_code?: string
          id?: string
          resource_id?: string | null
          seed_batch_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_notifications_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_notifications_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      app_sessions: {
        Row: {
          last_activity_at: string
          revoke_reason: string | null
          revoked_at: string | null
          session_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_activity_at?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          session_id: string
          started_at?: string
          user_id: string
        }
        Update: {
          last_activity_at?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          session_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      area_placements: {
        Row: {
          active: boolean
          area_id: string
          id: string
          project_id: string | null
          site_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          area_id: string
          id?: string
          project_id?: string | null
          site_id: string
        }
        Update: {
          active?: boolean
          area_id?: string
          id?: string
          project_id?: string | null
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "area_placements_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "area_placements_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "area_placements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      areas: {
        Row: {
          active: boolean
          code: string
          effective_from: string
          effective_to: string | null
          id: string
          name: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name: string
          synthetic?: boolean
        }
        Update: {
          active?: boolean
          code?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name?: string
          synthetic?: boolean
        }
        Relationships: []
      }
      assignments: {
        Row: {
          employee_id: string
          ends_on: string | null
          manager_user_id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          employee_id: string
          ends_on?: string | null
          manager_user_id: string
          starts_on: string
        }
        Update: {
          employee_id?: string
          ends_on?: string | null
          manager_user_id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_manager_user_id_fkey"
            columns: ["manager_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          category: string
          correlation_id: string
          id: number
          outcome: string
          recorded_at: string
          resource: string
          resource_id: string | null
          severity: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          category?: string
          correlation_id?: string
          id?: never
          outcome: string
          recorded_at?: string
          resource: string
          resource_id?: string | null
          severity?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          category?: string
          correlation_id?: string
          id?: never
          outcome?: string
          recorded_at?: string
          resource?: string
          resource_id?: string | null
          severity?: string
        }
        Relationships: []
      }
      auth_lockouts: {
        Row: {
          failures: number
          identifier_hash: string
          locked_until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failures?: number
          identifier_hash: string
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          failures?: number
          identifier_hash?: string
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      beta_home_layouts: {
        Row: {
          columns_count: number
          revision: number
          role: Database["public"]["Enums"]["alfarh_role"]
          show_facts: boolean
          show_notices: boolean
          show_shortcuts: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          columns_count?: number
          revision?: number
          role: Database["public"]["Enums"]["alfarh_role"]
          show_facts?: boolean
          show_notices?: boolean
          show_shortcuts?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          columns_count?: number
          revision?: number
          role?: Database["public"]["Enums"]["alfarh_role"]
          show_facts?: boolean
          show_notices?: boolean
          show_shortcuts?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beta_home_layouts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_permission_history: {
        Row: {
          actor_id: string
          enabled: boolean
          id: string
          permission_id: string
          reason: string
          recorded_at: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          enabled: boolean
          id?: string
          permission_id: string
          reason: string
          recorded_at?: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        Update: {
          actor_id?: string
          enabled?: boolean
          id?: string
          permission_id?: string
          reason?: string
          recorded_at?: string
          role?: Database["public"]["Enums"]["alfarh_role"]
        }
        Relationships: [
          {
            foreignKeyName: "beta_permission_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beta_permission_history_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_permission_options: {
        Row: {
          label: string
          permission_id: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        ComputedFields: never
        Insert: {
          label: string
          permission_id: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        Update: {
          label?: string
          permission_id?: string
          role?: Database["public"]["Enums"]["alfarh_role"]
        }
        Relationships: [
          {
            foreignKeyName: "beta_permission_options_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      business_decisions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approver_label: string | null
          evidence_reference: string | null
          key: string
          label: string
          module: string
          status: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approver_label?: string | null
          evidence_reference?: string | null
          key: string
          label: string
          module: string
          status?: string
          value?: Json | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approver_label?: string | null
          evidence_reference?: string | null
          key?: string
          label?: string
          module?: string
          status?: string
          value?: Json | null
        }
        Relationships: []
      }
      catalogs: {
        Row: {
          active: boolean
          code: string
          effective_from: string
          effective_to: string | null
          id: string
          kind: string
          label: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          kind: string
          label: string
          synthetic?: boolean
        }
        Update: {
          active?: boolean
          code?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          kind?: string
          label?: string
          synthetic?: boolean
        }
        Relationships: []
      }
      company_assets: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          mime_type: string
          ready: boolean
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          kind: string
          mime_type: string
          ready?: boolean
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          mime_type?: string
          ready?: boolean
          size_bytes?: number
          storage_path?: string
        }
        Relationships: []
      }
      company_config_history: {
        Row: {
          actor_id: string | null
          after_value: NonNullable<Json>
          before_value: Json | null
          id: number
          recorded_at: string
          resource: string
          resource_id: string | null
          revision: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          after_value: NonNullable<Json>
          before_value?: Json | null
          id?: never
          recorded_at?: string
          resource: string
          resource_id?: string | null
          revision: number
        }
        Update: {
          actor_id?: string | null
          after_value?: NonNullable<Json>
          before_value?: Json | null
          id?: never
          recorded_at?: string
          resource?: string
          resource_id?: string | null
          revision?: number
        }
        Relationships: []
      }
      company_projects: {
        Row: {
          active: boolean
          code: string
          effective_from: string
          effective_to: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          address: string | null
          alerts_email: string | null
          app_name: string
          city: string | null
          favicon_id: string | null
          future_domain_restriction: boolean
          future_login_domains: NonNullable<Json>
          id: boolean
          legal_name: string
          logo_id: string | null
          nit: string | null
          recovery_enabled: boolean
          revision: number
          rrhh_user_delegation: boolean
          support_email: string | null
          theme: string
          trade_name: string | null
          updated_at: string
          updated_by: string | null
          website_domain: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          alerts_email?: string | null
          app_name?: string
          city?: string | null
          favicon_id?: string | null
          future_domain_restriction?: boolean
          future_login_domains?: NonNullable<Json>
          id?: boolean
          legal_name?: string
          logo_id?: string | null
          nit?: string | null
          recovery_enabled?: boolean
          revision?: number
          rrhh_user_delegation?: boolean
          support_email?: string | null
          theme?: string
          trade_name?: string | null
          updated_at?: string
          updated_by?: string | null
          website_domain?: string | null
        }
        Update: {
          address?: string | null
          alerts_email?: string | null
          app_name?: string
          city?: string | null
          favicon_id?: string | null
          future_domain_restriction?: boolean
          future_login_domains?: NonNullable<Json>
          id?: boolean
          legal_name?: string
          logo_id?: string | null
          nit?: string | null
          recovery_enabled?: boolean
          revision?: number
          rrhh_user_delegation?: boolean
          support_email?: string | null
          theme?: string
          trade_name?: string | null
          updated_at?: string
          updated_by?: string | null
          website_domain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_favicon_fk"
            columns: ["favicon_id"]
            isOneToOne: false
            referencedRelation: "company_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_logo_fk"
            columns: ["logo_id"]
            isOneToOne: false
            referencedRelation: "company_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      compensation_history: {
        Row: {
          actor_id: string | null
          after_value: NonNullable<Json>
          before_value: Json | null
          compensation_id: string
          employee_id: string
          id: number
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          after_value: NonNullable<Json>
          before_value?: Json | null
          compensation_id: string
          employee_id: string
          id?: never
          recorded_at?: string
        }
        Update: {
          actor_id?: string | null
          after_value?: NonNullable<Json>
          before_value?: Json | null
          compensation_id?: string
          employee_id?: string
          id?: never
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compensation_history_compensation_id_fkey"
            columns: ["compensation_id"]
            isOneToOne: false
            referencedRelation: "employee_compensation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compensation_history_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      competencies: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          label: string
          seed_batch_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          label: string
          seed_batch_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          label?: string
          seed_batch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competencies_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_document_rules: {
        Row: {
          catalog_code: string
          contract_id: string
          created_by: string | null
          effective_on: string
          evidence_reference: string
          id: string
          reason: string
          recorded_at: string
          revision: number
          state: string
        }
        ComputedFields: never
        Insert: {
          catalog_code: string
          contract_id: string
          created_by?: string | null
          effective_on: string
          evidence_reference: string
          id?: string
          reason: string
          recorded_at?: string
          revision: number
          state: string
        }
        Update: {
          catalog_code?: string
          contract_id?: string
          created_by?: string | null
          effective_on?: string
          evidence_reference?: string
          id?: string
          reason?: string
          recorded_at?: string
          revision?: number
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_document_rules_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_competencies: {
        Row: {
          competency_id: string
          cycle_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          competency_id: string
          cycle_id: string
          weight: number
        }
        Update: {
          competency_id?: string
          cycle_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "cycle_competencies_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_competencies_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "evaluation_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_history: {
        Row: {
          action: string
          actor_id: string
          cycle_id: string
          id: string
          reason: string | null
          recorded_at: string
          seed_batch_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          cycle_id: string
          id?: string
          reason?: string | null
          recorded_at?: string
          seed_batch_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          cycle_id?: string
          id?: string
          reason?: string | null
          recorded_at?: string
          seed_batch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cycle_history_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "evaluation_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_history_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_history: {
        Row: {
          actor_id: string
          approver_label: string | null
          decision_key: string
          evidence_reference: string
          id: string
          recorded_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          approver_label?: string | null
          decision_key: string
          evidence_reference: string
          id?: string
          recorded_at?: string
          value: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          approver_label?: string | null
          decision_key?: string
          evidence_reference?: string
          id?: string
          recorded_at?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "decision_history_decision_key_fkey"
            columns: ["decision_key"]
            isOneToOne: false
            referencedRelation: "business_decisions"
            referencedColumns: ["key"]
          },
        ]
      }
      defects: {
        Row: {
          acceptance_reference: string | null
          created_at: string
          created_by: string
          id: string
          severity: string
          state: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acceptance_reference?: string | null
          created_at?: string
          created_by: string
          id?: string
          severity: string
          state?: string
          title: string
          updated_at?: string
        }
        Update: {
          acceptance_reference?: string | null
          created_at?: string
          created_by?: string
          id?: string
          severity?: string
          state?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      document_alerts: {
        Row: {
          created_at: string
          due_on: string
          id: string
          milestone: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_on: string
          id?: string
          milestone: number
          version_id: string
        }
        Update: {
          created_at?: string
          due_on?: string
          id?: string
          milestone?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_alerts_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      document_applicability: {
        Row: {
          applicable: boolean | null
          catalog_code: string
          employee_id: string
          evidence_reference: string
          seed_batch_id: string | null
        }
        ComputedFields: never
        Insert: {
          applicable?: boolean | null
          catalog_code: string
          employee_id: string
          evidence_reference: string
          seed_batch_id?: string | null
        }
        Update: {
          applicable?: boolean | null
          catalog_code?: string
          employee_id?: string
          evidence_reference?: string
          seed_batch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_applicability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_applicability_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      document_records: {
        Row: {
          catalog_id: string
          classification: string
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          purpose: string
          seed_batch_id: string | null
          state: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          classification?: string
          created_at?: string
          created_by?: string | null
          employee_id: string
          id?: string
          purpose?: string
          seed_batch_id?: string | null
          state?: string
          title?: string | null
        }
        Update: {
          catalog_id?: string
          classification?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
          id?: string
          purpose?: string
          seed_batch_id?: string | null
          state?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_records_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_records_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      document_rule_exceptions: {
        Row: {
          catalog_code: string
          created_by: string
          effective_on: string
          employee_id: string
          evidence_reference: string
          expires_on: string | null
          id: string
          legal_review_confirmed: boolean
          reason: string
          recorded_at: string
          state: string
          supersedes: string | null
        }
        ComputedFields: never
        Insert: {
          catalog_code: string
          created_by: string
          effective_on: string
          employee_id: string
          evidence_reference: string
          expires_on?: string | null
          id?: string
          legal_review_confirmed?: boolean
          reason: string
          recorded_at?: string
          state: string
          supersedes?: string | null
        }
        Update: {
          catalog_code?: string
          created_by?: string
          effective_on?: string
          employee_id?: string
          evidence_reference?: string
          expires_on?: string | null
          id?: string
          legal_review_confirmed?: boolean
          reason?: string
          recorded_at?: string
          state?: string
          supersedes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_rule_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_rule_exceptions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_rule_exceptions_supersedes_fkey"
            columns: ["supersedes"]
            isOneToOne: false
            referencedRelation: "document_rule_exceptions"
            referencedColumns: ["id"]
          },
        ]
      }
      document_submissions: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          kind: string
          observations: string
          original_name: string
          owner_id: string
          request_key: string
          resource_id: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sha256: string
          size_bytes: number
          state: string
          storage_path: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          kind: string
          observations?: string
          original_name: string
          owner_id: string
          request_key: string
          resource_id?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sha256: string
          size_bytes: number
          state?: string
          storage_path: string
          version_id?: string | null
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          kind?: string
          observations?: string
          original_name?: string
          owner_id?: string
          request_key?: string
          resource_id?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sha256?: string
          size_bytes?: number
          state?: string
          storage_path?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_submissions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_submissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_submissions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: true
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      document_template_versions: {
        Row: {
          body: string
          created_at: string
          created_by: string
          kind: string
          revision: number
          signatory: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by: string
          kind: string
          revision: number
          signatory: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          kind?: string
          revision?: number
          signatory?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_template_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      document_versions: {
        Row: {
          created_at: string
          document_id: string
          expires_on: string | null
          id: string
          mime_type: string | null
          observations: string | null
          original_name: string | null
          seed_batch_id: string | null
          sha256: string | null
          size_bytes: number | null
          storage_path: string
          upload_state: string
          uploaded_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          expires_on?: string | null
          id?: string
          mime_type?: string | null
          observations?: string | null
          original_name?: string | null
          seed_batch_id?: string | null
          sha256?: string | null
          size_bytes?: number | null
          storage_path: string
          upload_state?: string
          uploaded_by: string
          version: number
        }
        Update: {
          created_at?: string
          document_id?: string
          expires_on?: string | null
          id?: string
          mime_type?: string | null
          observations?: string | null
          original_name?: string | null
          seed_batch_id?: string | null
          sha256?: string | null
          size_bytes?: number | null
          storage_path?: string
          upload_state?: string
          uploaded_by?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          event_code: string
          id: string
          last_error: string | null
          next_attempt_at: string
          recipient_id: string
          resource_id: string | null
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          event_code: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          recipient_id: string
          resource_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          event_code?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          recipient_id?: string
          resource_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_compensation: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          employee_id: string
          ends_on: string | null
          id: string
          kind: string
          seed_batch_id: string | null
          starts_on: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          employee_id: string
          ends_on?: string | null
          id?: string
          kind: string
          seed_batch_id?: string | null
          starts_on: string
          synthetic?: boolean
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          employee_id?: string
          ends_on?: string | null
          id?: string
          kind?: string
          seed_batch_id?: string | null
          starts_on?: string
          synthetic?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "employee_compensation_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_compensation_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_movements: {
        Row: {
          actor_id: string | null
          effective_on: string
          employee_id: string
          field: string
          id: string
          next_value: string | null
          previous_value: string | null
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          effective_on: string
          employee_id: string
          field: string
          id?: string
          next_value?: string | null
          previous_value?: string | null
          recorded_at?: string
        }
        Update: {
          actor_id?: string | null
          effective_on?: string
          employee_id?: string
          field?: string
          id?: string
          next_value?: string | null
          previous_value?: string | null
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_movements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_projects: {
        Row: {
          employee_id: string
          ends_on: string | null
          project_id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          employee_id: string
          ends_on?: string | null
          project_id: string
          starts_on: string
        }
        Update: {
          employee_id?: string
          ends_on?: string | null
          project_id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_projects_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_sensitive: {
        Row: {
          address: string | null
          contact_email: string | null
          employee_id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact_email?: string | null
          employee_id: string
          phone?: string | null
        }
        Update: {
          address?: string | null
          contact_email?: string | null
          employee_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_sensitive_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_work_schedules: {
        Row: {
          daily_hours: number
          employee_id: string
          ends_on: string | null
          id: string
          seed_batch_id: string | null
          starts_on: string
          workdays: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          daily_hours: number
          employee_id: string
          ends_on?: string | null
          id?: string
          seed_batch_id?: string | null
          starts_on: string
          workdays: NonNullable<Json>
        }
        Update: {
          daily_hours?: number
          employee_id?: string
          ends_on?: string | null
          id?: string
          seed_batch_id?: string | null
          starts_on?: string
          workdays?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "employee_work_schedules_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_work_schedules_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          area_id: string
          code: string
          contract_type_id: string
          created_at: string
          display_name: string
          document_number: string
          document_type: string
          family_names: string
          given_names: string
          hire_date: string
          id: string
          manager_employee_id: string | null
          position_id: string
          qa_hierarchy_root: boolean
          site_id: string
          status: string
          synthetic: boolean
          termination_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          code: string
          contract_type_id: string
          created_at?: string
          display_name: string
          document_number: string
          document_type: string
          family_names: string
          given_names: string
          hire_date: string
          id?: string
          manager_employee_id?: string | null
          position_id: string
          qa_hierarchy_root?: boolean
          site_id: string
          status: string
          synthetic?: boolean
          termination_date?: string | null
          updated_at?: string
        }
        Update: {
          area_id?: string
          code?: string
          contract_type_id?: string
          created_at?: string
          display_name?: string
          document_number?: string
          document_type?: string
          family_names?: string
          given_names?: string
          hire_date?: string
          id?: string
          manager_employee_id?: string | null
          position_id?: string
          qa_hierarchy_root?: boolean
          site_id?: string
          status?: string
          synthetic?: boolean
          termination_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_contract_type_id_fkey"
            columns: ["contract_type_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_manager_employee_id_fkey"
            columns: ["manager_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_cycles: {
        Row: {
          closed_at: string | null
          created_by: string | null
          ends_on: string
          id: string
          name: string
          published_at: string | null
          scale: Json | null
          seed_batch_id: string | null
          starts_on: string
          state: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_by?: string | null
          ends_on: string
          id?: string
          name: string
          published_at?: string | null
          scale?: Json | null
          seed_batch_id?: string | null
          starts_on: string
          state?: string
        }
        Update: {
          closed_at?: string | null
          created_by?: string | null
          ends_on?: string
          id?: string
          name?: string
          published_at?: string | null
          scale?: Json | null
          seed_batch_id?: string | null
          starts_on?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_cycles_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_scores: {
        Row: {
          competency_id: string
          evaluation_id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          competency_id: string
          evaluation_id: string
          score: number
        }
        Update: {
          competency_id?: string
          evaluation_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_scores_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_scores_evaluation_id_fkey"
            columns: ["evaluation_id"]
            isOneToOne: false
            referencedRelation: "evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations: {
        Row: {
          cycle_id: string
          due_on: string | null
          employee_id: string
          evaluator_id: string
          id: string
          observations: string | null
          published_at: string | null
          result: number | null
          scheduled_on: string | null
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          due_on?: string | null
          employee_id: string
          evaluator_id: string
          id?: string
          observations?: string | null
          published_at?: string | null
          result?: number | null
          scheduled_on?: string | null
          submitted_at?: string | null
        }
        Update: {
          cycle_id?: string
          due_on?: string | null
          employee_id?: string
          evaluator_id?: string
          id?: string
          observations?: string | null
          published_at?: string | null
          result?: number | null
          scheduled_on?: string | null
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "evaluation_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_evaluator_id_fkey"
            columns: ["evaluator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      holiday_years: {
        Row: {
          loaded_at: string
          source_reference: string
          year: number
        }
        ComputedFields: never
        Insert: {
          loaded_at?: string
          source_reference: string
          year: number
        }
        Update: {
          loaded_at?: string
          source_reference?: string
          year?: number
        }
        Relationships: []
      }
      holidays: {
        Row: {
          created_at: string
          created_by: string
          day: string
          label: string
          seed_batch_id: string | null
          source_reference: string | null
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          day: string
          label: string
          seed_batch_id?: string | null
          source_reference?: string | null
          synthetic?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          day?: string
          label?: string
          seed_batch_id?: string | null
          source_reference?: string | null
          synthetic?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "holidays_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          accepted: number
          actor_id: string
          created_at: string
          id: string
          idempotency_key: string
          rejected: number
        }
        ComputedFields: never
        Insert: {
          accepted?: number
          actor_id: string
          created_at?: string
          id?: string
          idempotency_key: string
          rejected?: number
        }
        Update: {
          accepted?: number
          actor_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          rejected?: number
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          actor_id: string | null
          attempts: number
          error_code: string | null
          finished_at: string | null
          id: string
          job_code: string
          result: Json | null
          run_key: string
          started_at: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          attempts?: number
          error_code?: string | null
          finished_at?: string | null
          id?: string
          job_code: string
          result?: Json | null
          run_key: string
          started_at?: string
          status: string
          trigger: string
        }
        Update: {
          actor_id?: string | null
          attempts?: number
          error_code?: string | null
          finished_at?: string | null
          id?: string
          job_code?: string
          result?: Json | null
          run_key?: string
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_runs_job_code_fkey"
            columns: ["job_code"]
            isOneToOne: false
            referencedRelation: "scheduled_jobs"
            referencedColumns: ["code"]
          },
        ]
      }
      justified_exceptions: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          employee_id: string | null
          expires_on: string | null
          id: string
          justification: string
          requested_by: string
          resource: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          employee_id?: string | null
          expires_on?: string | null
          id?: string
          justification: string
          requested_by: string
          resource: string
          state?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          employee_id?: string | null
          expires_on?: string | null
          id?: string
          justification?: string
          requested_by?: string
          resource?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "justified_exceptions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_delivery_keys: {
        Row: {
          created_at: string
          key: string
          notification_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          notification_id: string
        }
        Update: {
          created_at?: string
          key?: string
          notification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_delivery_keys_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          event_code: string
          id: string
          read_at: string | null
          recipient_id: string
          resource_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_code: string
          id?: string
          read_at?: string | null
          recipient_id: string
          resource_id?: string | null
        }
        Update: {
          created_at?: string
          event_code?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          resource_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      novelties: {
        Row: {
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          details: NonNullable<Json>
          employee_id: string
          ends_on: string
          exception_id: string | null
          hours: number
          id: string
          idempotency_key: string | null
          seed_batch_id: string | null
          starts_on: string
          state: string
          support_version_id: string | null
          type_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          details?: NonNullable<Json>
          employee_id: string
          ends_on: string
          exception_id?: string | null
          hours: number
          id?: string
          idempotency_key?: string | null
          seed_batch_id?: string | null
          starts_on: string
          state: string
          support_version_id?: string | null
          type_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          details?: NonNullable<Json>
          employee_id?: string
          ends_on?: string
          exception_id?: string | null
          hours?: number
          id?: string
          idempotency_key?: string | null
          seed_batch_id?: string | null
          starts_on?: string
          state?: string
          support_version_id?: string | null
          type_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "novelties_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelties_exception_id_fkey"
            columns: ["exception_id"]
            isOneToOne: false
            referencedRelation: "justified_exceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelties_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelties_support_version_id_fkey"
            columns: ["support_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelties_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "novelty_types"
            referencedColumns: ["id"]
          },
        ]
      }
      novelty_daily_hours: {
        Row: {
          day: string
          hours: number
          novelty_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          hours: number
          novelty_id: string
        }
        Update: {
          day?: string
          hours?: number
          novelty_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "novelty_daily_hours_novelty_id_fkey"
            columns: ["novelty_id"]
            isOneToOne: false
            referencedRelation: "novelties"
            referencedColumns: ["id"]
          },
        ]
      }
      novelty_health: {
        Row: {
          certificate_reference: string
          created_at: string
          issuer: string
          novelty_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_reference: string
          created_at?: string
          issuer: string
          novelty_id: string
        }
        Update: {
          certificate_reference?: string
          created_at?: string
          issuer?: string
          novelty_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "novelty_health_novelty_id_fkey"
            columns: ["novelty_id"]
            isOneToOne: true
            referencedRelation: "novelties"
            referencedColumns: ["id"]
          },
        ]
      }
      novelty_history: {
        Row: {
          action: string
          actor_id: string
          changed_fields: string[]
          from_state: string | null
          id: string
          novelty_id: string
          reason: string | null
          recorded_at: string
          seed_batch_id: string | null
          to_state: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          changed_fields?: string[]
          from_state?: string | null
          id?: string
          novelty_id: string
          reason?: string | null
          recorded_at?: string
          seed_batch_id?: string | null
          to_state?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          changed_fields?: string[]
          from_state?: string | null
          id?: string
          novelty_id?: string
          reason?: string | null
          recorded_at?: string
          seed_batch_id?: string | null
          to_state?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "novelty_history_novelty_id_fkey"
            columns: ["novelty_id"]
            isOneToOne: false
            referencedRelation: "novelties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelty_history_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      novelty_requests: {
        Row: {
          absence_hours: number | null
          catalog_id: string
          employee_id: string
          ends_on: string
          id: string
          starts_on: string
          state: string
        }
        ComputedFields: never
        Insert: {
          absence_hours?: number | null
          catalog_id: string
          employee_id: string
          ends_on: string
          id?: string
          starts_on: string
          state: string
        }
        Update: {
          absence_hours?: number | null
          catalog_id?: string
          employee_id?: string
          ends_on?: string
          id?: string
          starts_on?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "novelty_requests_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novelty_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      novelty_types: {
        Row: {
          active: boolean
          category: string
          code: string
          counts_absence: boolean
          created_at: string
          created_by: string
          health: boolean
          id: string
          label: string
          protected: boolean
          required_fields: NonNullable<Json>
          requires_support: boolean
          support_rule: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          code: string
          counts_absence?: boolean
          created_at?: string
          created_by: string
          health?: boolean
          id?: string
          label: string
          protected?: boolean
          required_fields?: NonNullable<Json>
          requires_support?: boolean
          support_rule?: string
        }
        Update: {
          active?: boolean
          category?: string
          code?: string
          counts_absence?: boolean
          created_at?: string
          created_by?: string
          health?: boolean
          id?: string
          label?: string
          protected?: boolean
          required_fields?: NonNullable<Json>
          requires_support?: boolean
          support_rule?: string
        }
        Relationships: []
      }
      permissions: {
        Row: {
          action: string
          data_scope: string
          id: string
          purpose: string
          resource: string
        }
        ComputedFields: never
        Insert: {
          action: string
          data_scope: string
          id?: string
          purpose: string
          resource: string
        }
        Update: {
          action?: string
          data_scope?: string
          id?: string
          purpose?: string
          resource?: string
        }
        Relationships: []
      }
      position_groups: {
        Row: {
          active: boolean
          code: string
          effective_from: string
          effective_to: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          active: boolean
          area_id: string
          code: string
          effective_from: string
          effective_to: string | null
          group_id: string | null
          id: string
          name: string
          synthetic: boolean
          top_hierarchy: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          area_id: string
          code: string
          effective_from?: string
          effective_to?: string | null
          group_id?: string | null
          id?: string
          name: string
          synthetic?: boolean
          top_hierarchy?: boolean
        }
        Update: {
          active?: boolean
          area_id?: string
          code?: string
          effective_from?: string
          effective_to?: string | null
          group_id?: string | null
          id?: string
          name?: string
          synthetic?: boolean
          top_hierarchy?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "positions_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "position_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          access_enabled: boolean
          created_at: string
          display_name: string
          employee_id: string | null
          id: string
          must_change_password: boolean
        }
        ComputedFields: never
        Insert: {
          access_enabled?: boolean
          created_at?: string
          display_name: string
          employee_id?: string | null
          id: string
          must_change_password?: boolean
        }
        Update: {
          access_enabled?: boolean
          created_at?: string
          display_name?: string
          employee_id?: string | null
          id?: string
          must_change_password?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      project_sites: {
        Row: {
          active: boolean
          project_id: string
          site_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          project_id: string
          site_id: string
        }
        Update: {
          active?: boolean
          project_id?: string
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_sites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_sites_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_id: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        ComputedFields: never
        Insert: {
          permission_id: string
          role: Database["public"]["Enums"]["alfarh_role"]
        }
        Update: {
          permission_id?: string
          role?: Database["public"]["Enums"]["alfarh_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_certificate_authorizations: {
        Row: {
          amount: number
          authorized_by: string
          created_at: string
          currency: string
          employee_id: string
          evidence_reference: string
          id: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          authorized_by: string
          created_at?: string
          currency: string
          employee_id: string
          evidence_reference: string
          id?: string
          valid_until: string
        }
        Update: {
          amount?: number
          authorized_by?: string
          created_at?: string
          currency?: string
          employee_id?: string
          evidence_reference?: string
          id?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "salary_certificate_authorizations_authorized_by_fkey"
            columns: ["authorized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_certificate_authorizations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_jobs: {
        Row: {
          code: string
          enabled: boolean
          label: string
          max_attempts: number
          required_decisions: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          enabled?: boolean
          label: string
          max_attempts?: number
          required_decisions: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          enabled?: boolean
          label?: string
          max_attempts?: number
          required_decisions?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      security_function_snapshots: {
        Row: {
          captured_at: string
          change_key: string
          definition: string
          function_signature: string
          id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          change_key: string
          definition: string
          function_signature: string
          id?: string
        }
        Update: {
          captured_at?: string
          change_key?: string
          definition?: string
          function_signature?: string
          id?: string
        }
        Relationships: []
      }
      seed_batches: {
        Row: {
          authorization_reference: string
          code: string
          created_at: string
          fixed_cutoff: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          authorization_reference: string
          code: string
          created_at?: string
          fixed_cutoff: string
          id: string
          status?: string
        }
        Update: {
          authorization_reference?: string
          code?: string
          created_at?: string
          fixed_cutoff?: string
          id?: string
          status?: string
        }
        Relationships: []
      }
      sites: {
        Row: {
          active: boolean
          address: string | null
          city: string | null
          code: string
          effective_from: string
          effective_to: string | null
          id: string
          name: string
          synthetic: boolean
          work_schedule: Json | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          city?: string | null
          code: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name: string
          synthetic?: boolean
          work_schedule?: Json | null
        }
        Update: {
          active?: boolean
          address?: string | null
          city?: string | null
          code?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          name?: string
          synthetic?: boolean
          work_schedule?: Json | null
        }
        Relationships: []
      }
      support_ticket_history: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          message: string | null
          state: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          message?: string | null
          state?: string | null
          ticket_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          message?: string | null
          state?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_history_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          description: string
          id: string
          idempotency_key: string
          number: number
          requester_id: string
          state: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          idempotency_key: string
          number?: never
          requester_id: string
          state?: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          idempotency_key?: string
          number?: never
          requester_id?: string
          state?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["alfarh_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["alfarh_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["alfarh_role"]
          user_id?: string
        }
        Relationships: []
      }
      vacation_history: {
        Row: {
          actor_id: string
          from_state: string | null
          id: string
          reason: string | null
          recorded_at: string
          request_id: string
          seed_batch_id: string | null
          to_state: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          from_state?: string | null
          id?: string
          reason?: string | null
          recorded_at?: string
          request_id: string
          seed_batch_id?: string | null
          to_state: string
        }
        Update: {
          actor_id?: string
          from_state?: string | null
          id?: string
          reason?: string | null
          recorded_at?: string
          request_id?: string
          seed_batch_id?: string | null
          to_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "vacation_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "vacation_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_history_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_movements: {
        Row: {
          actor_id: string
          created_at: string
          days: number
          employee_id: string
          id: string
          kind: string
          reason: string | null
          request_id: string | null
          seed_batch_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          days: number
          employee_id: string
          id?: string
          kind: string
          reason?: string | null
          request_id?: string | null
          seed_batch_id?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          days?: number
          employee_id?: string
          id?: string
          kind?: string
          reason?: string | null
          request_id?: string | null
          seed_batch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vacation_movements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_movements_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "vacation_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_movements_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_requests: {
        Row: {
          business_days: number | null
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          employee_id: string
          ends_on: string
          exception_id: string | null
          id: string
          idempotency_key: string | null
          letter_generated_at: string | null
          reason: string | null
          seed_batch_id: string | null
          signed_verified_at: string | null
          signed_verified_by: string | null
          signed_version_id: string | null
          starts_on: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_days?: number | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          employee_id: string
          ends_on: string
          exception_id?: string | null
          id?: string
          idempotency_key?: string | null
          letter_generated_at?: string | null
          reason?: string | null
          seed_batch_id?: string | null
          signed_verified_at?: string | null
          signed_verified_by?: string | null
          signed_version_id?: string | null
          starts_on: string
          state: string
          updated_at?: string
        }
        Update: {
          business_days?: number | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          employee_id?: string
          ends_on?: string
          exception_id?: string | null
          id?: string
          idempotency_key?: string | null
          letter_generated_at?: string | null
          reason?: string | null
          seed_batch_id?: string | null
          signed_verified_at?: string | null
          signed_verified_by?: string | null
          signed_version_id?: string | null
          starts_on?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vacation_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_requests_exception_id_fkey"
            columns: ["exception_id"]
            isOneToOne: false
            referencedRelation: "justified_exceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_requests_seed_batch_id_fkey"
            columns: ["seed_batch_id"]
            isOneToOne: false
            referencedRelation: "seed_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_requests_signed_version_id_fkey"
            columns: ["signed_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      academic_bootstrap_ti: { Args: { _user_id: string }; Returns: undefined }
      academic_data_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      academic_exception_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      academic_identity_allowed: {
        Args: {
          _email: string
          _role: Database["public"]["Enums"]["alfarh_role"]
        }
        Returns: boolean
      }
      academic_notifications_for_me: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      access_ready: { Args: Record<PropertyKey, never>; Returns: boolean }
      acts_as: {
        Args: { _role: Database["public"]["Enums"]["alfarh_role"] }
        Returns: boolean
      }
      app_session_revoke: { Args: Record<PropertyKey, never>; Returns: boolean }
      app_session_state: { Args: { _touch: boolean }; Returns: string }
      app_session_touch: { Args: Record<PropertyKey, never>; Returns: string }
      auth_login_begin: { Args: { _identifier_hash: string }; Returns: Json }
      auth_login_finish: {
        Args: {
          _identifier_hash: string
          _session_id: string
          _user_id: string
        }
        Returns: undefined
      }
      beta_capability_allowed: {
        Args: { _action: string; _resource: string }
        Returns: boolean
      }
      beta_document_data: {
        Args: { _kind: string; _resource: string }
        Returns: Json
      }
      beta_evaluation_reminders: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      beta_evaluation_score: {
        Args: { _evaluation: string; _observations: string; _scores: Json }
        Returns: Json
      }
      beta_evaluator_allowed: {
        Args: { _employee: string; _evaluator: string }
        Returns: boolean
      }
      beta_history_label: {
        Args: { _field: string; _value: string }
        Returns: string
      }
      beta_home_layout: {
        Args: { _role?: Database["public"]["Enums"]["alfarh_role"] }
        Returns: Json
      }
      beta_home_save: { Args: { _d: Json }; Returns: Json }
      beta_log_rows: { Args: { _d: Json }; Returns: Json }
      beta_m6_detail_rows: {
        Args: {
          _area: string
          _city: string
          _contract: string
          _cutoff: string
          _position: string
          _project: string
          _site: string
        }
        Returns: Json
      }
      beta_m6_filters: { Args: Record<PropertyKey, never>; Returns: Json }
      beta_m6_indicators: {
        Args: {
          _area: string
          _city: string
          _contract: string
          _cutoff: string
          _from: string
          _position: string
          _project: string
          _site: string
          _to: string
        }
        Returns: Json
      }
      beta_m6_population: {
        Args: {
          _area: string
          _city: string
          _contract: string
          _cutoff: string
          _position: string
          _project: string
          _site: string
        }
        Returns: {
          area_id: string
          code: string
          contract_type_id: string
          created_at: string
          display_name: string
          document_number: string
          document_type: string
          family_names: string
          given_names: string
          hire_date: string
          id: string
          manager_employee_id: string | null
          position_id: string
          qa_hierarchy_root: boolean
          site_id: string
          status: string
          synthetic: boolean
          termination_date: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "employees"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      beta_notification_mark: {
        Args: { _id: string; _read: boolean; _source: string }
        Returns: Json
      }
      beta_notification_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          event: string
          id: string
          read_at: string
          resource_id: string
          source: string
        }[]
      }
      beta_notifications: {
        Args: { _filter: string; _page: number; _source: string }
        Returns: Json
      }
      beta_notify: {
        Args: {
          _event: string
          _key: string
          _recipient: string
          _resource: string
        }
        Returns: undefined
      }
      beta_permission_matrix: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      beta_permission_set: {
        Args: {
          _enabled: boolean
          _expected: boolean
          _permission: string
          _reason: string
          _role: Database["public"]["Enums"]["alfarh_role"]
        }
        Returns: Json
      }
      beta_prepare_version: {
        Args: {
          _catalog: string
          _classification: string
          _document: string
          _employee: string
          _expires: string
          _mime: string
          _name: string
          _observations: string
          _purpose: string
          _size: number
          _title: string
        }
        Returns: Json
      }
      beta_record_error: {
        Args: { _code: string; _correlation: string; _operation: string }
        Returns: undefined
      }
      beta_review_pending_work: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      beta_scheduled_expiry_tick: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      beta_submission_download: { Args: { _id: string }; Returns: Json }
      beta_submission_finish: {
        Args: {
          _actor: string
          _id: string
          _session: string
          _sha: string
          _success: boolean
        }
        Returns: Json
      }
      beta_submission_list: {
        Args: { _page: number; _state: string }
        Returns: Json
      }
      beta_submission_prepare: {
        Args: {
          _key: string
          _kind: string
          _name: string
          _observations: string
          _resource: string
          _sha: string
          _size: number
        }
        Returns: Json
      }
      beta_submission_review: {
        Args: { _accept: boolean; _id: string; _reason: string }
        Returns: Json
      }
      beta_template_list: { Args: Record<PropertyKey, never>; Returns: Json }
      beta_template_save: { Args: { _d: Json }; Returns: Json }
      blocked: { Args: { _key: string }; Returns: Json }
      can_read_employee: { Args: { _employee_id: string }; Returns: boolean }
      colombia_holidays: {
        Args: { _year: number }
        Returns: {
          day: string
          label: string
        }[]
      }
      company_asset_finish: {
        Args: { _asset: string; _success: boolean }
        Returns: Json
      }
      company_asset_prepare: {
        Args: { _kind: string; _mime: string; _size: number }
        Returns: Json
      }
      company_catalog_save: { Args: { _d: Json; _kind: string }; Returns: Json }
      company_public_brand: { Args: Record<PropertyKey, never>; Returns: Json }
      company_relation_save: {
        Args: { _d: Json; _kind: string }
        Returns: Json
      }
      company_settings_save: {
        Args: { _d: Json; _revision: number }
        Returns: Json
      }
      company_settings_view: { Args: Record<PropertyKey, never>; Returns: Json }
      compensation_read: {
        Args: { _cutoff: string; _employee: string }
        Returns: Json
      }
      compensation_save: {
        Args: { _amount: string; _employee: string; _from: string; _to: string }
        Returns: Json
      }
      complete_initial_password_change: {
        Args: { _user_id: string }
        Returns: undefined
      }
      decision_ok: { Args: { _key: string }; Returns: boolean }
      decision_value: { Args: { _key: string }; Returns: Json }
      denied: {
        Args: {
          _action: string
          _actor: string
          _id: string
          _resource: string
        }
        Returns: Json
      }
      document_exception_save: {
        Args: { _d: Json; _employee: string }
        Returns: Json
      }
      document_requirement_resolution: {
        Args: { _cutoff: string; _employee: string }
        Returns: {
          code: string
          exception_id: string
          rule_id: string
          source: string
          state: string
        }[]
      }
      document_requirements_view: {
        Args: { _cutoff: string; _employee: string }
        Returns: Json
      }
      document_rule_save: { Args: { _d: Json }; Returns: Json }
      document_rules_admin: { Args: Record<PropertyKey, never>; Returns: Json }
      email_claim_batch: {
        Args: { _limit: number }
        Returns: {
          attempts: number
          event_code: string
          id: string
          recipient_id: string
          resource_id: string
        }[]
      }
      email_delivery_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      email_mark: {
        Args: { _error: string; _id: string; _status: string }
        Returns: undefined
      }
      employee_card: { Args: { _id: string }; Returns: Json }
      finalize_initial_password_change: {
        Args: { _session_id: string; _user_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["alfarh_role"]
          _user_id: string
        }
        Returns: boolean
      }
      job_run_expiry_core: {
        Args: { _actor: string; _trigger: string }
        Returns: Json
      }
      list_employee_cards: {
        Args: { _page?: number; _page_size?: number; _search?: string }
        Returns: Json
      }
      m1_aggregates: { Args: Record<PropertyKey, never>; Returns: Json }
      m1_apply_employee: {
        Args: { _actor: string; _d: Json; _id: string; _synthetic?: boolean }
        Returns: Json
      }
      m1_can_write: { Args: Record<PropertyKey, never>; Returns: boolean }
      m1_catalogs: { Args: Record<PropertyKey, never>; Returns: Json }
      m1_import_batch: {
        Args: { _commit?: boolean; _idempotency_key: string; _rows: Json }
        Returns: Json
      }
      m1_import_core: {
        Args: {
          _actor: string
          _commit: boolean
          _key: string
          _rows: Json
          _synthetic?: boolean
        }
        Returns: Json
      }
      m1_mask_document: {
        Args: { _employee_id: string; _number: string }
        Returns: string
      }
      m1_qa_cleanup: { Args: { _prefix: string }; Returns: Json }
      m1_retire_core: {
        Args: { _actor: string; _id: string; _termination: string }
        Returns: Json
      }
      m1_retire_employee: {
        Args: { _id: string; _termination: string }
        Returns: Json
      }
      m1_search_employees: {
        Args: {
          _area: string
          _contract: string
          _page: number
          _page_size: number
          _search: string
          _site: string
          _status: string
        }
        Returns: Json
      }
      m1_upsert_employee: { Args: { _d: Json; _id: string }; Returns: Json }
      m1_validate_employee: { Args: { _d: Json }; Returns: string }
      m2_applicability: {
        Args: {
          _applicable: boolean
          _code: string
          _employee: string
          _evidence: string
        }
        Returns: Json
      }
      m2_authorize_download: { Args: { _version: string }; Returns: Json }
      m2_can_read_doc: { Args: { _doc: string }; Returns: boolean }
      m2_certificate_data: { Args: { _employee: string }; Returns: Json }
      m2_document_requirements: {
        Args: { _employee: string }
        Returns: {
          applicable: boolean
          code: string
        }[]
      }
      m2_document_requirements_at: {
        Args: { _cutoff: string; _employee: string }
        Returns: {
          applicable: boolean
          code: string
        }[]
      }
      m2_document_types: { Args: Record<PropertyKey, never>; Returns: Json }
      m2_finish_version: {
        Args: { _sha: string; _success: boolean; _version: string }
        Returns: Json
      }
      m2_generate_alerts: { Args: Record<PropertyKey, never>; Returns: Json }
      m2_generate_alerts_core: {
        Args: { _actor: string; _today: string }
        Returns: Json
      }
      m2_list_alerts: { Args: Record<PropertyKey, never>; Returns: Json }
      m2_list_documents: { Args: { _employee: string }; Returns: Json }
      m2_prepare_version: {
        Args: {
          _catalog: string
          _classification: string
          _document: string
          _employee: string
          _expires: string
          _mime: string
          _name: string
          _purpose: string
          _size: number
          _title: string
        }
        Returns: Json
      }
      m2_retire_document: { Args: { _document: string }; Returns: Json }
      m2_salary_authorization: {
        Args: {
          _amount: number
          _currency: string
          _employee: string
          _evidence: string
          _until: string
        }
        Returns: Json
      }
      m2_salary_certificate_data: { Args: { _employee: string }; Returns: Json }
      m2_save_document_type: {
        Args: { _code: string; _label: string }
        Returns: Json
      }
      m3_accrual_eligible: { Args: { _employee: string }; Returns: boolean }
      m3_accrued_days: {
        Args: { _cutoff: string; _employee: string }
        Returns: number
      }
      m3_approved_exception: {
        Args: { _employee: string; _id: string; _resource: string }
        Returns: boolean
      }
      m3_balance_core: { Args: { _employee: string }; Returns: Json }
      m3_business_days: {
        Args: { _from: string; _to: string }
        Returns: number
      }
      m3_can_see: { Args: { _employee: string }; Returns: boolean }
      m3_extend_holidays: { Args: { _year: number }; Returns: Json }
      m3_letter_data: { Args: { _id: string }; Returns: Json }
      m3_log: {
        Args: { _from: string; _reason: string; _req: string; _to: string }
        Returns: undefined
      }
      m3_overview: { Args: { _employee: string }; Returns: Json }
      m3_pending_approvals: { Args: Record<PropertyKey, never>; Returns: Json }
      m3_record_movement: {
        Args: {
          _days: number
          _employee: string
          _kind: string
          _reason: string
        }
        Returns: Json
      }
      m3_save_holiday: {
        Args: { _day: string; _label: string; _remove: boolean }
        Returns: Json
      }
      m3_signed: {
        Args: { _id: string; _verify: boolean; _version: string }
        Returns: Json
      }
      m3_submit: {
        Args: {
          _draft: boolean
          _employee: string
          _exception: string
          _from: string
          _idem: string
          _reason: string
          _to: string
        }
        Returns: Json
      }
      m3_transition: {
        Args: { _action: string; _id: string; _reason: string }
        Returns: Json
      }
      m4_list: { Args: { _employee: string }; Returns: Json }
      m4_list_page: {
        Args: {
          _employee: string
          _page: number
          _search: string
          _state: string
        }
        Returns: Json
      }
      m4_save_type: { Args: { _d: Json; _id: string }; Returns: Json }
      m4_set_daily_hours: {
        Args: { _days: Json; _novelty: string; _reason: string }
        Returns: Json
      }
      m4_submit: {
        Args: {
          _details: Json
          _employee: string
          _exception: string
          _from: string
          _health: Json
          _hours: number
          _idem: string
          _to: string
          _type: string
        }
        Returns: Json
      }
      m4_transition: {
        Args: { _action: string; _changes: Json; _id: string; _reason: string }
        Returns: Json
      }
      m4_types: { Args: Record<PropertyKey, never>; Returns: Json }
      m5_academic_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      m5_academic_search: { Args: { _d?: Json }; Returns: Json }
      m5_admin: { Args: { _action: string; _d: Json }; Returns: Json }
      m5_evaluator_choices: { Args: { _employee: string }; Returns: Json }
      m5_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      m5_score: { Args: { _evaluation: string; _scores: Json }; Returns: Json }
      m6_daily_hours: {
        Args: { _day: string; _employee: string }
        Returns: number
      }
      m6_detail_rows: {
        Args: {
          _area: string
          _contract: string
          _cutoff: string
          _site: string
        }
        Returns: Json
      }
      m6_filters: { Args: Record<PropertyKey, never>; Returns: Json }
      m6_indicators: {
        Args: {
          _area: string
          _contract: string
          _cutoff: string
          _from: string
          _site: string
          _to: string
        }
        Returns: Json
      }
      m6_log_export: {
        Args: { _detail: boolean; _format: string }
        Returns: undefined
      }
      m6_novelty_day_hours: {
        Args: { _day: string; _novelty: string }
        Returns: number
      }
      m6_population: {
        Args: {
          _area: string
          _contract: string
          _cutoff: string
          _site: string
        }
        Returns: {
          area_id: string
          code: string
          contract_type_id: string
          created_at: string
          display_name: string
          document_number: string
          document_type: string
          family_names: string
          given_names: string
          hire_date: string
          id: string
          manager_employee_id: string | null
          position_id: string
          qa_hierarchy_root: boolean
          site_id: string
          status: string
          synthetic: boolean
          termination_date: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "employees"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      m6_set_schedule: {
        Args: {
          _daily: number
          _employee: string
          _from: string
          _to: string
          _workdays: Json
        }
        Returns: Json
      }
      manages: { Args: { _employee: string }; Returns: boolean }
      mfa_policy_flexible: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mfa_policy_roles: { Args: Record<PropertyKey, never>; Returns: string[] }
      mfa_policy_valid: { Args: { _v: Json }; Returns: boolean }
      mfa_required: { Args: Record<PropertyKey, never>; Returns: boolean }
      mfa_satisfied: { Args: Record<PropertyKey, never>; Returns: boolean }
      mfa_step_up_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_employee: { Args: Record<PropertyKey, never>; Returns: string }
      phase1_session: { Args: Record<PropertyKey, never>; Returns: Json }
      provision_identity: {
        Args: {
          _display_name: string
          _employee_id: string
          _role: Database["public"]["Enums"]["alfarh_role"]
          _user_id: string
        }
        Returns: undefined
      }
      read_notification: { Args: { _id: string }; Returns: boolean }
      record_audit: {
        Args: {
          _action: string
          _actor: string
          _outcome: string
          _resource: string
          _resource_id: string
        }
        Returns: undefined
      }
      security_mfa_policy_save: {
        Args: { _reason: string; _revision: string; _roles: string[] }
        Returns: Json
      }
      security_mfa_policy_view: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      security_revoke_academic: {
        Args: { _actor: string; _reason: string }
        Returns: boolean
      }
      security_status: { Args: Record<PropertyKey, never>; Returns: Json }
      support_create: { Args: { _d: Json }; Returns: Json }
      support_detail: { Args: { _id: string }; Returns: Json }
      support_list: { Args: { _page: number; _state: string }; Returns: Json }
      support_update: { Args: { _d: Json; _id: string }; Returns: Json }
      ti_assignments: { Args: { _user: string }; Returns: Json }
      ti_employee_choices: {
        Args: { _page?: number; _search?: string }
        Returns: Json
      }
      ti_manage_account: { Args: { _action: string; _d: Json }; Returns: Json }
      ti_users: { Args: { _d?: Json }; Returns: Json }
      tr_admin: { Args: { _action: string; _d: Json }; Returns: Json }
      tr_exceptions: { Args: { _action: string; _d: Json }; Returns: Json }
      tr_jobs: { Args: { _action: string; _d: Json }; Returns: Json }
      tr_record_decision: {
        Args: { _evidence: string; _key: string; _value: Json }
        Returns: Json
      }
      workspace_counts: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      alfarh_role: "ti" | "rrhh" | "jefe" | "empleado" | "direccion"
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
      alfarh_role: ["ti", "rrhh", "jefe", "empleado", "direccion"],
    },
  },
} as const
