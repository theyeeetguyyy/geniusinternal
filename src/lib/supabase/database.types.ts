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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          direction: string | null
          duration_sec: number | null
          id: string
          lead_id: string | null
          meta: NonNullable<Json>
          occurred_at: string
          outcome: string | null
          project_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          direction?: string | null
          duration_sec?: number | null
          id?: string
          lead_id?: string | null
          meta?: NonNullable<Json>
          occurred_at?: string
          outcome?: string | null
          project_id?: string | null
          type: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          direction?: string | null
          duration_sec?: number | null
          id?: string
          lead_id?: string | null
          meta?: NonNullable<Json>
          occurred_at?: string
          outcome?: string | null
          project_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_outcome_fkey"
            columns: ["outcome"]
            isOneToOne: false
            referencedRelation: "call_outcomes"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "activities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          check_in_at: string
          check_in_lat: number | null
          check_in_lng: number | null
          check_out_at: string | null
          check_out_lat: number | null
          check_out_lng: number | null
          created_at: string
          employee_id: string
          id: string
          note: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          check_in_at?: string
          check_in_lat?: number | null
          check_in_lng?: number | null
          check_out_at?: string | null
          check_out_lat?: number | null
          check_out_lng?: number | null
          created_at?: string
          employee_id?: string
          id?: string
          note?: string | null
          work_date?: string
        }
        Update: {
          check_in_at?: string
          check_in_lat?: number | null
          check_in_lng?: number | null
          check_out_at?: string | null
          check_out_lat?: number | null
          check_out_lng?: number | null
          created_at?: string
          employee_id?: string
          id?: string
          note?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          changes: Json | null
          id: number
          row_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          changes?: Json | null
          id?: never
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          changes?: Json | null
          id?: never
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      call_outcomes: {
        Row: {
          active: boolean
          color: string
          connected: boolean
          key: string
          label: string
          positive: boolean
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string
          connected?: boolean
          key: string
          label: string
          positive?: boolean
          sort?: number
        }
        Update: {
          active?: boolean
          color?: string
          connected?: boolean
          key?: string
          label?: string
          positive?: boolean
          sort?: number
        }
        Relationships: []
      }
      daily_reports: {
        Row: {
          blockers: string | null
          created_at: string
          employee_id: string
          id: string
          mood: number | null
          plan_tomorrow: string | null
          rating: number | null
          report_date: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          stats: NonNullable<Json>
          submitted_at: string | null
          summary: string | null
          updated_at: string
          wins: string | null
        }
        ComputedFields: never
        Insert: {
          blockers?: string | null
          created_at?: string
          employee_id?: string
          id?: string
          mood?: number | null
          plan_tomorrow?: string | null
          rating?: number | null
          report_date?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          stats?: NonNullable<Json>
          submitted_at?: string | null
          summary?: string | null
          updated_at?: string
          wins?: string | null
        }
        Update: {
          blockers?: string | null
          created_at?: string
          employee_id?: string
          id?: string
          mood?: number | null
          plan_tomorrow?: string | null
          rating?: number | null
          report_date?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          stats?: NonNullable<Json>
          submitted_at?: string | null
          summary?: string | null
          updated_at?: string
          wins?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_reports_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_sequences: {
        Row: {
          key: string
          next_value: number
          pad: number
          prefix: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          next_value?: number
          pad?: number
          prefix: string
          updated_at?: string
        }
        Update: {
          key?: string
          next_value?: number
          pad?: number
          prefix?: string
          updated_at?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          kind: string
          mime: string | null
          name: string
          path: string
          size_bytes: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          kind?: string
          mime?: string | null
          name: string
          path: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          kind?: string
          mime?: string | null
          name?: string
          path?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          category: string
          created_at: string
          description: string
          id: string
          mode: string | null
          paid_by: string | null
          paid_on: string
          project_id: string | null
          receipt_path: string | null
          status: string
          updated_at: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          description: string
          id?: string
          mode?: string | null
          paid_by?: string | null
          paid_on?: string
          project_id?: string | null
          receipt_path?: string | null
          status?: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          mode?: string | null
          paid_by?: string | null
          paid_on?: string
          project_id?: string | null
          receipt_path?: string | null
          status?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_sources: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          sort?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      leads: {
        Row: {
          address: string | null
          alt_phone: string | null
          area: string | null
          assigned_to: string | null
          call_count: number
          campaign: string | null
          city: string
          consumer_no: string | null
          created_at: string
          created_by: string | null
          custom: NonNullable<Json>
          discom: string | null
          email: string | null
          expected_close: string | null
          expected_value: number | null
          floors: number | null
          id: string
          last_activity_at: string | null
          last_call_outcome: string | null
          latitude: number | null
          longitude: number | null
          lost_at: string | null
          lost_reason: string | null
          monthly_bill: number | null
          monthly_units: number | null
          name: string
          next_follow_up_at: string | null
          notes: string | null
          phase: string | null
          phone: string
          pincode: string | null
          ref: number
          referred_by: string | null
          required_kw: number | null
          roof_area_sqft: number | null
          roof_type: string | null
          sanctioned_load_kw: number | null
          search: string | null
          segment: string
          source_id: string | null
          stage_id: string
          status: string
          tags: string[]
          temperature: string | null
          updated_at: string
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          alt_phone?: string | null
          area?: string | null
          assigned_to?: string | null
          call_count?: number
          campaign?: string | null
          city?: string
          consumer_no?: string | null
          created_at?: string
          created_by?: string | null
          custom?: NonNullable<Json>
          discom?: string | null
          email?: string | null
          expected_close?: string | null
          expected_value?: number | null
          floors?: number | null
          id?: string
          last_activity_at?: string | null
          last_call_outcome?: string | null
          latitude?: number | null
          longitude?: number | null
          lost_at?: string | null
          lost_reason?: string | null
          monthly_bill?: number | null
          monthly_units?: number | null
          name: string
          next_follow_up_at?: string | null
          notes?: string | null
          phase?: string | null
          phone: string
          pincode?: string | null
          ref?: never
          referred_by?: string | null
          required_kw?: number | null
          roof_area_sqft?: number | null
          roof_type?: string | null
          sanctioned_load_kw?: number | null
          search?: never
          segment?: string
          source_id?: string | null
          stage_id?: string
          status?: string
          tags?: string[]
          temperature?: string | null
          updated_at?: string
          won_at?: string | null
        }
        Update: {
          address?: string | null
          alt_phone?: string | null
          area?: string | null
          assigned_to?: string | null
          call_count?: number
          campaign?: string | null
          city?: string
          consumer_no?: string | null
          created_at?: string
          created_by?: string | null
          custom?: NonNullable<Json>
          discom?: string | null
          email?: string | null
          expected_close?: string | null
          expected_value?: number | null
          floors?: number | null
          id?: string
          last_activity_at?: string | null
          last_call_outcome?: string | null
          latitude?: number | null
          longitude?: number | null
          lost_at?: string | null
          lost_reason?: string | null
          monthly_bill?: number | null
          monthly_units?: number | null
          name?: string
          next_follow_up_at?: string | null
          notes?: string | null
          phase?: string | null
          phone?: string
          pincode?: string | null
          ref?: never
          referred_by?: string | null
          required_kw?: number | null
          roof_area_sqft?: number | null
          roof_type?: string | null
          sanctioned_load_kw?: number | null
          search?: never
          segment?: string
          source_id?: string | null
          stage_id?: string
          status?: string
          tags?: string[]
          temperature?: string | null
          updated_at?: string
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_last_call_outcome_fkey"
            columns: ["last_call_outcome"]
            isOneToOne: false
            referencedRelation: "call_outcomes"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "leads_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "lead_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      lost_reasons: {
        Row: {
          active: boolean
          id: string
          label: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          label: string
          sort?: number
        }
        Update: {
          active?: boolean
          id?: string
          label?: string
          sort?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          lead_id: string | null
          milestone: string | null
          mode: string
          notes: string | null
          project_id: string | null
          quote_id: string | null
          received_by: string | null
          received_on: string
          reference: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          lead_id?: string | null
          milestone?: string | null
          mode?: string
          notes?: string | null
          project_id?: string | null
          quote_id?: string | null
          received_by?: string | null
          received_on?: string
          reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          lead_id?: string | null
          milestone?: string | null
          mode?: string
          notes?: string | null
          project_id?: string | null
          quote_id?: string | null
          received_by?: string | null
          received_on?: string
          reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          description: string
          key: string
          label: string
          module: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          label: string
          module: string
          sort?: number
        }
        Update: {
          description?: string
          key?: string
          label?: string
          module?: string
          sort?: number
        }
        Relationships: []
      }
      pipeline_stages: {
        Row: {
          active: boolean
          color: string
          created_at: string
          id: string
          key: string
          kind: string
          name: string
          probability: number
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          key: string
          kind?: string
          name: string
          probability?: number
          sort?: number
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          key?: string
          kind?: string
          name?: string
          probability?: number
          sort?: number
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          name: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name: string
          sort?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      product_costs: {
        Row: {
          cost_price: number | null
          last_purchase_at: string | null
          last_purchase_price: number | null
          product_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cost_price?: number | null
          last_purchase_at?: string | null
          last_purchase_price?: number | null
          product_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cost_price?: number | null
          last_purchase_at?: string | null
          last_purchase_price?: number | null
          product_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costs_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_price_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: number | null
          note: string | null
          old_value: number | null
          product_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: number | null
          note?: string | null
          old_value?: number | null
          product_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: number | null
          note?: string | null
          old_value?: number | null
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_price_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          brand: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          datasheet_url: string | null
          description: string | null
          gst_rate: number
          hsn_code: string | null
          id: string
          image_url: string | null
          model: string | null
          mrp: number | null
          name: string
          reorder_level: number
          search: string | null
          sell_price: number | null
          sku: string
          specs: NonNullable<Json>
          track_serials: boolean
          track_stock: boolean
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          datasheet_url?: string | null
          description?: string | null
          gst_rate?: number
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          model?: string | null
          mrp?: number | null
          name: string
          reorder_level?: number
          search?: never
          sell_price?: number | null
          sku?: string
          specs?: NonNullable<Json>
          track_serials?: boolean
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          datasheet_url?: string | null
          description?: string | null
          gst_rate?: number
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          model?: string | null
          mrp?: number | null
          name?: string
          reorder_level?: number
          search?: never
          sell_price?: number | null
          sku?: string
          specs?: NonNullable<Json>
          track_serials?: boolean
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          avatar_url: string | null
          created_at: string
          department: string | null
          designation: string | null
          email: string | null
          employee_code: string | null
          full_name: string
          id: string
          joined_on: string | null
          last_seen_at: string | null
          manager_id: string | null
          phone: string | null
          preferences: NonNullable<Json>
          role_id: string | null
          takes_calls: boolean
          targets: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email?: string | null
          employee_code?: string | null
          full_name: string
          id: string
          joined_on?: string | null
          last_seen_at?: string | null
          manager_id?: string | null
          phone?: string | null
          preferences?: NonNullable<Json>
          role_id?: string | null
          takes_calls?: boolean
          targets?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email?: string | null
          employee_code?: string | null
          full_name?: string
          id?: string
          joined_on?: string | null
          last_seen_at?: string | null
          manager_id?: string | null
          phone?: string | null
          preferences?: NonNullable<Json>
          role_id?: string | null
          takes_calls?: boolean
          targets?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_stages: {
        Row: {
          active: boolean
          color: string
          created_at: string
          id: string
          is_final: boolean
          key: string
          name: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          is_final?: boolean
          key: string
          name: string
          sort?: number
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          is_final?: boolean
          key?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      projects: {
        Row: {
          address: string | null
          city: string | null
          client_name: string
          client_phone: string | null
          code: string | null
          completed_at: string | null
          contract_value: number
          created_at: string
          created_by: string | null
          custom: NonNullable<Json>
          discom_application_no: string | null
          id: string
          kwp: number | null
          lead_id: string | null
          manager_id: string | null
          name: string
          net_meter_no: string | null
          notes: string | null
          pmsg_application_no: string | null
          quote_id: string | null
          search: string | null
          stage_id: string | null
          start_date: string
          status: string
          subsidy_amount: number | null
          subsidy_received_on: string | null
          subsidy_status: string
          target_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          client_name: string
          client_phone?: string | null
          code?: string | null
          completed_at?: string | null
          contract_value?: number
          created_at?: string
          created_by?: string | null
          custom?: NonNullable<Json>
          discom_application_no?: string | null
          id?: string
          kwp?: number | null
          lead_id?: string | null
          manager_id?: string | null
          name: string
          net_meter_no?: string | null
          notes?: string | null
          pmsg_application_no?: string | null
          quote_id?: string | null
          search?: never
          stage_id?: string | null
          start_date?: string
          status?: string
          subsidy_amount?: number | null
          subsidy_received_on?: string | null
          subsidy_status?: string
          target_date?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          client_name?: string
          client_phone?: string | null
          code?: string | null
          completed_at?: string | null
          contract_value?: number
          created_at?: string
          created_by?: string | null
          custom?: NonNullable<Json>
          discom_application_no?: string | null
          id?: string
          kwp?: number | null
          lead_id?: string | null
          manager_id?: string | null
          name?: string
          net_meter_no?: string | null
          notes?: string | null
          pmsg_application_no?: string | null
          quote_id?: string | null
          search?: never
          stage_id?: string | null
          start_date?: string
          status?: string
          subsidy_amount?: number | null
          subsidy_received_on?: string | null
          subsidy_status?: string
          target_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_templates: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          description: string
          id: string
          is_default: boolean
          name: string
          segment: string
          sort: number
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          description?: string
          id?: string
          is_default?: boolean
          name: string
          segment?: string
          sort?: number
          theme?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          description?: string
          id?: string
          is_default?: boolean
          name?: string
          segment?: string
          sort?: number
          theme?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_versions: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          id: string
          note: string | null
          quote_id: string
          totals: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data: NonNullable<Json>
          id?: string
          note?: string | null
          quote_id: string
          totals?: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          id?: string
          note?: string | null
          quote_id?: string
          totals?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_versions_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_views: {
        Row: {
          id: string
          ip_hash: string | null
          quote_id: string
          user_agent: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ip_hash?: string | null
          quote_id: string
          user_agent?: string | null
          viewed_at?: string
        }
        Update: {
          id?: string
          ip_hash?: string | null
          quote_id?: string
          user_agent?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_views_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          accepted_at: string | null
          city: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          data: NonNullable<Json>
          id: string
          issue_date: string
          kwp: number | null
          last_viewed_at: string | null
          lead_id: string | null
          net: number | null
          number: string | null
          owner_id: string | null
          pdf_path: string | null
          pdf_version: number | null
          reject_reason: string | null
          rejected_at: string | null
          renders: NonNullable<Json>
          search: string | null
          segment: string
          sent_at: string | null
          share_enabled: boolean
          share_token: string | null
          status: string
          template_id: string | null
          theme: string
          total: number | null
          updated_at: string
          valid_until: string | null
          version: number
          view_count: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          city?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          issue_date?: string
          kwp?: number | null
          last_viewed_at?: string | null
          lead_id?: string | null
          net?: number | null
          number?: string | null
          owner_id?: string | null
          pdf_path?: string | null
          pdf_version?: number | null
          reject_reason?: string | null
          rejected_at?: string | null
          renders?: NonNullable<Json>
          search?: never
          segment?: string
          sent_at?: string | null
          share_enabled?: boolean
          share_token?: string | null
          status?: string
          template_id?: string | null
          theme?: string
          total?: number | null
          updated_at?: string
          valid_until?: string | null
          version?: number
          view_count?: number
        }
        Update: {
          accepted_at?: string | null
          city?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          issue_date?: string
          kwp?: number | null
          last_viewed_at?: string | null
          lead_id?: string | null
          net?: number | null
          number?: string | null
          owner_id?: string | null
          pdf_path?: string | null
          pdf_version?: number | null
          reject_reason?: string | null
          rejected_at?: string | null
          renders?: NonNullable<Json>
          search?: never
          segment?: string
          sent_at?: string | null
          share_enabled?: boolean
          share_token?: string | null
          status?: string
          template_id?: string | null
          theme?: string
          total?: number | null
          updated_at?: string
          valid_until?: string | null
          version?: number
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "quote_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          permission: string
          role_id: string
        }
        Update: {
          permission?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_fkey"
            columns: ["permission"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          color: string
          created_at: string
          description: string
          id: string
          is_default: boolean
          is_owner: boolean
          name: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          is_default?: boolean
          is_owner?: boolean
          name: string
          sort?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          is_default?: boolean
          is_owner?: boolean
          name?: string
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      serial_numbers: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          product_id: string
          project_id: string | null
          serial: string
          status: string
          updated_at: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id: string
          project_id?: string | null
          serial: string
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string
          project_id?: string | null
          serial?: string
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "serial_numbers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "serial_numbers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "serial_numbers_project_fk"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "serial_numbers_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      service_sites: {
        Row: {
          active: boolean
          address: string | null
          amc_amount: number | null
          amc_enabled: boolean
          amc_end: string | null
          amc_frequency: string | null
          amc_start: string | null
          city: string | null
          created_at: string
          created_by: string | null
          customer_name: string
          free_visits: number
          id: string
          install_date: string
          inverter_brand: string | null
          inverter_warranty_years: number | null
          kwp: number | null
          legacy_id: string | null
          notes: string | null
          panel_brand: string | null
          panel_count: number | null
          panel_warranty_years: number | null
          phone: string | null
          project_id: string | null
          search: string | null
          updated_at: string
          visit_every_months: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          amc_amount?: number | null
          amc_enabled?: boolean
          amc_end?: string | null
          amc_frequency?: string | null
          amc_start?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_name: string
          free_visits?: number
          id?: string
          install_date: string
          inverter_brand?: string | null
          inverter_warranty_years?: number | null
          kwp?: number | null
          legacy_id?: string | null
          notes?: string | null
          panel_brand?: string | null
          panel_count?: number | null
          panel_warranty_years?: number | null
          phone?: string | null
          project_id?: string | null
          search?: never
          updated_at?: string
          visit_every_months?: number
        }
        Update: {
          active?: boolean
          address?: string | null
          amc_amount?: number | null
          amc_enabled?: boolean
          amc_end?: string | null
          amc_frequency?: string | null
          amc_start?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string
          free_visits?: number
          id?: string
          install_date?: string
          inverter_brand?: string | null
          inverter_warranty_years?: number | null
          kwp?: number | null
          legacy_id?: string | null
          notes?: string | null
          panel_brand?: string | null
          panel_count?: number | null
          panel_warranty_years?: number | null
          phone?: string | null
          project_id?: string | null
          search?: never
          updated_at?: string
          visit_every_months?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_sites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_sites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      service_visits: {
        Row: {
          charge: number
          created_at: string
          created_by: string | null
          done_date: string | null
          due_date: string
          id: string
          kind: string
          legacy_id: string | null
          notes: string | null
          site_id: string
          status: string
          technician: string | null
          updated_at: string
          visit_no: number | null
        }
        ComputedFields: never
        Insert: {
          charge?: number
          created_at?: string
          created_by?: string | null
          done_date?: string | null
          due_date: string
          id?: string
          kind?: string
          legacy_id?: string | null
          notes?: string | null
          site_id: string
          status?: string
          technician?: string | null
          updated_at?: string
          visit_no?: number | null
        }
        Update: {
          charge?: number
          created_at?: string
          created_by?: string | null
          done_date?: string | null
          due_date?: string
          id?: string
          kind?: string
          legacy_id?: string | null
          notes?: string | null
          site_id?: string
          status?: string
          technician?: string | null
          updated_at?: string
          visit_no?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_visits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_visits_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "service_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_visits_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "service_sites_overview"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_doc_lines: {
        Row: {
          doc_id: string
          gst_rate: number | null
          id: string
          note: string | null
          product_id: string
          qty: number
          rate: number | null
          sort: number
        }
        ComputedFields: never
        Insert: {
          doc_id: string
          gst_rate?: number | null
          id?: string
          note?: string | null
          product_id: string
          qty: number
          rate?: number | null
          sort?: number
        }
        Update: {
          doc_id?: string
          gst_rate?: number | null
          id?: string
          note?: string | null
          product_id?: string
          qty?: number
          rate?: number | null
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_doc_lines_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "stock_docs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_doc_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_doc_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_docs: {
        Row: {
          bill_no: string | null
          created_at: string
          created_by: string | null
          customer_name: string | null
          doc_date: string
          id: string
          item_count: number
          kind: string
          notes: string | null
          number: string | null
          project_id: string | null
          subtotal: number
          supplier_id: string | null
          tax: number
          total: number
          updated_at: string
          updated_by: string | null
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          bill_no?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          doc_date?: string
          id?: string
          item_count?: number
          kind: string
          notes?: string | null
          number?: string | null
          project_id?: string | null
          subtotal?: number
          supplier_id?: string | null
          tax?: number
          total?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id: string
        }
        Update: {
          bill_no?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          doc_date?: string
          id?: string
          item_count?: number
          kind?: string
          notes?: string | null
          number?: string | null
          project_id?: string | null
          subtotal?: number
          supplier_id?: string | null
          tax?: number
          total?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_docs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_docs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_docs_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_docs_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_docs_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          doc_id: string | null
          id: string
          kind: string
          note: string | null
          occurred_at: string
          product_id: string
          project_id: string | null
          qty: number
          reference: string | null
          unit_cost: number | null
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          doc_id?: string | null
          id?: string
          kind: string
          note?: string | null
          occurred_at?: string
          product_id: string
          project_id?: string | null
          qty: number
          reference?: string | null
          unit_cost?: number | null
          warehouse_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          doc_id?: string | null
          id?: string
          kind?: string
          note?: string | null
          occurred_at?: string
          product_id?: string
          project_id?: string | null
          qty?: number
          reference?: string | null
          unit_cost?: number | null
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "stock_docs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_project_fk"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          city: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          gstin: string | null
          id: string
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assigned_to: string
          created_at: string
          created_by: string | null
          done_at: string | null
          due_at: string
          id: string
          lead_id: string | null
          notes: string | null
          outcome_note: string | null
          priority: string
          project_id: string | null
          status: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_at: string
          id?: string
          lead_id?: string | null
          notes?: string | null
          outcome_note?: string | null
          priority?: string
          project_id?: string | null
          status?: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_at?: string
          id?: string
          lead_id?: string | null
          notes?: string | null
          outcome_note?: string | null
          priority?: string
          project_id?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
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
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_fk"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouses: {
        Row: {
          active: boolean
          address: string | null
          code: string
          created_at: string
          id: string
          is_default: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          code: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
        }
        Update: {
          active?: boolean
          address?: string | null
          code?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      product_stock: {
        Row: {
          low: boolean | null
          product_id: string | null
          qty: number | null
          reorder_level: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      service_sites_overview: {
        Row: {
          active: boolean | null
          address: string | null
          amc_amount: number | null
          amc_enabled: boolean | null
          amc_end: string | null
          amc_frequency: string | null
          amc_start: string | null
          city: string | null
          created_at: string | null
          created_by: string | null
          customer_name: string | null
          done_count: number | null
          free_visits: number | null
          id: string | null
          install_date: string | null
          inverter_brand: string | null
          inverter_warranty_years: number | null
          kwp: number | null
          last_done: string | null
          legacy_id: string | null
          next_due: string | null
          next_kind: string | null
          next_visit_id: string | null
          next_visit_no: number | null
          notes: string | null
          overdue_count: number | null
          panel_brand: string | null
          panel_count: number | null
          panel_warranty_years: number | null
          pending_count: number | null
          phone: string | null
          project_id: string | null
          search: string | null
          updated_at: string | null
          visit_every_months: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "service_sites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_sites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_levels: {
        Row: {
          last_movement_at: string | null
          product_id: string | null
          qty: number | null
          warehouse_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      activity_series: {
        Args: { p_from: string; p_to: string }
        Returns: {
          calls: number
          connected: number
          day: string
          other: number
          positive: number
          user_id: string
        }[]
      }
      check_lead_phone: { Args: { p_phone: string }; Returns: Json }
      convert_quote_to_project: {
        Args: { p_mark_won?: boolean; p_quote_id: string }
        Returns: string
      }
      dashboard_kpis: { Args: { p_from: string; p_to: string }; Returns: Json }
      default_lead_stage: { Args: Record<PropertyKey, never>; Returns: string }
      delete_stock_doc: { Args: { p_id: string }; Returns: undefined }
      distribute_leads: { Args: { p_lead_ids?: string[] }; Returns: number }
      doc_moment: { Args: { d: string }; Returns: string }
      has_perm: { Args: { perm: string }; Returns: boolean }
      is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      ist_date: { Args: { ts: string }; Returns: string }
      ist_day_start: { Args: { d: string }; Returns: string }
      ist_today: { Args: Record<PropertyKey, never>; Returns: string }
      least_busy_caller: { Args: Record<PropertyKey, never>; Returns: string }
      log_call: {
        Args: {
          p_direction?: string
          p_duration_sec?: number
          p_lead_id: string
          p_lost_reason?: string
          p_next_at?: string
          p_next_title?: string
          p_next_type?: string
          p_notes?: string
          p_outcome: string
          p_stage_id?: string
          p_temperature?: string
        }
        Returns: string
      }
      my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      next_doc_number: { Args: { seq_key: string }; Returns: string }
      next_product_sku: { Args: Record<PropertyKey, never>; Returns: string }
      normalize_phone: { Args: { p: string }; Returns: string }
      notify: {
        Args: {
          p_body?: string
          p_kind: string
          p_link?: string
          p_title: string
          p_user: string
        }
        Returns: undefined
      }
      pipeline_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          color: string
          key: string
          kind: string
          leads: number
          name: string
          sort: number
          stage_id: string
          value: number
        }[]
      }
      record_quote_view: {
        Args: { p_ip_hash?: string; p_token: string; p_user_agent?: string }
        Returns: string
      }
      refresh_last_purchase: {
        Args: { p_products: string[] }
        Returns: undefined
      }
      save_stock_doc: {
        Args: {
          p_doc: Json
          p_id: string
          p_lines: Json
          p_update_costs?: boolean
        }
        Returns: string
      }
      service_rebuild_schedule: { Args: { p_site: string }; Returns: undefined }
      set_default_template: { Args: { p_id: string }; Returns: undefined }
      snapshot_quote: {
        Args: { p_note?: string; p_quote_id: string; p_totals?: Json }
        Returns: number
      }
      sync_stock_doc: {
        Args: { p_fresh?: boolean; p_id: string }
        Returns: undefined
      }
      team_performance: {
        Args: { p_from: string; p_to: string }
        Returns: {
          active_days: number
          avatar_url: string
          calls: number
          connected: number
          employee_code: string
          first_activity_at: string
          full_name: string
          last_activity_at: string
          leads_created: number
          leads_won: number
          notes: number
          payments_value: number
          positive: number
          quotes_created: number
          quotes_sent: number
          quotes_sent_value: number
          reports_submitted: number
          role_name: string
          talk_sec: number
          targets: Json
          tasks_done: number
          tasks_due: number
          tasks_overdue: number
          user_id: string
          visits: number
          whatsapp: number
          won_value: number
        }[]
      }
      transfer_stock: {
        Args: {
          p_from: string
          p_note?: string
          p_product: string
          p_qty: number
          p_to: string
        }
        Returns: undefined
      }
      users_with_perm: { Args: { perm: string }; Returns: string[] }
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
    Enums: {},
  },
} as const
