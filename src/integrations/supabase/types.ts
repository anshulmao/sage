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
      activities: {
        Row: {
          activity_type: string
          id: string
          linked_id: string | null
          logged_at: string
          metadata: Json
          summary: string | null
          title: string
          user_id: string
        }
        Insert: {
          activity_type: string
          id?: string
          linked_id?: string | null
          logged_at?: string
          metadata?: Json
          summary?: string | null
          title: string
          user_id: string
        }
        Update: {
          activity_type?: string
          id?: string
          linked_id?: string | null
          logged_at?: string
          metadata?: Json
          summary?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_insights: {
        Row: {
          content: string
          expires_at: string | null
          generated_at: string
          id: string
          insight_type: string
          is_read: boolean
          severity: string
          user_id: string
        }
        Insert: {
          content: string
          expires_at?: string | null
          generated_at?: string
          id?: string
          insight_type: string
          is_read?: boolean
          severity?: string
          user_id: string
        }
        Update: {
          content?: string
          expires_at?: string | null
          generated_at?: string
          id?: string
          insight_type?: string
          is_read?: boolean
          severity?: string
          user_id?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          confirmation_code: string
          consultation_type: string
          created_at: string
          doctor_name: string | null
          id: string
          preferred_date: string
          preferred_time_slot: string
          reason: string | null
          specialty: string
          status: string
          user_id: string
        }
        Insert: {
          confirmation_code: string
          consultation_type?: string
          created_at?: string
          doctor_name?: string | null
          id?: string
          preferred_date: string
          preferred_time_slot: string
          reason?: string | null
          specialty: string
          status?: string
          user_id: string
        }
        Update: {
          confirmation_code?: string
          consultation_type?: string
          created_at?: string
          doctor_name?: string | null
          id?: string
          preferred_date?: string
          preferred_time_slot?: string
          reason?: string | null
          specialty?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_sessions: {
        Row: {
          ended_at: string | null
          id: string
          message_count: number
          messages: Json
          session_summary: string | null
          started_at: string
          user_id: string
        }
        Insert: {
          ended_at?: string | null
          id?: string
          message_count?: number
          messages?: Json
          session_summary?: string | null
          started_at?: string
          user_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          message_count?: number
          messages?: Json
          session_summary?: string | null
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          ai_summary: string | null
          condition_metrics: Json
          dynamic_answers: Json
          id: string
          logged_at: string
          medications_taken: Json
          mood_score: number | null
          pain_score: number | null
          streak_day: number | null
          symptoms: string[]
          user_id: string
        }
        Insert: {
          ai_summary?: string | null
          condition_metrics?: Json
          dynamic_answers?: Json
          id?: string
          logged_at?: string
          medications_taken?: Json
          mood_score?: number | null
          pain_score?: number | null
          streak_day?: number | null
          symptoms?: string[]
          user_id: string
        }
        Update: {
          ai_summary?: string | null
          condition_metrics?: Json
          dynamic_answers?: Json
          id?: string
          logged_at?: string
          medications_taken?: Json
          mood_score?: number | null
          pain_score?: number | null
          streak_day?: number | null
          symptoms?: string[]
          user_id?: string
        }
        Relationships: []
      }
      condition_milestones: {
        Row: {
          condition_id: string
          created_at: string
          id: string
          notes: string | null
          occurred_at: string
          title: string
          user_id: string
        }
        Insert: {
          condition_id: string
          created_at?: string
          id?: string
          notes?: string | null
          occurred_at: string
          title: string
          user_id: string
        }
        Update: {
          condition_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          occurred_at?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      conditions: {
        Row: {
          condition_type: string
          created_at: string
          diagnosis_date: string | null
          id: string
          label: string | null
          notes: string | null
          source: string
          status: string
          user_id: string
        }
        Insert: {
          condition_type: string
          created_at?: string
          diagnosis_date?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          source?: string
          status?: string
          user_id: string
        }
        Update: {
          condition_type?: string
          created_at?: string
          diagnosis_date?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          source?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          actionable_steps: string[]
          ai_summary: string | null
          category: string
          document_label: string | null
          extracted_findings: Json
          file_path: string
          file_type: string | null
          id: string
          uploaded_at: string
          user_id: string
        }
        Insert: {
          actionable_steps?: string[]
          ai_summary?: string | null
          category?: string
          document_label?: string | null
          extracted_findings?: Json
          file_path: string
          file_type?: string | null
          id?: string
          uploaded_at?: string
          user_id: string
        }
        Update: {
          actionable_steps?: string[]
          ai_summary?: string | null
          category?: string
          document_label?: string | null
          extracted_findings?: Json
          file_path?: string
          file_type?: string | null
          id?: string
          uploaded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      medications: {
        Row: {
          created_at: string
          dosage: string | null
          duration_days: number | null
          frequency: string | null
          id: string
          is_active: boolean
          name: string
          source: string
          start_date: string | null
          times_of_day: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          dosage?: string | null
          duration_days?: number | null
          frequency?: string | null
          id?: string
          is_active?: boolean
          name: string
          source?: string
          start_date?: string | null
          times_of_day?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          dosage?: string | null
          duration_days?: number | null
          frequency?: string | null
          id?: string
          is_active?: boolean
          name?: string
          source?: string
          start_date?: string | null
          times_of_day?: string[]
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_label: string | null
          action_route: string | null
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          kind: string
          related_id: string | null
          severity: string
          title: string
          user_id: string
        }
        Insert: {
          action_label?: string | null
          action_route?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          kind: string
          related_id?: string | null
          severity?: string
          title: string
          user_id: string
        }
        Update: {
          action_label?: string | null
          action_route?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          related_id?: string | null
          severity?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_profiles: {
        Row: {
          baseline_diastolic: number | null
          baseline_glucose: number | null
          baseline_systolic: number | null
          blood_type: string | null
          created_at: string
          date_of_birth: string | null
          height_cm: number | null
          id: string
          last_checkin_at: string | null
          name: string | null
          onboarded: boolean
          sage_system_prompt: string | null
          sex: string | null
          streak_count: number
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          baseline_diastolic?: number | null
          baseline_glucose?: number | null
          baseline_systolic?: number | null
          blood_type?: string | null
          created_at?: string
          date_of_birth?: string | null
          height_cm?: number | null
          id: string
          last_checkin_at?: string | null
          name?: string | null
          onboarded?: boolean
          sage_system_prompt?: string | null
          sex?: string | null
          streak_count?: number
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          baseline_diastolic?: number | null
          baseline_glucose?: number | null
          baseline_systolic?: number | null
          blood_type?: string | null
          created_at?: string
          date_of_birth?: string | null
          height_cm?: number | null
          id?: string
          last_checkin_at?: string | null
          name?: string | null
          onboarded?: boolean
          sage_system_prompt?: string | null
          sex?: string | null
          streak_count?: number
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      visits: {
        Row: {
          condition_id: string | null
          created_at: string
          doctor_name: string | null
          extracted_data: Json
          id: string
          is_upcoming: boolean
          recording_url: string | null
          specialty: string | null
          transcript: string | null
          user_id: string
          visited_at: string
        }
        Insert: {
          condition_id?: string | null
          created_at?: string
          doctor_name?: string | null
          extracted_data?: Json
          id?: string
          is_upcoming?: boolean
          recording_url?: string | null
          specialty?: string | null
          transcript?: string | null
          user_id: string
          visited_at?: string
        }
        Update: {
          condition_id?: string | null
          created_at?: string
          doctor_name?: string | null
          extracted_data?: Json
          id?: string
          is_upcoming?: boolean
          recording_url?: string | null
          specialty?: string | null
          transcript?: string | null
          user_id?: string
          visited_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
