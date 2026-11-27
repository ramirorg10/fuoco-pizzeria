// Tipos de la base de datos con el formato de `supabase gen types typescript`.
// Mantener sincronizado con supabase/migrations (directriz D-13).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Enums = {
  staff_role: "admin" | "mozo";
  product_category: "pizza" | "bebida";
  session_status: "open" | "bill_requested" | "closed";
  order_status: "received" | "preparing" | "delivered" | "cancelled";
  call_kind: "waiter" | "bill";
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "13.0.5" };
  public: {
    Tables: {
      staff: {
        Row: { user_id: string; role: Enums["staff_role"]; display_name: string; created_at: string };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string;
          category: Enums["product_category"];
          price_cents: number;
          stock: number | null;
          is_active: boolean;
          position: number;
          /** Valores permitidos: ver `DIETARY_TAGS` (check en la BD). */
          dietary: string[];
          /** Valores permitidos: ver `ALLERGENS` (check en la BD). */
          allergens: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          description?: string;
          category: Enums["product_category"];
          price_cents: number;
          stock?: number | null;
          is_active?: boolean;
          position?: number;
          dietary?: string[];
          allergens?: string[];
        };
        Update: {
          name?: string;
          description?: string;
          category?: Enums["product_category"];
          price_cents?: number;
          stock?: number | null;
          is_active?: boolean;
          position?: number;
          dietary?: string[];
          allergens?: string[];
        };
        Relationships: [];
      };
      dining_tables: {
        Row: { id: string; number: number; seats: number; token: string; is_active: boolean; created_at: string };
        Insert: { number: number; seats?: number; is_active?: boolean };
        Update: { number?: number; seats?: number; is_active?: boolean };
        Relationships: [];
      };
      table_sessions: {
        Row: {
          id: string;
          table_id: string;
          status: Enums["session_status"];
          opened_at: string;
          bill_requested_at: string | null;
          closed_at: string | null;
          closed_by: string | null;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [
          { foreignKeyName: "table_sessions_table_id_fkey"; columns: ["table_id"]; isOneToOne: false; referencedRelation: "dining_tables"; referencedColumns: ["id"] },
        ];
      };
      orders: {
        Row: {
          id: string;
          session_id: string;
          table_id: string;
          status: Enums["order_status"];
          notes: string | null;
          total_cents: number;
          created_at: string;
          updated_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [
          { foreignKeyName: "orders_session_id_fkey"; columns: ["session_id"]; isOneToOne: false; referencedRelation: "table_sessions"; referencedColumns: ["id"] },
          { foreignKeyName: "orders_table_id_fkey"; columns: ["table_id"]; isOneToOne: false; referencedRelation: "dining_tables"; referencedColumns: ["id"] },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          product_name: string;
          unit_price_cents: number;
          quantity: number;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [
          { foreignKeyName: "order_items_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "order_items_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      waiter_calls: {
        Row: {
          id: string;
          session_id: string;
          table_id: string;
          kind: Enums["call_kind"];
          created_at: string;
          attended_at: string | null;
          attended_by: string | null;
          note: string | null;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [
          { foreignKeyName: "waiter_calls_session_id_fkey"; columns: ["session_id"]; isOneToOne: false; referencedRelation: "table_sessions"; referencedColumns: ["id"] },
          { foreignKeyName: "waiter_calls_table_id_fkey"; columns: ["table_id"]; isOneToOne: false; referencedRelation: "dining_tables"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      get_table_state: { Args: { p_token: string }; Returns: Json };
      place_order: { Args: { p_token: string; p_items: Json; p_notes?: string | null }; Returns: Json };
      call_waiter: { Args: { p_token: string; p_note?: string | null }; Returns: string };
      request_bill: { Args: { p_token: string }; Returns: string };
      staff_role: { Args: Record<PropertyKey, never>; Returns: Enums["staff_role"] | null };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      set_order_status: { Args: { p_order_id: string; p_status: Enums["order_status"] }; Returns: undefined };
      attend_call: { Args: { p_call_id: string }; Returns: undefined };
      close_session: { Args: { p_session_id: string }; Returns: undefined };
      adjust_stock: { Args: { p_product_id: string; p_delta: number }; Returns: number };
      rotate_table_token: { Args: { p_table_id: string }; Returns: string };
      table_tokens: { Args: Record<PropertyKey, never>; Returns: { id: string; token: string }[] };
      delete_table: { Args: { p_table_id: string }; Returns: undefined };
    };
    Enums: Enums;
    CompositeTypes: { [_ in never]: never };
  };
};
