// Tipos manuales que reflejan supabase/migrations/*.sql. Cuando el proyecto
// Supabase real exista, se pueden regenerar con:
//   npx supabase gen types typescript --project-id <id> > src/types/database.ts

export type UserRole = "student" | "instructor" | "admin";
export type CourseStatus = "draft" | "pending_review" | "published" | "rejected" | "archived";
export type CourseLevel = "beginner" | "intermediate" | "advanced";
export type LessonType = "video" | "text" | "resource" | "quiz";
export type LessonStatus = "draft" | "processing" | "ready" | "upload_failed";
export type EnrollmentStatus = "active" | "refunded" | "refund_pending";

export interface NotificationPrefs {
  purchase_confirmation: boolean;
  new_enrollment: boolean;
  new_review: boolean;
  new_question: boolean;
  new_lesson: boolean;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          role: UserRole;
          bio: string | null;
          stripe_account_id: string | null;
          notification_prefs: NotificationPrefs;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & { id: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      categories: {
        Row: { id: string; slug: string; name: string };
        Insert: Partial<Database["public"]["Tables"]["categories"]["Row"]>;
        Update: Partial<Database["public"]["Tables"]["categories"]["Row"]>;
        Relationships: [];
      };
      courses: {
        Row: {
          id: string;
          instructor_id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          description_md: string | null;
          category_id: string | null;
          level: CourseLevel | null;
          price_cents: number;
          currency: string;
          thumbnail_url: string | null;
          thumbnail_width: number | null;
          thumbnail_height: number | null;
          status: CourseStatus;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["courses"]["Row"]> & {
          instructor_id: string;
          title: string;
        };
        Update: Partial<Database["public"]["Tables"]["courses"]["Row"]>;
        Relationships: [];
      };
      sections: {
        Row: { id: string; course_id: string; title: string; position: number; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["sections"]["Row"]> & {
          course_id: string;
          title: string;
          position: number;
        };
        Update: Partial<Database["public"]["Tables"]["sections"]["Row"]>;
        Relationships: [];
      };
      lessons: {
        Row: {
          id: string;
          section_id: string;
          title: string;
          type: LessonType;
          content_md: string | null;
          mux_asset_id: string | null;
          mux_playback_id: string | null;
          duration_seconds: number;
          is_preview: boolean;
          passing_score: number;
          position: number;
          status: LessonStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lessons"]["Row"]> & {
          section_id: string;
          title: string;
          type: LessonType;
          position: number;
        };
        Update: Partial<Database["public"]["Tables"]["lessons"]["Row"]>;
        Relationships: [];
      };
      lesson_materials: {
        Row: {
          id: string;
          lesson_id: string;
          file_name: string;
          file_url: string;
          file_size_bytes: number;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lesson_materials"]["Row"]> & {
          lesson_id: string;
          file_name: string;
          file_url: string;
          file_size_bytes: number;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_materials"]["Row"]>;
        Relationships: [];
      };
      quiz_questions: {
        Row: {
          id: string;
          lesson_id: string;
          question: string;
          options: string[];
          correct_option: number;
          position: number;
        };
        Insert: Partial<Database["public"]["Tables"]["quiz_questions"]["Row"]> & {
          lesson_id: string;
          question: string;
          options: string[];
          correct_option: number;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_questions"]["Row"]>;
        Relationships: [];
      };
      enrollments: {
        Row: {
          id: string;
          course_id: string;
          student_id: string;
          stripe_session_id: string | null;
          amount_paid_cents: number;
          status: EnrollmentStatus;
          refunded_at: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["enrollments"]["Row"]> & {
          course_id: string;
          student_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["enrollments"]["Row"]>;
        Relationships: [];
      };
      lesson_progress: {
        Row: {
          id: string;
          enrollment_id: string;
          lesson_id: string;
          seconds_watched: number;
          last_position_seconds: number;
          completed: boolean;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lesson_progress"]["Row"]> & {
          enrollment_id: string;
          lesson_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_progress"]["Row"]>;
        Relationships: [];
      };
      lesson_notes: {
        Row: {
          id: string;
          enrollment_id: string;
          lesson_id: string;
          timestamp_seconds: number;
          body: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lesson_notes"]["Row"]> & {
          enrollment_id: string;
          lesson_id: string;
          timestamp_seconds: number;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_notes"]["Row"]>;
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          course_id: string;
          student_id: string;
          rating: number;
          comment: string | null;
          is_hidden: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["reviews"]["Row"]> & {
          course_id: string;
          student_id: string;
          rating: number;
        };
        Update: Partial<Database["public"]["Tables"]["reviews"]["Row"]>;
        Relationships: [];
      };
      lesson_questions: {
        Row: {
          id: string;
          lesson_id: string;
          student_id: string;
          body: string;
          is_hidden: boolean;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lesson_questions"]["Row"]> & {
          lesson_id: string;
          student_id: string;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_questions"]["Row"]>;
        Relationships: [];
      };
      lesson_answers: {
        Row: {
          id: string;
          question_id: string;
          author_id: string;
          body: string;
          is_instructor: boolean;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lesson_answers"]["Row"]> & {
          question_id: string;
          author_id: string;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_answers"]["Row"]>;
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          target_type: "review" | "question";
          target_id: string;
          reported_by: string;
          reason: string;
          status: "pending" | "approved" | "rejected";
          created_at: string;
          reviewed_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["reports"]["Row"]> & {
          target_type: "review" | "question";
          target_id: string;
          reported_by: string;
          reason: string;
        };
        Update: Partial<Database["public"]["Tables"]["reports"]["Row"]>;
        Relationships: [];
      };
      coupons: {
        Row: {
          id: string;
          course_id: string;
          code: string;
          percent_off: number;
          expires_at: string | null;
          max_redemptions: number | null;
          times_redeemed: number;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["coupons"]["Row"]> & {
          course_id: string;
          code: string;
          percent_off: number;
        };
        Update: Partial<Database["public"]["Tables"]["coupons"]["Row"]>;
        Relationships: [];
      };
      payouts: {
        Row: {
          id: string;
          instructor_id: string;
          period_start: string;
          period_end: string;
          gross_cents: number;
          platform_fee_cents: number;
          net_cents: number;
          status: "pending" | "pending_configuration" | "paid";
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payouts"]["Row"]> & {
          instructor_id: string;
          period_start: string;
          period_end: string;
        };
        Update: Partial<Database["public"]["Tables"]["payouts"]["Row"]>;
        Relationships: [];
      };
      webhook_events: {
        Row: { id: string; provider: "stripe" | "mux"; processed_at: string };
        Insert: { id: string; provider: "stripe" | "mux"; processed_at?: string };
        Update: never;
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          resource_type: string;
          resource_id: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["audit_log"]["Row"]> & {
          action: string;
          resource_type: string;
        };
        Update: never;
        Relationships: [];
      };
      auth_rate_limits: {
        Row: { id: string; key: string; action: string; created_at: string };
        Insert: { id?: string; key: string; action: string; created_at?: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      course_stats: {
        Row: {
          course_id: string;
          avg_rating: number;
          reviews_count: number;
          students_count: number;
          total_minutes: number;
        };
        Relationships: [];
      };
      public_profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          role: UserRole;
        };
        Relationships: [];
      };
      course_catalog: {
        Row: {
          id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          thumbnail_url: string | null;
          price_cents: number;
          currency: string;
          level: CourseLevel | null;
          category_id: string | null;
          category_name: string | null;
          category_slug: string | null;
          instructor_id: string;
          instructor_name: string | null;
          instructor_avatar_url: string | null;
          published_at: string | null;
          avg_rating: number;
          reviews_count: number;
          students_count: number;
          total_minutes: number;
        };
        Relationships: [];
      };
      course_curriculum: {
        Row: {
          course_id: string;
          section_id: string;
          section_title: string;
          section_position: number;
          lesson_id: string;
          lesson_title: string;
          lesson_type: LessonType;
          duration_seconds: number;
          is_preview: boolean;
          lesson_position: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      reorder_sections: {
        Args: { p_course_id: string; p_ordered_ids: string[] };
        Returns: undefined;
      };
      reorder_lessons: {
        Args: { p_section_id: string; p_ordered_ids: string[] };
        Returns: undefined;
      };
      refresh_course_stats: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      slugify: {
        Args: { value: string };
        Returns: string;
      };
    };
  };
}
