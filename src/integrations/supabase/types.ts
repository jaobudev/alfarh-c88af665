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
      areas: {
        Row: {
          code: string
          id: string
          name: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          name: string
          synthetic?: boolean
        }
        Update: {
          code?: string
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
          id: number
          outcome: string
          recorded_at: string
          resource: string
          resource_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          id?: never
          outcome: string
          recorded_at?: string
          resource: string
          resource_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          id?: never
          outcome?: string
          recorded_at?: string
          resource?: string
          resource_id?: string | null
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
          code: string
          id: string
          kind: string
          label: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          kind: string
          label: string
          synthetic?: boolean
        }
        Update: {
          code?: string
          id?: string
          kind?: string
          label?: string
          synthetic?: boolean
        }
        Relationships: []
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
      document_records: {
        Row: {
          catalog_id: string
          created_at: string
          employee_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          created_at?: string
          employee_id: string
          id?: string
        }
        Update: {
          catalog_id?: string
          created_at?: string
          employee_id?: string
          id?: string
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
        ]
      }
      document_versions: {
        Row: {
          created_at: string
          document_id: string
          expires_on: string | null
          id: string
          storage_path: string
          uploaded_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          expires_on?: string | null
          id?: string
          storage_path: string
          uploaded_by: string
          version: number
        }
        Update: {
          created_at?: string
          document_id?: string
          expires_on?: string | null
          id?: string
          storage_path?: string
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
          ends_on: string
          id: string
          name: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          ends_on: string
          id?: string
          name: string
          starts_on: string
        }
        Update: {
          closed_at?: string | null
          ends_on?: string
          id?: string
          name?: string
          starts_on?: string
        }
        Relationships: []
      }
      evaluations: {
        Row: {
          cycle_id: string
          employee_id: string
          evaluator_id: string
          id: string
          published_at: string | null
          result: number | null
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          employee_id: string
          evaluator_id: string
          id?: string
          published_at?: string | null
          result?: number | null
        }
        Update: {
          cycle_id?: string
          employee_id?: string
          evaluator_id?: string
          id?: string
          published_at?: string | null
          result?: number | null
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
      positions: {
        Row: {
          area_id: string
          code: string
          id: string
          name: string
          synthetic: boolean
          top_hierarchy: boolean
        }
        ComputedFields: never
        Insert: {
          area_id: string
          code: string
          id?: string
          name: string
          synthetic?: boolean
          top_hierarchy?: boolean
        }
        Update: {
          area_id?: string
          code?: string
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
            isOneToOne: true
            referencedRelation: "employees"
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
      sites: {
        Row: {
          code: string
          id: string
          name: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          name: string
          synthetic?: boolean
        }
        Update: {
          code?: string
          id?: string
          name?: string
          synthetic?: boolean
        }
        Relationships: []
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
      vacation_requests: {
        Row: {
          created_at: string
          employee_id: string
          ends_on: string
          id: string
          starts_on: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          ends_on: string
          id?: string
          starts_on: string
          state: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          ends_on?: string
          id?: string
          starts_on?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "vacation_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      access_ready: { Args: Record<PropertyKey, never>; Returns: boolean }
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
      can_read_employee: { Args: { _employee_id: string }; Returns: boolean }
      complete_initial_password_change: {
        Args: { _user_id: string }
        Returns: undefined
      }
      employee_card: { Args: { _id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["alfarh_role"]
          _user_id: string
        }
        Returns: boolean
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
      mfa_required: { Args: Record<PropertyKey, never>; Returns: boolean }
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
      security_status: { Args: Record<PropertyKey, never>; Returns: Json }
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
