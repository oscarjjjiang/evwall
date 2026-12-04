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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      club_settings: {
        Row: {
          club_name: string
          id: boolean
          tagline: string
          updated_at: string
          week_starts_on: number
        }
        ComputedFields: never
        Insert: {
          club_name?: string
          id?: boolean
          tagline?: string
          updated_at?: string
          week_starts_on?: number
        }
        Update: {
          club_name?: string
          id?: boolean
          tagline?: string
          updated_at?: string
          week_starts_on?: number
        }
        Relationships: []
      }
      course_items: {
        Row: {
          course_id: string
          created_at: string
          description: string
          id: string
          kind: Database["public"]["Enums"]["course_item_kind"]
          position: number
          title: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string
          id?: string
          kind: Database["public"]["Enums"]["course_item_kind"]
          position?: number
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string
          id?: string
          kind?: Database["public"]["Enums"]["course_item_kind"]
          position?: number
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          id: string
          position: number
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position: number
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      meetings: {
        Row: {
          agenda: string
          created_at: string
          created_by: string | null
          id: string
          location: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agenda?: string
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string
          starts_at: string
          title?: string
          updated_at?: string
        }
        Update: {
          agenda?: string
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          team: Database["public"]["Enums"]["team_kind"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          team?: Database["public"]["Enums"]["team_kind"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          team?: Database["public"]["Enums"]["team_kind"]
          updated_at?: string
        }
        Relationships: []
      }
      sponsor_contacts: {
        Row: {
          contact_name: string
          created_at: string
          email: string | null
          id: string
          phone: string | null
          sponsor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_name: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          sponsor_id: string
          updated_at?: string
        }
        Update: {
          contact_name?: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          sponsor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sponsor_contacts_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "sponsors"
            referencedColumns: ["id"]
          },
        ]
      }
      sponsors: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          in_kind_description: string | null
          name: string
          notes: string
          status: Database["public"]["Enums"]["sponsor_status"]
          support_type: Database["public"]["Enums"]["sponsor_support"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          in_kind_description?: string | null
          name: string
          notes?: string
          status?: Database["public"]["Enums"]["sponsor_status"]
          support_type?: Database["public"]["Enums"]["sponsor_support"]
          updated_at?: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          in_kind_description?: string | null
          name?: string
          notes?: string
          status?: Database["public"]["Enums"]["sponsor_status"]
          support_type?: Database["public"]["Enums"]["sponsor_support"]
          updated_at?: string
        }
        Relationships: []
      }
      task_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_stage: Database["public"]["Enums"]["task_stage"] | null
          id: number
          kind: Database["public"]["Enums"]["task_event_kind"]
          note: string | null
          task_id: string
          to_stage: Database["public"]["Enums"]["task_stage"] | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_stage?: Database["public"]["Enums"]["task_stage"] | null
          id?: never
          kind: Database["public"]["Enums"]["task_event_kind"]
          note?: string | null
          task_id: string
          to_stage?: Database["public"]["Enums"]["task_stage"] | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_stage?: Database["public"]["Enums"]["task_stage"] | null
          id?: never
          kind?: Database["public"]["Enums"]["task_event_kind"]
          note?: string | null
          task_id?: string
          to_stage?: Database["public"]["Enums"]["task_stage"] | null
        }
        Relationships: [
          {
            foreignKeyName: "task_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_links: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string
          task_a: string
          task_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          task_a: string
          task_b: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          task_a?: string
          task_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_task_a_fkey"
            columns: ["task_a"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_task_b_fkey"
            columns: ["task_b"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_proof: {
        Row: {
          caption: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["proof_kind"]
          storage_path: string | null
          task_id: string
          uploaded_by: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["proof_kind"]
          storage_path?: string | null
          task_id: string
          uploaded_by?: string | null
          url?: string | null
        }
        Update: {
          caption?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["proof_kind"]
          storage_path?: string | null
          task_id?: string
          uploaded_by?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_proof_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_proof_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          backup_id: string | null
          blocked_at: string | null
          blocked_by: string | null
          blocked_reason: string | null
          car_part: string | null
          created_at: string
          created_by: string | null
          definition_of_done: string
          description: string
          due_date: string | null
          id: string
          is_blocked: boolean
          owner_id: string
          proof_required: boolean
          sponsor_id: string | null
          stage: Database["public"]["Enums"]["task_stage"]
          start_date: string | null
          title: string
          track_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          backup_id?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          car_part?: string | null
          created_at?: string
          created_by?: string | null
          definition_of_done?: string
          description?: string
          due_date?: string | null
          id?: string
          is_blocked?: boolean
          owner_id: string
          proof_required?: boolean
          sponsor_id?: string | null
          stage?: Database["public"]["Enums"]["task_stage"]
          start_date?: string | null
          title: string
          track_id: string
          updated_at?: string
        }
        Update: {
          backup_id?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          car_part?: string | null
          created_at?: string
          created_by?: string | null
          definition_of_done?: string
          description?: string
          due_date?: string | null
          id?: string
          is_blocked?: boolean
          owner_id?: string
          proof_required?: boolean
          sponsor_id?: string | null
          stage?: Database["public"]["Enums"]["task_stage"]
          start_date?: string | null
          title?: string
          track_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_backup_id_fkey"
            columns: ["backup_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "sponsors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      track_members: {
        Row: {
          created_at: string
          profile_id: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profile_id: string
          track_id: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "track_members_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      tracks: {
        Row: {
          color: string
          created_at: string
          description: string
          has_parts: boolean
          id: string
          is_education: boolean
          name: string
          position: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          description?: string
          has_parts?: boolean
          id?: string
          is_education?: boolean
          name: string
          position?: number
          slug: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          has_parts?: boolean
          id?: string
          is_education?: boolean
          name?: string
          position?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      block_task: {
        Args: { p_reason: string; p_task_id: string }
        Returns: undefined
      }
      can_edit_task: { Args: { p_task_id: string }; Returns: boolean }
      can_manage_task: { Args: { p_task_id: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_education_lead: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_lead: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_lead_of: { Args: { p_track_id: string }; Returns: boolean }
      task_id_from_path: { Args: { p_path: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "lead" | "member"
      course_item_kind: "material" | "challenge"
      proof_kind: "file" | "url"
      sponsor_status:
        | "prospect"
        | "contacted"
        | "committed"
        | "received"
        | "thanked"
      sponsor_support: "cash" | "in_kind" | "both"
      task_event_kind:
        | "created"
        | "stage_changed"
        | "blocked"
        | "unblocked"
        | "reassigned"
        | "proof_added"
        | "proof_removed"
      task_stage: "not_started" | "in_progress" | "in_review" | "done"
      team_kind: "senior" | "junior"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "lead", "member"],
      course_item_kind: ["material", "challenge"],
      proof_kind: ["file", "url"],
      sponsor_status: [
        "prospect",
        "contacted",
        "committed",
        "received",
        "thanked",
      ],
      sponsor_support: ["cash", "in_kind", "both"],
      task_event_kind: [
        "created",
        "stage_changed",
        "blocked",
        "unblocked",
        "reassigned",
        "proof_added",
        "proof_removed",
      ],
      task_stage: ["not_started", "in_progress", "in_review", "done"],
      team_kind: ["senior", "junior"],
    },
  },
} as const
