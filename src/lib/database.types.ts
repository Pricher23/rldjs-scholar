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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      institutions: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      original_works: {
        Row: {
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          title: string
        }
        Update: {
          id?: string
          title?: string
        }
        Relationships: []
      }
      other_names: {
        Row: {
          id: string
          lang: Database["public"]["Enums"]["name_lang"]
          name: string
          original_work_id: string | null
          person_id: string | null
          subject_id: string | null
          work_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          lang: Database["public"]["Enums"]["name_lang"]
          name: string
          original_work_id?: string | null
          person_id?: string | null
          subject_id?: string | null
          work_id?: string | null
        }
        Update: {
          id?: string
          lang?: Database["public"]["Enums"]["name_lang"]
          name?: string
          original_work_id?: string | null
          person_id?: string | null
          subject_id?: string | null
          work_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "other_names_original_work_id_fkey"
            columns: ["original_work_id"]
            isOneToOne: false
            referencedRelation: "original_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "other_names_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "other_names_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "other_names_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "other_names_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          birth_year: number | null
          created_at: string
          dates_note: string | null
          death_year: number | null
          family_name: string
          given_name: string
          id: string
          name_order: Database["public"]["Enums"]["name_order"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_year?: number | null
          created_at?: string
          dates_note?: string | null
          death_year?: number | null
          family_name: string
          given_name?: string
          id?: string
          name_order?: Database["public"]["Enums"]["name_order"]
          updated_at?: string
        }
        Update: {
          birth_year?: number | null
          created_at?: string
          dates_note?: string | null
          death_year?: number | null
          family_name?: string
          given_name?: string
          id?: string
          name_order?: Database["public"]["Enums"]["name_order"]
          updated_at?: string
        }
        Relationships: []
      }
      review_items: {
        Row: {
          current_value: string
          explanation: string
          field: string
          id: string
          kind: Database["public"]["Enums"]["review_kind"]
          person_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["review_status"]
          suggested_value: string
          work_id: string | null
        }
        ComputedFields: never
        Insert: {
          current_value?: string
          explanation?: string
          field: string
          id?: string
          kind: Database["public"]["Enums"]["review_kind"]
          person_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          suggested_value?: string
          work_id?: string | null
        }
        Update: {
          current_value?: string
          explanation?: string
          field?: string
          id?: string
          kind?: Database["public"]["Enums"]["review_kind"]
          person_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          suggested_value?: string
          work_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_items_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_items_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "review_items_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          value_en: string
          value_ro: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value_en?: string
          value_ro?: string
        }
        Update: {
          key?: string
          value_en?: string
          value_ro?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      work_files: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string
          rights_note: string | null
          size_bytes: number
          storage_path: string
          visibility: Database["public"]["Enums"]["file_visibility"]
          work_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          rights_note?: string | null
          size_bytes: number
          storage_path: string
          visibility?: Database["public"]["Enums"]["file_visibility"]
          work_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          rights_note?: string | null
          size_bytes?: number
          storage_path?: string
          visibility?: Database["public"]["Enums"]["file_visibility"]
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_files_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "work_files_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_institutions: {
        Row: {
          institution_id: string
          role: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          institution_id: string
          role?: string
          work_id: string
        }
        Update: {
          institution_id?: string
          role?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_institutions_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_institutions_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "work_institutions_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_originals: {
        Row: {
          original_work_id: string
          position: number
          work_id: string
        }
        ComputedFields: never
        Insert: {
          original_work_id: string
          position?: number
          work_id: string
        }
        Update: {
          original_work_id?: string
          position?: number
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_originals_original_work_id_fkey"
            columns: ["original_work_id"]
            isOneToOne: false
            referencedRelation: "original_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_originals_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "work_originals_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_people: {
        Row: {
          person_id: string
          position: number
          role: Database["public"]["Enums"]["person_role"]
          work_id: string
        }
        ComputedFields: never
        Insert: {
          person_id: string
          position?: number
          role: Database["public"]["Enums"]["person_role"]
          work_id: string
        }
        Update: {
          person_id?: string
          position?: number
          role?: Database["public"]["Enums"]["person_role"]
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_people_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_people_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "work_people_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_subjects: {
        Row: {
          subject_id: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          subject_id: string
          work_id: string
        }
        Update: {
          subject_id?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_subjects_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "work_subjects_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      works: {
        Row: {
          container_title: string | null
          contents: string | null
          created_at: string
          edition: string | null
          id: string
          isbn: string | null
          issn: string | null
          issue: string | null
          needs_review: boolean
          notes: string | null
          page_range: string | null
          pages: string | null
          place: string | null
          public_id: string
          publisher: string | null
          series: string | null
          series_number: string | null
          title: string
          translated_from: string | null
          type: Database["public"]["Enums"]["work_type"]
          updated_at: string
          url: string | null
          volumes: number | null
          year: number | null
          year_note: string | null
        }
        ComputedFields: never
        Insert: {
          container_title?: string | null
          contents?: string | null
          created_at?: string
          edition?: string | null
          id?: string
          isbn?: string | null
          issn?: string | null
          issue?: string | null
          needs_review?: boolean
          notes?: string | null
          page_range?: string | null
          pages?: string | null
          place?: string | null
          public_id?: string
          publisher?: string | null
          series?: string | null
          series_number?: string | null
          title: string
          translated_from?: string | null
          type: Database["public"]["Enums"]["work_type"]
          updated_at?: string
          url?: string | null
          volumes?: number | null
          year?: number | null
          year_note?: string | null
        }
        Update: {
          container_title?: string | null
          contents?: string | null
          created_at?: string
          edition?: string | null
          id?: string
          isbn?: string | null
          issn?: string | null
          issue?: string | null
          needs_review?: boolean
          notes?: string | null
          page_range?: string | null
          pages?: string | null
          place?: string | null
          public_id?: string
          publisher?: string | null
          series?: string | null
          series_number?: string | null
          title?: string
          translated_from?: string | null
          type?: Database["public"]["Enums"]["work_type"]
          updated_at?: string
          url?: string | null
          volumes?: number | null
          year?: number | null
          year_note?: string | null
        }
        Relationships: []
      }
      works_internal: {
        Row: {
          comments: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          comments?: string
          work_id: string
        }
        Update: {
          comments?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "works_internal_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: true
            referencedRelation: "work_search_docs"
            referencedColumns: ["work_id"]
          },
          {
            foreignKeyName: "works_internal_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: true
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      work_search_docs: {
        Row: {
          doc: string | null
          title: string | null
          work_id: string | null
        }
        ComputedFields: never
        Insert: {
          doc?: never
          title?: never
          work_id?: string | null
        }
        Update: {
          doc?: never
          title?: never
          work_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      answer_question: {
        Args: { answer: string; item: string }
        Returns: undefined
      }
      can_read_file: { Args: { file_id: string }; Returns: boolean }
      close_question: {
        Args: {
          item: string
          outcome: Database["public"]["Enums"]["review_status"]
        }
        Returns: undefined
      }
      has_role: {
        Args: { wanted: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      matched_other_name: {
        Args: { query: string; target: string }
        Returns: {
          lang: Database["public"]["Enums"]["name_lang"]
          name: string
        }[]
      }
      merge_people: {
        Args: { keep: string; remove: string }
        Returns: undefined
      }
      normalize_text: { Args: { value: string }; Returns: string }
      refresh_needs_review: { Args: { target: string }; Returns: undefined }
      require_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
      save_work: { Args: { payload: Json }; Returns: string }
      search_facets: {
        Args: {
          has_file?: boolean
          languages?: string[]
          query?: string
          subject_ids?: string[]
          types?: Database["public"]["Enums"]["work_type"][]
          year_from?: number
          year_to?: number
        }
        Returns: {
          count: number
          facet: string
          label: string
          value: string
        }[]
      }
      search_matches: {
        Args: {
          has_file?: boolean
          languages?: string[]
          query?: string
          subject_ids?: string[]
          types?: Database["public"]["Enums"]["work_type"][]
          year_from?: number
          year_to?: number
        }
        Returns: {
          score: number
          work_id: string
        }[]
      }
      search_works: {
        Args: {
          has_file?: boolean
          languages?: string[]
          page?: number
          page_size?: number
          query?: string
          sort?: string
          subject_ids?: string[]
          types?: Database["public"]["Enums"]["work_type"][]
          year_from?: number
          year_to?: number
        }
        Returns: {
          matched_lang: Database["public"]["Enums"]["name_lang"]
          matched_name: string
          score: number
          total_count: number
          work_id: string
        }[]
      }
      sync_work_public_id_seq: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      app_role: "admin"
      file_visibility: "public" | "admin"
      name_lang: "en" | "ja" | "ro"
      name_order: "family_first" | "given_first"
      person_role:
        | "author"
        | "translator"
        | "editor"
        | "container_editor"
        | "series_editor"
        | "subject"
      review_kind:
        | "diacritics"
        | "unknown_value"
        | "name_merge"
        | "translated_from"
        | "name_order"
        | "other_name"
        | "other"
      review_status: "open" | "accepted" | "edited" | "rejected"
      work_type:
        | "book"
        | "edited_book"
        | "book_chapter"
        | "journal_article"
        | "journal"
        | "dictionary"
        | "textbook"
        | "dissertation"
        | "cd_rom"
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
      app_role: ["admin"],
      file_visibility: ["public", "admin"],
      name_lang: ["en", "ja", "ro"],
      name_order: ["family_first", "given_first"],
      person_role: [
        "author",
        "translator",
        "editor",
        "container_editor",
        "series_editor",
        "subject",
      ],
      review_kind: [
        "diacritics",
        "unknown_value",
        "name_merge",
        "translated_from",
        "name_order",
        "other_name",
        "other",
      ],
      review_status: ["open", "accepted", "edited", "rejected"],
      work_type: [
        "book",
        "edited_book",
        "book_chapter",
        "journal_article",
        "journal",
        "dictionary",
        "textbook",
        "dissertation",
        "cd_rom",
      ],
    },
  },
} as const
