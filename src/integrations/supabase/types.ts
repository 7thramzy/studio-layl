export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      admin_users: {
        Row: {id:string;username:string;password_hash:string;display_name:string;role:"admin"|"editor"|"viewer";is_active:boolean;created_at:string;last_login_at:string|null};
        Insert: {id?:string;username:string;password_hash:string;display_name?:string;role?:"admin"|"editor"|"viewer";is_active?:boolean;created_at?:string;last_login_at?:string|null};
        Update: {id?:string;username?:string;password_hash?:string;display_name?:string;role?:"admin"|"editor"|"viewer";is_active?:boolean;created_at?:string;last_login_at?:string|null};
        Relationships:[];
      };
      admin_sessions: {
        Row: {token_hash:string;user_id:string;expires_at:string;created_at:string;revoked_at:string|null};
        Insert: {token_hash:string;user_id:string;expires_at:string;created_at?:string;revoked_at?:string|null};
        Update: {token_hash?:string;user_id?:string;expires_at?:string;created_at?:string;revoked_at?:string|null};
        Relationships:[];
      };
      showcase_items: {
        Row: {id:string;kind:"artist"|"occasion";name:string;slug:string;description:string;image_url:string;search_term:string;track_id:string|null;sort_order:number;is_active:boolean;created_at:string;updated_at:string};
        Insert: {id?:string;kind:"artist"|"occasion";name:string;slug:string;description?:string;image_url?:string;search_term?:string;track_id?:string|null;sort_order?:number;is_active?:boolean;created_at?:string;updated_at?:string};
        Update: {id?:string;kind?:"artist"|"occasion";name?:string;slug?:string;description?:string;image_url?:string;search_term?:string;track_id?:string|null;sort_order?:number;is_active?:boolean;created_at?:string;updated_at?:string};
        Relationships:[{foreignKeyName:"showcase_items_track_id_fkey";columns:["track_id"];isOneToOne:false;referencedRelation:"tracks";referencedColumns:["id"]}];
      };
      site_content: {
        Row: { content_key: string; label: string; section: string; content_value: string; is_public: boolean; sort_order: number; updated_at: string };
        Insert: { content_key: string; label: string; section?: string; content_value?: string; is_public?: boolean; sort_order?: number; updated_at?: string };
        Update: { content_key?: string; label?: string; section?: string; content_value?: string; is_public?: boolean; sort_order?: number; updated_at?: string };
        Relationships: [];
      };
      categories: {
        Row:{id:string;name:string;slug:string;subtitle:string;cover_image_url:string;sort_order:number;is_active:boolean;created_at:string;updated_at:string};
        Insert:{id?:string;name:string;slug:string;subtitle?:string;cover_image_url?:string;sort_order?:number;is_active?:boolean;created_at?:string;updated_at?:string};
        Update:{id?:string;name?:string;slug?:string;subtitle?:string;cover_image_url?:string;sort_order?:number;is_active?:boolean;created_at?:string;updated_at?:string};
        Relationships:[];
      };
      hero_slides: {
        Row: {
          id: string;
          kicker: string;
          title: string;
          body: string;
          cta_label: string;
          cta_action: string;
          target_category_id: string | null;
          image_url: string | null;
          mobile_image_url: string | null;
          preview_track_id: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          kicker: string;
          title: string;
          body?: string;
          cta_label?: string;
          cta_action?: string;
          target_category_id?: string | null;
          image_url?: string | null;
          mobile_image_url?: string | null;
          preview_track_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          kicker?: string;
          title?: string;
          body?: string;
          cta_label?: string;
          cta_action?: string;
          target_category_id?: string | null;
          image_url?: string | null;
          mobile_image_url?: string | null;
          preview_track_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hero_slides_target_category_id_fkey";
            columns: ["target_category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hero_slides_preview_track_id_fkey";
            columns: ["preview_track_id"];
            isOneToOne: false;
            referencedRelation: "tracks";
            referencedColumns: ["id"];
          }
        ];
      };
      mood_requests: {
        Row: {
          created_at: string;
          id: string;
          mood: string;
          picks: Json;
        };
        Insert: {
          created_at?: string;
          id?: string;
          mood: string;
          picks?: Json;
        };
        Update: {
          created_at?: string;
          id?: string;
          mood?: string;
          picks?: Json;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          admin_notes: string;
          bride_name: string;
          groom_name: string;
          country: string;
          execution_mode: string;
          created_at: string;
          details: string;
          event_date: string | null;
          id: string;
          name: string;
          order_number: string;
          occasion: string;
          work_type: string;
          version: string;
          addons: string[];
          reference: string;
          status: string;
          phone: string;
          items: Json;
          total_amount: number;
          archived_at: string | null;
        };
        Insert: {
          admin_notes?: string;
          bride_name?: string;
          groom_name?: string;
          country?: string;
          execution_mode?: string;
          created_at?: string;
          details?: string;
          event_date?: string | null;
          id?: string;
          name: string;
          order_number?: string;
          occasion?: string;
          work_type: string;
          version?: string;
          addons?: string[];
          reference?: string;
          status?: string;
          phone?: string;
          items?: Json;
          total_amount?: number;
          archived_at?: string | null;
        };
        Update: {
          admin_notes?: string;
          bride_name?: string;
          groom_name?: string;
          country?: string;
          execution_mode?: string;
          created_at?: string;
          details?: string;
          event_date?: string | null;
          id?: string;
          name?: string;
          order_number?: string;
          occasion?: string;
          work_type?: string;
          version?: string;
          addons?: string[];
          reference?: string;
          status?: string;
          phone?: string;
          items?: Json;
          total_amount?: number;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      order_status_history: {
        Row: { id:number; order_id:string; old_status:string|null; new_status:string; changed_by:string|null; created_at:string };
        Insert: { id?:number; order_id:string; old_status?:string|null; new_status:string; changed_by?:string|null; created_at?:string };
        Update: { id?:number; order_id?:string; old_status?:string|null; new_status?:string; changed_by?:string|null; created_at?:string };
        Relationships: [];
      };
      tracks: {
        Row: {
          audio_path: string | null;
          media_type: "audio" | "video";
          video_path: string | null;
          video_provider: "supabase" | "cloudflare";
          video_uid: string | null;
          video_thumbnail_url: string | null;
          category_id: string | null;
          publication_status: "draft" | "published" | "archived";
          artist_image_url: string | null;
          artist: string;
          artist_id: string | null;
          lyrics: string;
          plays: number;
          price_sar: number | null;
          discount_price_sar: number | null;
          cover_image_url: string | null;
          versions: string[];
          youtube_url: string | null;
          category: string;
          created_at: string;
          description: string;
          duration: string;
          featured: boolean;
          id: string;
          sort_order: number;
          title: string;
        };
        Insert: {
          audio_path?: string | null;
          media_type?: "audio" | "video";
          video_path?: string | null;
          video_provider?: "supabase" | "cloudflare";
          video_uid?: string | null;
          video_thumbnail_url?: string | null;
          category_id?: string | null;
          publication_status?: "draft" | "published" | "archived";
          artist_image_url?: string | null;
          artist?: string;
          artist_id?: string | null;
          lyrics?: string;
          plays?: number;
          price_sar?: number | null;
          discount_price_sar?: number | null;
          cover_image_url?: string | null;
          versions?: string[];
          youtube_url?: string | null;
          category?: string;
          created_at?: string;
          description?: string;
          duration?: string;
          featured?: boolean;
          id?: string;
          sort_order?: number;
          title: string;
        };
        Update: {
          audio_path?: string | null;
          media_type?: "audio" | "video";
          video_path?: string | null;
          video_provider?: "supabase" | "cloudflare";
          video_uid?: string | null;
          video_thumbnail_url?: string | null;
          category_id?: string | null;
          publication_status?: "draft" | "published" | "archived";
          artist_image_url?: string | null;
          artist?: string;
          artist_id?: string | null;
          lyrics?: string;
          plays?: number;
          price_sar?: number | null;
          discount_price_sar?: number | null;
          cover_image_url?: string | null;
          versions?: string[];
          youtube_url?: string | null;
          category?: string;
          created_at?: string;
          description?: string;
          duration?: string;
          featured?: boolean;
          id?: string;
          sort_order?: number;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tracks_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tracks_artist_id_fkey";
            columns: ["artist_id"];
            isOneToOne: false;
            referencedRelation: "showcase_items";
            referencedColumns: ["id"];
          }
        ];
      };
      testimonials: {
        Row: { body: string; city: string; created_at: string; id: string; name: string; status: string };
        Insert: { body: string; city?: string; created_at?: string; id?: string; name: string; status?: string };
        Update: { body?: string; city?: string; created_at?: string; id?: string; name?: string; status?: string };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      consume_order_rate_limit: {
        Args: { p_ip_hash: string; p_limit?: number };
        Returns: boolean;
      };
      consume_audio_preview_limit: {
        Args: { p_key_hash: string; p_limit?: number };
        Returns: boolean;
      };
      increment_plays: {
        Args: { track_id: string };
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const;
