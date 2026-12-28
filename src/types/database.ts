import type { Client } from '@/features/clients/types';

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      clients: { Row: Client };
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          role: 'admin' | 'client';
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      appointment_types: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          default_duration: number;
          default_price: number;
          color: string;
          is_active: boolean;
          is_default: boolean;
          /** true = online, false = on-site, null = either */
          is_remote: boolean | null;
          created_at: string;
          updated_at: string;
        };
      };
      appointments: {
        Row: {
          id: string;
          title: string | null;
          description: string | null;
          price: number;
          location: string | null;
          is_remote: boolean;
          modality_confirmed: boolean;
          price_confirmed: boolean;
          meeting_url: string | null;
          start_date_time: string;
          end_date_time: string;
          duration: number;
          status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
          appointment_type_id: string | null;
          client_id: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      appointment_requests: {
        Row: {
          id: string;
          title: string | null;
          description: string | null;
          notes: string | null;
          preferred_start: string;
          duration: number | null;
          is_remote: boolean;
          location: string | null;
          meeting_url: string | null;
          proposed_price: number | null;
          status: 'pending' | 'approved' | 'rejected' | 'cancelled';
          appointment_type_id: string;
          client_id: string;
          proposed_by: string;
          created_at: string;
          updated_at: string;
        };
      };
      blocked_slots: {
        Row: {
          id: string;
          title: string;
          reason: string | null;
          start_at: string;
          end_at: string;
          recurrence_rule: string | null;
          timezone: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
      };
      availability_rules: {
        Row: {
          id: string;
          weekday: number;
          start_time: string;
          end_time: string;
          timezone: string;
          is_active: boolean;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
};
