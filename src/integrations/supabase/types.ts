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
      divisions: {
        Row: {
          created_at: string
          division_name: string
          event_id: string
          id: string
          updated_at: string
          vex_division_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          division_name: string
          event_id: string
          id?: string
          updated_at?: string
          vex_division_id?: string | null
        }
        Update: {
          created_at?: string
          division_name?: string
          event_id?: string
          id?: string
          updated_at?: string
          vex_division_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "divisions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_team_divisions: {
        Row: {
          created_at: string
          division_id: string
          event_id: string
          event_team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          division_id: string
          event_id: string
          event_team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          division_id?: string
          event_id?: string
          event_team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_team_divisions_event_id_division_id_fkey"
            columns: ["event_id", "division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "event_team_divisions_event_id_event_team_id_fkey"
            columns: ["event_id", "event_team_id"]
            isOneToOne: false
            referencedRelation: "event_teams"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "event_team_divisions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_teams: {
        Row: {
          created_at: string
          event_id: string
          id: string
          organization_name: string | null
          source: Database["public"]["Enums"]["event_source"]
          team_name: string
          updated_at: string
          vex_team_number: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          organization_name?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          team_name: string
          updated_at?: string
          vex_team_number: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          organization_name?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          team_name?: string
          updated_at?: string
          vex_team_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_teams_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          archived_at: string | null
          created_at: string
          end_date: string
          event_name: string
          event_url: string | null
          id: string
          last_synced_at: string | null
          location: string | null
          season: string | null
          source: Database["public"]["Enums"]["event_source"]
          start_date: string
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
          vex_event_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          end_date: string
          event_name: string
          event_url?: string | null
          id?: string
          last_synced_at?: string | null
          location?: string | null
          season?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          start_date: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          vex_event_id?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          end_date?: string
          event_name?: string
          event_url?: string | null
          id?: string
          last_synced_at?: string | null
          location?: string | null
          season?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          start_date?: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          vex_event_id?: string | null
        }
        Relationships: []
      }
      match_alliance_teams: {
        Row: {
          alliance: Database["public"]["Enums"]["alliance_color"]
          created_at: string
          event_id: string
          event_team_id: string
          match_id: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alliance: Database["public"]["Enums"]["alliance_color"]
          created_at?: string
          event_id: string
          event_team_id: string
          match_id: string
          position: number
          updated_at?: string
        }
        Update: {
          alliance?: Database["public"]["Enums"]["alliance_color"]
          created_at?: string
          event_id?: string
          event_team_id?: string
          match_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_alliance_teams_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_alliance_teams_event_match_fkey"
            columns: ["event_id", "match_id"]
            isOneToOne: false
            referencedRelation: "qualification_matches"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "match_alliance_teams_event_team_fkey"
            columns: ["event_id", "event_team_id"]
            isOneToOne: false
            referencedRelation: "event_teams"
            referencedColumns: ["event_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      qualification_matches: {
        Row: {
          created_at: string
          division_id: string
          event_id: string
          field_name: string | null
          id: string
          match_number: number
          scheduled_at: string | null
          source: Database["public"]["Enums"]["event_source"]
          updated_at: string
          vex_match_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          division_id: string
          event_id: string
          field_name?: string | null
          id?: string
          match_number: number
          scheduled_at?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          updated_at?: string
          vex_match_id?: string | null
        }
        Update: {
          created_at?: string
          division_id?: string
          event_id?: string
          field_name?: string | null
          id?: string
          match_number?: number
          scheduled_at?: string | null
          source?: Database["public"]["Enums"]["event_source"]
          updated_at?: string
          vex_match_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qualification_matches_event_division_fkey"
            columns: ["event_id", "division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "qualification_matches_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      scout_invitation_teams: {
        Row: {
          created_at: string
          invitation_id: string
          silver_owl_team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invitation_id: string
          silver_owl_team_id: string
        }
        Update: {
          created_at?: string
          invitation_id?: string
          silver_owl_team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scout_invitation_teams_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "scout_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scout_invitation_teams_silver_owl_team_id_fkey"
            columns: ["silver_owl_team_id"]
            isOneToOne: false
            referencedRelation: "silver_owl_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      scout_invitations: {
        Row: {
          accepted_at: string | null
          accepted_profile_id: string | null
          activation_code_hash: string | null
          activation_code_set_at: string | null
          activation_failed_attempts: number
          cancelled_at: string | null
          created_at: string
          display_name: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          last_send_error: string | null
          last_sent_at: string | null
          send_count: number
          status: Database["public"]["Enums"]["invitation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_profile_id?: string | null
          activation_code_hash?: string | null
          activation_code_set_at?: string | null
          activation_failed_attempts?: number
          cancelled_at?: string | null
          created_at?: string
          display_name: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_send_error?: string | null
          last_sent_at?: string | null
          send_count?: number
          status?: Database["public"]["Enums"]["invitation_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_profile_id?: string | null
          activation_code_hash?: string | null
          activation_code_set_at?: string | null
          activation_failed_attempts?: number
          cancelled_at?: string | null
          created_at?: string
          display_name?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_send_error?: string | null
          last_sent_at?: string | null
          send_count?: number
          status?: Database["public"]["Enums"]["invitation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scout_invitations_accepted_profile_id_fkey"
            columns: ["accepted_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scout_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scouting_notes: {
        Row: {
          author_name: string
          body: string
          category: string
          created_at: string
          created_by: string
          event_id: string
          event_team_id: string | null
          id: string
          silver_owl_team_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body: string
          category: string
          created_at?: string
          created_by?: string
          event_id: string
          event_team_id?: string | null
          id?: string
          silver_owl_team_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          author_name?: string
          body?: string
          category?: string
          created_at?: string
          created_by?: string
          event_id?: string
          event_team_id?: string | null
          id?: string
          silver_owl_team_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scouting_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_notes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_notes_event_team_fkey"
            columns: ["event_id", "event_team_id"]
            isOneToOne: false
            referencedRelation: "event_teams"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "scouting_notes_silver_owl_team_id_fkey"
            columns: ["silver_owl_team_id"]
            isOneToOne: false
            referencedRelation: "silver_owl_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scouting_reports: {
        Row: {
          author_name: string
          colour: string | null
          created_at: string
          created_by: string
          division_id: string
          event_id: string
          event_team_id: string
          id: string
          match_id: string
          max_stack_height: number | null
          notes: string | null
          outcome: string | null
          pace: string | null
          pins: number
          positioning: string | null
          silver_owl_team_id: string
          strategy: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          colour?: string | null
          created_at?: string
          created_by?: string
          division_id: string
          event_id: string
          event_team_id: string
          id?: string
          match_id: string
          max_stack_height?: number | null
          notes?: string | null
          outcome?: string | null
          pace?: string | null
          pins?: number
          positioning?: string | null
          silver_owl_team_id: string
          strategy?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          author_name?: string
          colour?: string | null
          created_at?: string
          created_by?: string
          division_id?: string
          event_id?: string
          event_team_id?: string
          id?: string
          match_id?: string
          max_stack_height?: number | null
          notes?: string | null
          outcome?: string | null
          pace?: string | null
          pins?: number
          positioning?: string | null
          silver_owl_team_id?: string
          strategy?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scouting_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_reports_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_reports_event_team_fkey"
            columns: ["event_id", "event_team_id"]
            isOneToOne: false
            referencedRelation: "event_teams"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "scouting_reports_match_fkey"
            columns: ["event_id", "division_id", "match_id"]
            isOneToOne: false
            referencedRelation: "qualification_matches"
            referencedColumns: ["event_id", "division_id", "id"]
          },
          {
            foreignKeyName: "scouting_reports_silver_owl_team_id_fkey"
            columns: ["silver_owl_team_id"]
            isOneToOne: false
            referencedRelation: "silver_owl_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scouting_reports_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      silver_owl_teams: {
        Row: {
          active: boolean
          created_at: string
          id: string
          team_name: string
          team_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          team_name: string
          team_number: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          team_name?: string
          team_number?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_memberships: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          silver_owl_team_id: string
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          silver_owl_team_id: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          silver_owl_team_id?: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_memberships_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_memberships_silver_owl_team_id_fkey"
            columns: ["silver_owl_team_id"]
            isOneToOne: false
            referencedRelation: "silver_owl_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_scouting_status: {
        Row: {
          created_at: string
          dnp: boolean
          event_id: string
          event_team_id: string
          flagged: boolean
          silver_owl_team_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dnp?: boolean
          event_id: string
          event_team_id: string
          flagged?: boolean
          silver_owl_team_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          dnp?: boolean
          event_id?: string
          event_team_id?: string
          flagged?: boolean
          silver_owl_team_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_scouting_status_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_scouting_status_event_team_fkey"
            columns: ["event_id", "event_team_id"]
            isOneToOne: false
            referencedRelation: "event_teams"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "team_scouting_status_silver_owl_team_id_fkey"
            columns: ["silver_owl_team_id"]
            isOneToOne: false
            referencedRelation: "silver_owl_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_scouting_status_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      claim_my_scout_invitations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      generate_scout_activation_code: {
        Args: { _invitation_id: string }
        Returns: string
      }
      list_scout_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          email: string
          registered_at: string
          user_id: string
        }[]
      }
      onboard_scout: {
        Args: { _display_name: string; _email: string; _team_ids: string[] }
        Returns: {
          outcome: string
          scout_invitation_id: string
          scout_profile_id: string
        }[]
      }
      save_qualification_match: {
        Args: {
          _blue: string[]
          _division_id: string
          _event_id: string
          _field_name: string
          _match_id: string
          _match_number: number
          _red: string[]
          _scheduled_at: string
        }
        Returns: string
      }
      update_scout_invitation: {
        Args: {
          _display_name: string
          _invitation_id: string
          _team_ids: string[]
        }
        Returns: undefined
      }
      verify_scout_activation: {
        Args: { _code: string; _email: string; _name: string }
        Returns: {
          existing_user_id: string
          invitation_id: string
          invited_name: string
        }[]
      }
    }
    Enums: {
      alliance_color: "red" | "blue"
      app_role: "coach" | "scout"
      event_source: "vex_import" | "manual"
      event_status: "upcoming" | "active" | "completed" | "cancelled"
      invitation_status:
        | "pending"
        | "accepted"
        | "expired"
        | "cancelled"
        | "failed"
      membership_status: "active" | "inactive"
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
      alliance_color: ["red", "blue"],
      app_role: ["coach", "scout"],
      event_source: ["vex_import", "manual"],
      event_status: ["upcoming", "active", "completed", "cancelled"],
      invitation_status: [
        "pending",
        "accepted",
        "expired",
        "cancelled",
        "failed",
      ],
      membership_status: ["active", "inactive"],
    },
  },
} as const
