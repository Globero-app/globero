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
      ai_model_fallbacks: {
        Row: {
          active: boolean
          created_at: string
          fallback_model: string
          primary_model: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          fallback_model: string
          primary_model: string
          reason: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          fallback_model?: string
          primary_model?: string
          reason?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_usage_log: {
        Row: {
          completion_tokens: number
          created_at: string
          fn: string
          id: string
          model: string
          prompt_tokens: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completion_tokens?: number
          created_at?: string
          fn: string
          id?: string
          model: string
          prompt_tokens?: number
          user_id?: string | null
        }
        Update: {
          completion_tokens?: number
          created_at?: string
          fn?: string
          id?: string
          model?: string
          prompt_tokens?: number
          user_id?: string | null
        }
        Relationships: []
      }
      announcement_dismissals: {
        Row: {
          announcement_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_dismissals_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          created_at?: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_config: {
        Row: {
          accent_color: string
          button_color: string
          display_font: string
          font_family: string
          id: number
          primary_color: string
          team_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          button_color?: string
          display_font?: string
          font_family?: string
          id?: number
          primary_color?: string
          team_name?: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          button_color?: string
          display_font?: string
          font_family?: string
          id?: number
          primary_color?: string
          team_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      athlete_profile: {
        Row: {
          anaerobic_ratio: number | null
          availability_minutes: NonNullable<Json>
          computed_at: string | null
          cp_watts: number | null
          created_at: string
          deload_every_weeks: number | null
          detected_type: string | null
          frc_kj: number | null
          indoor_tolerance: string
          natural_cadence: number | null
          pd_curve: Json | null
          pd_fit_quality: number | null
          peak_1m: number | null
          peak_20m: number | null
          peak_5m: number | null
          peak_5s: number | null
          preferred_hour: number | null
          readiness_low_threshold: number | null
          recovery_days_after_hard: number | null
          session_bias: NonNullable<Json>
          terrain: string
          tsb_recovery_threshold: number | null
          updated_at: string
          user_id: string
          w_prime_kj: number | null
          weekly_tss_ceiling: number | null
          wkg_20m: number | null
        }
        ComputedFields: never
        Insert: {
          anaerobic_ratio?: number | null
          availability_minutes?: NonNullable<Json>
          computed_at?: string | null
          cp_watts?: number | null
          created_at?: string
          deload_every_weeks?: number | null
          detected_type?: string | null
          frc_kj?: number | null
          indoor_tolerance?: string
          natural_cadence?: number | null
          pd_curve?: Json | null
          pd_fit_quality?: number | null
          peak_1m?: number | null
          peak_20m?: number | null
          peak_5m?: number | null
          peak_5s?: number | null
          preferred_hour?: number | null
          readiness_low_threshold?: number | null
          recovery_days_after_hard?: number | null
          session_bias?: NonNullable<Json>
          terrain?: string
          tsb_recovery_threshold?: number | null
          updated_at?: string
          user_id: string
          w_prime_kj?: number | null
          weekly_tss_ceiling?: number | null
          wkg_20m?: number | null
        }
        Update: {
          anaerobic_ratio?: number | null
          availability_minutes?: NonNullable<Json>
          computed_at?: string | null
          cp_watts?: number | null
          created_at?: string
          deload_every_weeks?: number | null
          detected_type?: string | null
          frc_kj?: number | null
          indoor_tolerance?: string
          natural_cadence?: number | null
          pd_curve?: Json | null
          pd_fit_quality?: number | null
          peak_1m?: number | null
          peak_20m?: number | null
          peak_5m?: number | null
          peak_5s?: number | null
          preferred_hour?: number | null
          readiness_low_threshold?: number | null
          recovery_days_after_hard?: number | null
          session_bias?: NonNullable<Json>
          terrain?: string
          tsb_recovery_threshold?: number | null
          updated_at?: string
          user_id?: string
          w_prime_kj?: number | null
          weekly_tss_ceiling?: number | null
          wkg_20m?: number | null
        }
        Relationships: []
      }
      beacon_points: {
        Row: {
          accuracy_m: number | null
          altitude_m: number | null
          beacon_id: string
          created_at: string
          heading: number | null
          id: number
          lat: number
          lon: number
          recorded_at: string
          speed_kmh: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          altitude_m?: number | null
          beacon_id: string
          created_at?: string
          heading?: number | null
          id?: never
          lat: number
          lon: number
          recorded_at?: string
          speed_kmh?: number | null
          user_id: string
        }
        Update: {
          accuracy_m?: number | null
          altitude_m?: number | null
          beacon_id?: string
          created_at?: string
          heading?: number | null
          id?: never
          lat?: number
          lon?: number
          recorded_at?: string
          speed_kmh?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beacon_points_beacon_id_fkey"
            columns: ["beacon_id"]
            isOneToOne: false
            referencedRelation: "safety_beacons"
            referencedColumns: ["id"]
          },
        ]
      }
      bike_components: {
        Row: {
          active: boolean
          bike_id: string
          component_type: string
          created_at: string
          id: string
          install_km: number
          installed_at: string
          lifespan_km: number
          name: string | null
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bike_id: string
          component_type: string
          created_at?: string
          id?: string
          install_km?: number
          installed_at?: string
          lifespan_km?: number
          name?: string | null
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bike_id?: string
          component_type?: string
          created_at?: string
          id?: string
          install_km?: number
          installed_at?: string
          lifespan_km?: number
          name?: string | null
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bike_components_bike_id_fkey"
            columns: ["bike_id"]
            isOneToOne: false
            referencedRelation: "bikes"
            referencedColumns: ["id"]
          },
        ]
      }
      bikes: {
        Row: {
          bike_type: string | null
          brand: string | null
          created_at: string
          current_km: number
          id: string
          km_base_date: string
          model: string | null
          name: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bike_type?: string | null
          brand?: string | null
          created_at?: string
          current_km?: number
          id?: string
          km_base_date?: string
          model?: string | null
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bike_type?: string | null
          brand?: string | null
          created_at?: string
          current_km?: number
          id?: string
          km_base_date?: string
          model?: string | null
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      coach_alerts: {
        Row: {
          alert_date: string
          created_at: string
          dismissed_at: string | null
          id: string
          kind: string
          message: string
          severity: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_date: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind: string
          message: string
          severity?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_date?: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind?: string
          message?: string
          severity?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      competitions: {
        Row: {
          created_at: string
          date: string
          distance_km: number
          duration_hours: number | null
          elevation_m: number
          gpx_data: string | null
          gpx_filename: string | null
          hydration_plan: Json | null
          id: string
          intensity: string | null
          menu_plan: Json | null
          name: string
          notes: string | null
          nutrition_plan: Json | null
          race_feedback: Json | null
          track_points: Json | null
          type: string
          updated_at: string
          user_id: string
          waypoints: Json | null
          weather_forecast: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          distance_km?: number
          duration_hours?: number | null
          elevation_m?: number
          gpx_data?: string | null
          gpx_filename?: string | null
          hydration_plan?: Json | null
          id?: string
          intensity?: string | null
          menu_plan?: Json | null
          name: string
          notes?: string | null
          nutrition_plan?: Json | null
          race_feedback?: Json | null
          track_points?: Json | null
          type?: string
          updated_at?: string
          user_id: string
          waypoints?: Json | null
          weather_forecast?: Json | null
        }
        Update: {
          created_at?: string
          date?: string
          distance_km?: number
          duration_hours?: number | null
          elevation_m?: number
          gpx_data?: string | null
          gpx_filename?: string | null
          hydration_plan?: Json | null
          id?: string
          intensity?: string | null
          menu_plan?: Json | null
          name?: string
          notes?: string | null
          nutrition_plan?: Json | null
          race_feedback?: Json | null
          track_points?: Json | null
          type?: string
          updated_at?: string
          user_id?: string
          waypoints?: Json | null
          weather_forecast?: Json | null
        }
        Relationships: []
      }
      cron_auth: {
        Row: {
          created_at: string
          id: number
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          token: string
        }
        Update: {
          created_at?: string
          id?: number
          token?: string
        }
        Relationships: []
      }
      daily_activities: {
        Row: {
          activity_id: string
          created_at: string
          date: string
          feedback_completed: boolean
          feel: number | null
          id: string
          match_notified_at: string | null
          notification_sent: boolean
          rpe: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          date?: string
          feedback_completed?: boolean
          feel?: number | null
          id?: string
          match_notified_at?: string | null
          notification_sent?: boolean
          rpe?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          date?: string
          feedback_completed?: boolean
          feel?: number | null
          id?: string
          match_notified_at?: string | null
          notification_sent?: boolean
          rpe?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          created_at: string
          id: string
          last_used_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      emergency_contacts: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          notify_on_start: boolean
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          notify_on_start?: boolean
          phone?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          notify_on_start?: boolean
          phone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      error_log: {
        Row: {
          created_at: string
          id: string
          message: string
          source: string
          stack: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          source: string
          stack?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          source?: string
          stack?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      ftp_tests: {
        Row: {
          avg_hr_20min: number | null
          avg_watts_20min: number | null
          created_at: string
          ftp: number | null
          id: string
          lthr: number | null
          notes: string | null
          source: string
          test_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_hr_20min?: number | null
          avg_watts_20min?: number | null
          created_at?: string
          ftp?: number | null
          id?: string
          lthr?: number | null
          notes?: string | null
          source?: string
          test_date?: string
          user_id: string
        }
        Update: {
          avg_hr_20min?: number | null
          avg_watts_20min?: number | null
          created_at?: string
          ftp?: number | null
          id?: string
          lthr?: number | null
          notes?: string | null
          source?: string
          test_date?: string
          user_id?: string
        }
        Relationships: []
      }
      garmin_devices: {
        Row: {
          garmin_device_id: string
          id: string
          linked_at: string
          secret_hash: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          garmin_device_id: string
          id?: string
          linked_at?: string
          secret_hash?: string | null
          status?: string
          user_id: string
        }
        Update: {
          garmin_device_id?: string
          id?: string
          linked_at?: string
          secret_hash?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      garmin_pairing_codes: {
        Row: {
          created_at: string
          expires_at: string
          garmin_device_id: string | null
          id: string
          pairing_code: string
          secret_hash: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          garmin_device_id?: string | null
          id?: string
          pairing_code: string
          secret_hash?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          garmin_device_id?: string | null
          id?: string
          pairing_code?: string
          secret_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      glucose_entries: {
        Row: {
          context: string
          created_at: string
          id: string
          measured_at: string
          note: string | null
          user_id: string
          value_mgdl: number
        }
        ComputedFields: never
        Insert: {
          context?: string
          created_at?: string
          id?: string
          measured_at?: string
          note?: string | null
          user_id: string
          value_mgdl: number
        }
        Update: {
          context?: string
          created_at?: string
          id?: string
          measured_at?: string
          note?: string | null
          user_id?: string
          value_mgdl?: number
        }
        Relationships: []
      }
      hrv_entries: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          note: string | null
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      intervals_activities: {
        Row: {
          average_heartrate: number | null
          average_speed: number | null
          average_watts: number | null
          distance: number | null
          icu_intensity: number | null
          icu_training_load: number | null
          id: string
          max_heartrate: number | null
          moving_time: number | null
          name: string | null
          raw: Json | null
          start_date: string | null
          synced_at: string
          total_elevation_gain: number | null
          type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          average_heartrate?: number | null
          average_speed?: number | null
          average_watts?: number | null
          distance?: number | null
          icu_intensity?: number | null
          icu_training_load?: number | null
          id: string
          max_heartrate?: number | null
          moving_time?: number | null
          name?: string | null
          raw?: Json | null
          start_date?: string | null
          synced_at?: string
          total_elevation_gain?: number | null
          type?: string | null
          user_id: string
        }
        Update: {
          average_heartrate?: number | null
          average_speed?: number | null
          average_watts?: number | null
          distance?: number | null
          icu_intensity?: number | null
          icu_training_load?: number | null
          id?: string
          max_heartrate?: number | null
          moving_time?: number | null
          name?: string | null
          raw?: Json | null
          start_date?: string | null
          synced_at?: string
          total_elevation_gain?: number | null
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          created_at: string
          details: Json | null
          job_name: string
          last_run_at: string | null
          locked_until: string
          paused_until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          job_name: string
          last_run_at?: string | null
          locked_until?: string
          paused_until?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          job_name?: string
          last_run_at?: string | null
          locked_until?: string
          paused_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          attempts: number
          body: string
          channel: string
          created_at: string
          error: string | null
          id: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          channel: string
          created_at?: string
          error?: string | null
          id?: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string
          channel?: string
          created_at?: string
          error?: string | null
          id?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      power_peaks: {
        Row: {
          activity_date: string
          activity_id: string
          created_at: string
          duration_seconds: number
          id: string
          updated_at: string
          user_id: string
          watts: number
          wkg: number | null
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          activity_id: string
          created_at?: string
          duration_seconds: number
          id?: string
          updated_at?: string
          user_id: string
          watts: number
          wkg?: number | null
        }
        Update: {
          activity_date?: string
          activity_id?: string
          created_at?: string
          duration_seconds?: number
          id?: string
          updated_at?: string
          user_id?: string
          watts?: number
          wkg?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          admin_grant_active: boolean
          age: number | null
          cgm_device: string | null
          country: string | null
          created_at: string
          cyclist_type: Database["public"]["Enums"]["cyclist_type_enum"]
          daily_brief_cache: Json | null
          deactivated_at: string | null
          diabetes_type: string | null
          dietary_preferences: string | null
          email: string
          ftp: number | null
          ftp_test_completed_at: string | null
          full_name: string | null
          garmin_access_token: string | null
          garmin_refresh_token: string | null
          garmin_token_expires_at: string | null
          garmin_user_id: string | null
          gender: string | null
          glucose_rescue_grams: number
          glucose_target_max: number
          glucose_target_min: number
          gut_tolerance: string
          hammerhead_access_token: string | null
          hammerhead_refresh_token: string | null
          hammerhead_token_expires_at: string | null
          hammerhead_user_id: string | null
          has_diabetes: boolean
          height_cm: number | null
          id: string
          intervals_api_key: string | null
          intervals_athlete_id: string | null
          intervals_oauth: boolean
          intervals_refresh_token: string | null
          intervals_token_expires_at: string | null
          language: string
          linking_code: string | null
          location_city: string | null
          location_lat: number | null
          location_lon: number | null
          location_resolved: string | null
          lthr: number | null
          max_hr: number | null
          notify_channel: string
          notify_daily_brief: boolean
          notify_fatigue_alerts: boolean
          notify_maintenance_email: boolean
          notify_maintenance_push: boolean
          notify_prerace_push: boolean
          notify_strava_push: boolean
          notify_training_push: boolean
          notify_weather_alerts: boolean
          nutrition_focus: string
          nutrition_goal: string
          nutrition_plan_enabled: boolean
          onboarding_completed_at: string | null
          pre_race_days: number
          readiness_push_enabled: boolean
          readiness_push_hour: number
          strava_access_token: string | null
          strava_athlete_id: number | null
          strava_client_id: string | null
          strava_client_secret: string | null
          strava_expires_at: number | null
          strava_refresh_token: string | null
          strava_token_expires_at: string | null
          strengths: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string
          telegram_chat_id: string | null
          trial_ends_at: string
          updated_at: string
          wahoo_access_token: string | null
          wahoo_refresh_token: string | null
          wahoo_token_expires_at: string | null
          wahoo_user_id: string | null
          weaknesses: string | null
          weather_auto_indoor: boolean
          weather_wind_threshold_kmh: number
          weekly_auto_enabled: boolean
          weekly_bike_type: string
          weekly_duration_minutes: number
          weekly_last_generated_at: string | null
          weekly_long_ride_day: number | null
          weekly_target_basis: string
          weekly_training_days: number[]
          weight_kg: number | null
          zones_display_mode: string
        }
        ComputedFields: never
        Insert: {
          admin_grant_active?: boolean
          age?: number | null
          cgm_device?: string | null
          country?: string | null
          created_at?: string
          cyclist_type?: Database["public"]["Enums"]["cyclist_type_enum"]
          daily_brief_cache?: Json | null
          deactivated_at?: string | null
          diabetes_type?: string | null
          dietary_preferences?: string | null
          email: string
          ftp?: number | null
          ftp_test_completed_at?: string | null
          full_name?: string | null
          garmin_access_token?: string | null
          garmin_refresh_token?: string | null
          garmin_token_expires_at?: string | null
          garmin_user_id?: string | null
          gender?: string | null
          glucose_rescue_grams?: number
          glucose_target_max?: number
          glucose_target_min?: number
          gut_tolerance?: string
          hammerhead_access_token?: string | null
          hammerhead_refresh_token?: string | null
          hammerhead_token_expires_at?: string | null
          hammerhead_user_id?: string | null
          has_diabetes?: boolean
          height_cm?: number | null
          id: string
          intervals_api_key?: string | null
          intervals_athlete_id?: string | null
          intervals_oauth?: boolean
          intervals_refresh_token?: string | null
          intervals_token_expires_at?: string | null
          language?: string
          linking_code?: string | null
          location_city?: string | null
          location_lat?: number | null
          location_lon?: number | null
          location_resolved?: string | null
          lthr?: number | null
          max_hr?: number | null
          notify_channel?: string
          notify_daily_brief?: boolean
          notify_fatigue_alerts?: boolean
          notify_maintenance_email?: boolean
          notify_maintenance_push?: boolean
          notify_prerace_push?: boolean
          notify_strava_push?: boolean
          notify_training_push?: boolean
          notify_weather_alerts?: boolean
          nutrition_focus?: string
          nutrition_goal?: string
          nutrition_plan_enabled?: boolean
          onboarding_completed_at?: string | null
          pre_race_days?: number
          readiness_push_enabled?: boolean
          readiness_push_hour?: number
          strava_access_token?: string | null
          strava_athlete_id?: number | null
          strava_client_id?: string | null
          strava_client_secret?: string | null
          strava_expires_at?: number | null
          strava_refresh_token?: string | null
          strava_token_expires_at?: string | null
          strengths?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          telegram_chat_id?: string | null
          trial_ends_at?: string
          updated_at?: string
          wahoo_access_token?: string | null
          wahoo_refresh_token?: string | null
          wahoo_token_expires_at?: string | null
          wahoo_user_id?: string | null
          weaknesses?: string | null
          weather_auto_indoor?: boolean
          weather_wind_threshold_kmh?: number
          weekly_auto_enabled?: boolean
          weekly_bike_type?: string
          weekly_duration_minutes?: number
          weekly_last_generated_at?: string | null
          weekly_long_ride_day?: number | null
          weekly_target_basis?: string
          weekly_training_days?: number[]
          weight_kg?: number | null
          zones_display_mode?: string
        }
        Update: {
          admin_grant_active?: boolean
          age?: number | null
          cgm_device?: string | null
          country?: string | null
          created_at?: string
          cyclist_type?: Database["public"]["Enums"]["cyclist_type_enum"]
          daily_brief_cache?: Json | null
          deactivated_at?: string | null
          diabetes_type?: string | null
          dietary_preferences?: string | null
          email?: string
          ftp?: number | null
          ftp_test_completed_at?: string | null
          full_name?: string | null
          garmin_access_token?: string | null
          garmin_refresh_token?: string | null
          garmin_token_expires_at?: string | null
          garmin_user_id?: string | null
          gender?: string | null
          glucose_rescue_grams?: number
          glucose_target_max?: number
          glucose_target_min?: number
          gut_tolerance?: string
          hammerhead_access_token?: string | null
          hammerhead_refresh_token?: string | null
          hammerhead_token_expires_at?: string | null
          hammerhead_user_id?: string | null
          has_diabetes?: boolean
          height_cm?: number | null
          id?: string
          intervals_api_key?: string | null
          intervals_athlete_id?: string | null
          intervals_oauth?: boolean
          intervals_refresh_token?: string | null
          intervals_token_expires_at?: string | null
          language?: string
          linking_code?: string | null
          location_city?: string | null
          location_lat?: number | null
          location_lon?: number | null
          location_resolved?: string | null
          lthr?: number | null
          max_hr?: number | null
          notify_channel?: string
          notify_daily_brief?: boolean
          notify_fatigue_alerts?: boolean
          notify_maintenance_email?: boolean
          notify_maintenance_push?: boolean
          notify_prerace_push?: boolean
          notify_strava_push?: boolean
          notify_training_push?: boolean
          notify_weather_alerts?: boolean
          nutrition_focus?: string
          nutrition_goal?: string
          nutrition_plan_enabled?: boolean
          onboarding_completed_at?: string | null
          pre_race_days?: number
          readiness_push_enabled?: boolean
          readiness_push_hour?: number
          strava_access_token?: string | null
          strava_athlete_id?: number | null
          strava_client_id?: string | null
          strava_client_secret?: string | null
          strava_expires_at?: number | null
          strava_refresh_token?: string | null
          strava_token_expires_at?: string | null
          strengths?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          telegram_chat_id?: string | null
          trial_ends_at?: string
          updated_at?: string
          wahoo_access_token?: string | null
          wahoo_refresh_token?: string | null
          wahoo_token_expires_at?: string | null
          wahoo_user_id?: string | null
          weaknesses?: string | null
          weather_auto_indoor?: boolean
          weather_wind_threshold_kmh?: number
          weekly_auto_enabled?: boolean
          weekly_bike_type?: string
          weekly_duration_minutes?: number
          weekly_last_generated_at?: string | null
          weekly_long_ride_day?: number | null
          weekly_target_basis?: string
          weekly_training_days?: number[]
          weight_kg?: number | null
          zones_display_mode?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      readiness_entries: {
        Row: {
          ai_action: string | null
          ai_message: string | null
          created_at: string
          entry_date: string
          id: string
          note: string | null
          score: number
          updated_at: string
          user_id: string
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          ai_action?: string | null
          ai_message?: string | null
          created_at?: string
          entry_date: string
          id?: string
          note?: string | null
          score: number
          updated_at?: string
          user_id: string
          workout_id?: string | null
        }
        Update: {
          ai_action?: string | null
          ai_message?: string | null
          created_at?: string
          entry_date?: string
          id?: string
          note?: string | null
          score?: number
          updated_at?: string
          user_id?: string
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "readiness_entries_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_feedback: {
        Row: {
          created_at: string
          id: string
          liked: boolean
          recipe_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          liked: boolean
          recipe_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          liked?: boolean
          recipe_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      safety_beacons: {
        Row: {
          battery_pct: number | null
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          last_lat: number | null
          last_lon: number | null
          last_seen_at: string | null
          name: string | null
          share_token: string
          stale_alerted_at: string | null
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battery_pct?: number | null
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          last_lat?: number | null
          last_lon?: number | null
          last_seen_at?: string | null
          name?: string | null
          share_token?: string
          stale_alerted_at?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          battery_pct?: number | null
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          last_lat?: number | null
          last_lon?: number | null
          last_seen_at?: string | null
          name?: string | null
          share_token?: string
          stale_alerted_at?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_content: {
        Row: {
          active: boolean
          block_key: string
          block_type: string
          body: string | null
          created_at: string
          icon: string | null
          id: string
          section: string
          sort_order: number
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          block_key: string
          block_type?: string
          body?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          section: string
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          block_key?: string
          block_type?: string
          body?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          section?: string
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sponsors: {
        Row: {
          active: boolean
          created_at: string
          id: string
          logo_url: string
          name: string
          sort_order: number
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url: string
          name: string
          sort_order?: number
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url?: string
          name?: string
          sort_order?: number
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      strava_activities: {
        Row: {
          average_heartrate: number | null
          average_speed: number | null
          average_watts: number | null
          distance: number | null
          id: number
          moving_time: number | null
          name: string | null
          raw: Json | null
          start_date: string | null
          suffer_score: number | null
          synced_at: string
          total_elevation_gain: number | null
          type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          average_heartrate?: number | null
          average_speed?: number | null
          average_watts?: number | null
          distance?: number | null
          id: number
          moving_time?: number | null
          name?: string | null
          raw?: Json | null
          start_date?: string | null
          suffer_score?: number | null
          synced_at?: string
          total_elevation_gain?: number | null
          type?: string | null
          user_id: string
        }
        Update: {
          average_heartrate?: number | null
          average_speed?: number | null
          average_watts?: number | null
          distance?: number | null
          id?: number
          moving_time?: number | null
          name?: string | null
          raw?: Json | null
          start_date?: string | null
          suffer_score?: number | null
          synced_at?: string
          total_elevation_gain?: number | null
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sync_log: {
        Row: {
          created_at: string
          id: string
          items: number
          kind: string
          message: string | null
          ok: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          items?: number
          kind: string
          message?: string | null
          ok?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: number
          kind?: string
          message?: string | null
          ok?: boolean
          user_id?: string
        }
        Relationships: []
      }
      training_blocks: {
        Row: {
          competition_id: string | null
          created_at: string
          focus: string
          id: string
          notes: string | null
          start_date: string
          target_tss: number | null
          updated_at: string
          user_id: string
          week_index: number
        }
        ComputedFields: never
        Insert: {
          competition_id?: string | null
          created_at?: string
          focus?: string
          id?: string
          notes?: string | null
          start_date: string
          target_tss?: number | null
          updated_at?: string
          user_id: string
          week_index?: number
        }
        Update: {
          competition_id?: string | null
          created_at?: string
          focus?: string
          id?: string
          notes?: string | null
          start_date?: string
          target_tss?: number | null
          updated_at?: string
          user_id?: string
          week_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "training_blocks_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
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
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      weekly_nutrition_plans: {
        Row: {
          created_at: string
          goal: string
          id: string
          plan: NonNullable<Json>
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal?: string
          id?: string
          plan: NonNullable<Json>
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          goal?: string
          id?: string
          plan?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      workouts: {
        Row: {
          actual_if: number | null
          actual_tss: number | null
          bike_type: string
          completed_at: string | null
          compliance: number | null
          created_at: string
          duration_minutes: number
          energy_system: string | null
          feedback_notes: string | null
          id: string
          plan: NonNullable<Json>
          planned_tss: number | null
          rpe: number | null
          session_goal: string | null
          status: string
          training_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_if?: number | null
          actual_tss?: number | null
          bike_type: string
          completed_at?: string | null
          compliance?: number | null
          created_at?: string
          duration_minutes: number
          energy_system?: string | null
          feedback_notes?: string | null
          id?: string
          plan: NonNullable<Json>
          planned_tss?: number | null
          rpe?: number | null
          session_goal?: string | null
          status?: string
          training_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_if?: number | null
          actual_tss?: number | null
          bike_type?: string
          completed_at?: string | null
          compliance?: number | null
          created_at?: string
          duration_minutes?: number
          energy_system?: string | null
          feedback_notes?: string | null
          id?: string
          plan?: NonNullable<Json>
          planned_tss?: number | null
          rpe?: number | null
          session_goal?: string | null
          status?: string
          training_type?: string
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
      ai_usage_by_user: {
        Args: Record<PropertyKey, never>
        Returns: {
          calls: number
          tokens: number
          user_id: string
        }[]
      }
      ai_usage_by_user_monthly: {
        Args: { _since: string }
        Returns: {
          calls: number
          completion_tokens: number
          model: string
          prompt_tokens: number
          user_id: string
        }[]
      }
      ai_usage_by_user_period: {
        Args: { _since: string; _until: string }
        Returns: {
          calls: number
          completion_tokens: number
          model: string
          prompt_tokens: number
          user_id: string
        }[]
      }
      ai_usage_summary: {
        Args: { _since: string }
        Returns: {
          calls: number
          completion_tokens: number
          fn: string
          model: string
          prompt_tokens: number
        }[]
      }
      ai_usage_summary_period: {
        Args: { _since: string; _until: string }
        Returns: {
          calls: number
          completion_tokens: number
          fn: string
          model: string
          prompt_tokens: number
        }[]
      }
      can_generate_for_user: { Args: { _user_id: string }; Returns: boolean }
      get_live_beacon: { Args: { _token: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      intervals_sync_window: { Args: { instant: string }; Returns: boolean }
      notification_slot_due: {
        Args: {
          configured_hour: number
          extras: boolean[]
          instant: string
          readiness_enabled: boolean
        }
        Returns: boolean
      }
      purge_old_logs: { Args: Record<PropertyKey, never>; Returns: undefined }
      sync_beacon_watchdog_schedule: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      cyclist_type_enum:
        | "sprinter"
        | "rodador"
        | "escalador"
        | "contrarrelojista"
        | "mixto"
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
      app_role: ["admin", "user"],
      cyclist_type_enum: [
        "sprinter",
        "rodador",
        "escalador",
        "contrarrelojista",
        "mixto",
      ],
    },
  },
} as const
