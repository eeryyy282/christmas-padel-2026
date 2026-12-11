export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type RundownStatus = 'pending' | 'ongoing' | 'completed' | 'delayed';
export type MatchStage = 'group' | 'playoff' | 'qf' | 'sf' | 'third_place' | 'final';
export type MatchStatus = 'scheduled' | 'ongoing' | 'completed' | 'walkover';
export type AdminRole = 'super_admin' | 'scorekeeper';

export interface RulesAnnouncement {
  categoryLabel: string;
  formatDescription: string;
  servicePointRule: string;
  courtChangeRule: string;
  verificationRule: string;
  rosterLockRule: string;
  arrivalMinutes: number;
  arrivalRule: string;
  woCallRule: string;
  scheduleComplianceRule: string;
  refereeFinalRule: string;
}

export type RulesConfig = {
  group_race_to: number;
  playoff_race_to?: number;
  qf_race_to: number;
  sf_race_to: number;
  third_place_race_to: number;
  final_race_to: number;
  golden_point: boolean;
  announcement?: RulesAnnouncement;
  documentation_url?: string | null;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          user_id: string;
          full_name: string;
          role: AdminRole;
          created_at: string;
        };
        Insert: {
          user_id: string;
          full_name: string;
          role?: AdminRole;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          full_name?: string;
          role?: AdminRole;
          created_at?: string;
        };
        Relationships: [];
      };
      tournaments: {
        Row: {
          id: string;
          slug: string;
          title: string;
          venue: string;
          event_date: string;
          time_range_label: string;
          format_label: string;
          court_count: number;
          rules_config: Json;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          venue: string;
          event_date: string;
          time_range_label: string;
          format_label: string;
          court_count?: number;
          rules_config?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          venue?: string;
          event_date?: string;
          time_range_label?: string;
          format_label?: string;
          court_count?: number;
          rules_config?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rundown_items: {
        Row: {
          id: string;
          tournament_id: string;
          sort_order: number;
          start_time: string;
          end_time: string;
          duration_minutes: number;
          title: string;
          details: string;
          area_court: string;
          pic: string;
          status: RundownStatus;
          notes: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tournament_id: string;
          sort_order: number;
          start_time: string;
          end_time: string;
          duration_minutes: number;
          title: string;
          details?: string;
          area_court?: string;
          pic?: string;
          status?: RundownStatus;
          notes?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tournament_id?: string;
          sort_order?: number;
          start_time?: string;
          end_time?: string;
          duration_minutes?: number;
          title?: string;
          details?: string;
          area_court?: string;
          pic?: string;
          status?: RundownStatus;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rundown_items_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
        ];
      };
      pools: {
        Row: {
          id: string;
          tournament_id: string;
          code: string;
          name: string;
          sort_order: number;
        };
        Insert: {
          id?: string;
          tournament_id: string;
          code: string;
          name: string;
          sort_order: number;
        };
        Update: {
          id?: string;
          tournament_id?: string;
          code?: string;
          name?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pools_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
        ];
      };
      teams: {
        Row: {
          id: string;
          tournament_id: string;
          pool_id: string | null;
          display_name: string;
          player_1_name: string;
          player_2_name: string;
          slot_number: number | null;
          manual_wins: number | null;
          manual_losses: number | null;
          manual_game_diff: number | null;
          manual_rank: number | null;
          override_note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tournament_id: string;
          pool_id?: string | null;
          display_name: string;
          player_1_name?: string;
          player_2_name?: string;
          slot_number?: number | null;
          manual_wins?: number | null;
          manual_losses?: number | null;
          manual_game_diff?: number | null;
          manual_rank?: number | null;
          override_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tournament_id?: string;
          pool_id?: string | null;
          display_name?: string;
          player_1_name?: string;
          player_2_name?: string;
          slot_number?: number | null;
          manual_wins?: number | null;
          manual_losses?: number | null;
          manual_game_diff?: number | null;
          manual_rank?: number | null;
          override_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'teams_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'teams_pool_id_fkey';
            columns: ['pool_id'];
            isOneToOne: false;
            referencedRelation: 'pools';
            referencedColumns: ['id'];
          },
        ];
      };
      matches: {
        Row: {
          id: string;
          tournament_id: string;
          stage: MatchStage;
          pool_id: string | null;
          match_code: string;
          label: string;
          court_name: string | null;
          race_to: number;
          team_a_id: string | null;
          team_b_id: string | null;
          team_a_placeholder: string | null;
          team_b_placeholder: string | null;
          score_a: number | null;
          score_b: number | null;
          winner_team_id: string | null;
          status: MatchStatus;
          is_manual_override: boolean;
          override_reason: string | null;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tournament_id: string;
          stage: MatchStage;
          pool_id?: string | null;
          match_code: string;
          label: string;
          court_name?: string | null;
          race_to?: number;
          team_a_id?: string | null;
          team_b_id?: string | null;
          team_a_placeholder?: string | null;
          team_b_placeholder?: string | null;
          score_a?: number | null;
          score_b?: number | null;
          winner_team_id?: string | null;
          status?: MatchStatus;
          is_manual_override?: boolean;
          override_reason?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tournament_id?: string;
          stage?: MatchStage;
          pool_id?: string | null;
          match_code?: string;
          label?: string;
          court_name?: string | null;
          race_to?: number;
          team_a_id?: string | null;
          team_b_id?: string | null;
          team_a_placeholder?: string | null;
          team_b_placeholder?: string | null;
          score_a?: number | null;
          score_b?: number | null;
          winner_team_id?: string | null;
          status?: MatchStatus;
          is_manual_override?: boolean;
          override_reason?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'matches_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'matches_pool_id_fkey';
            columns: ['pool_id'];
            isOneToOne: false;
            referencedRelation: 'pools';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'matches_team_a_id_fkey';
            columns: ['team_a_id'];
            isOneToOne: false;
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'matches_team_b_id_fkey';
            columns: ['team_b_id'];
            isOneToOne: false;
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'matches_winner_team_id_fkey';
            columns: ['winner_team_id'];
            isOneToOne: false;
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_tournament_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      rundown_status: RundownStatus;
      match_stage: MatchStage;
      match_status: MatchStatus;
      admin_role: AdminRole;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type AdminProfileRow = Database['public']['Tables']['admin_profiles']['Row'];
export type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
export type RundownItemRow = Database['public']['Tables']['rundown_items']['Row'];
export type PoolRow = Database['public']['Tables']['pools']['Row'];
export type TeamRow = Database['public']['Tables']['teams']['Row'];
export type MatchRow = Database['public']['Tables']['matches']['Row'];
