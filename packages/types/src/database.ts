
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activities": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": number,"metadata": NonNullable<Json>,"review_id": string | null,"target_user_id": string | null,"verb": Database["public"]['Enums']["activity_verb"],"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"review_id"?: string | null,"target_user_id"?: string | null,"verb": Database["public"]['Enums']["activity_verb"],"work_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"review_id"?: string | null,"target_user_id"?: string | null,"verb"?: Database["public"]['Enums']["activity_verb"],"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "activities_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"admin_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"author_id": string | null,"claim_id": string | null,"created_at": string,"detail": NonNullable<Json>,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"author_id"?: string | null,"claim_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"author_id"?: string | null,"claim_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_log_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_log_claim_id_fkey"
      columns: ["claim_id"]
isOneToOne: false
      referencedRelation: "author_claims"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_posts": {
                  Row: {
                    "author_id": string,"posted_at": string,"told": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"posted_at"?: string,"told": boolean
                  }
                  Update: {
                    "author_id"?: string,"posted_at"?: string,"told"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_reports": {
                  Row: {
                    "announcement_id": string,"created_at": string,"note": string | null,"reason": string,"resolved_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"created_at"?: string,"note"?: string | null,"reason": string,"resolved_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "announcement_id"?: string,"created_at"?: string,"note"?: string | null,"reason"?: string,"resolved_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_reports_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "author_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_reports_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["announcement_id"]
    },{
      foreignKeyName: "announcement_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"author_announcements": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"hidden_at": string | null,"hidden_reason": string | null,"id": string,"image_path": string | null,"kind": Database["public"]['Enums']["announcement_kind"],"link_url": string | null,"published_at": string | null,"title": string | null,"updated_at": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"hidden_at"?: string | null,"hidden_reason"?: string | null,"id"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["announcement_kind"],"link_url"?: string | null,"published_at"?: string | null,"title"?: string | null,"updated_at"?: string,"work_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"hidden_at"?: string | null,"hidden_reason"?: string | null,"id"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["announcement_kind"],"link_url"?: string | null,"published_at"?: string | null,"title"?: string | null,"updated_at"?: string,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_announcements_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "author_profiles"
      referencedColumns: ["author_id"]
    },{
      foreignKeyName: "author_announcements_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "author_announcements_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"author_book_links": {
                  Row: {
                    "author_id": string,"links": NonNullable<Json>,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"links"?: NonNullable<Json>,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "author_id"?: string,"links"?: NonNullable<Json>,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_book_links_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "author_profiles"
      referencedColumns: ["author_id"]
    },{
      foreignKeyName: "author_book_links_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "author_book_links_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"author_claims": {
                  Row: {
                    "author_id": string | null,"books": string | null,"contact_email": string | null,"created_at": string,"decided_at": string | null,"details": string | null,"id": string,"publisher_url": string | null,"reply": string | null,"requested_name": string | null,"reviewer_message": string | null,"social_url": string | null,"status": Database["public"]['Enums']["author_claim_status"],"updated_at": string,"user_id": string,"wants_founding": boolean,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"books"?: string | null,"contact_email"?: string | null,"created_at"?: string,"decided_at"?: string | null,"details"?: string | null,"id"?: string,"publisher_url"?: string | null,"reply"?: string | null,"requested_name"?: string | null,"reviewer_message"?: string | null,"social_url"?: string | null,"status"?: Database["public"]['Enums']["author_claim_status"],"updated_at"?: string,"user_id": string,"wants_founding"?: boolean,"website_url"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"books"?: string | null,"contact_email"?: string | null,"created_at"?: string,"decided_at"?: string | null,"details"?: string | null,"id"?: string,"publisher_url"?: string | null,"reply"?: string | null,"requested_name"?: string | null,"reviewer_message"?: string | null,"social_url"?: string | null,"status"?: Database["public"]['Enums']["author_claim_status"],"updated_at"?: string,"user_id"?: string,"wants_founding"?: boolean,"website_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_claims_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "author_claims_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"author_follows": {
                  Row: {
                    "author_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"created_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "author_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_follows_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "author_follows_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"author_managers": {
                  Row: {
                    "author_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "author_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_managers_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "author_managers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"author_profiles": {
                  Row: {
                    "author_id": string,"banner_path": string | null,"bio": string | null,"featured_work_id": string | null,"newsletter_url": string | null,"photo_path": string | null,"socials": NonNullable<Json>,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"banner_path"?: string | null,"bio"?: string | null,"featured_work_id"?: string | null,"newsletter_url"?: string | null,"photo_path"?: string | null,"socials"?: NonNullable<Json>,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"banner_path"?: string | null,"bio"?: string | null,"featured_work_id"?: string | null,"newsletter_url"?: string | null,"photo_path"?: string | null,"socials"?: NonNullable<Json>,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_profiles_author_id_fkey"
      columns: ["author_id"]
isOneToOne: true
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "author_profiles_featured_work_id_fkey"
      columns: ["featured_work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "author_profiles_featured_work_id_fkey"
      columns: ["featured_work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"author_promo_visits_daily": {
                  Row: {
                    "author_id": string,"day": string,"visits": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"day"?: string,"visits"?: number
                  }
                  Update: {
                    "author_id"?: string,"day"?: string,"visits"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_promo_visits_daily_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    }
                  ]
                },"author_redirects": {
                  Row: {
                    "address": string,"author_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"author_id": string,"created_at"?: string
                  }
                  Update: {
                    "address"?: string,"author_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_redirects_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    }
                  ]
                },"author_referrals": {
                  Row: {
                    "author_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "author_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_referrals_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "author_referrals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"author_views_daily": {
                  Row: {
                    "author_id": string,"day": string,"views": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"day"?: string,"views"?: number
                  }
                  Update: {
                    "author_id"?: string,"day"?: string,"views"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "author_views_daily_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    }
                  ]
                },"authors": {
                  Row: {
                    "bio": string | null,"birth_date": string | null,"catalogue_checked_at": string | null,"created_at": string,"death_date": string | null,"followers_count": number,"id": string,"is_founding": boolean,"is_verified": boolean,"name": string,"open_library_id": string | null,"photo_credit": string | null,"photo_credit_url": string | null,"photo_url": string | null,"releases_checked_at": string | null,"slug": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"birth_date"?: string | null,"catalogue_checked_at"?: string | null,"created_at"?: string,"death_date"?: string | null,"followers_count"?: number,"id"?: string,"is_founding"?: boolean,"is_verified"?: boolean,"name": string,"open_library_id"?: string | null,"photo_credit"?: string | null,"photo_credit_url"?: string | null,"photo_url"?: string | null,"releases_checked_at"?: string | null,"slug"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "bio"?: string | null,"birth_date"?: string | null,"catalogue_checked_at"?: string | null,"created_at"?: string,"death_date"?: string | null,"followers_count"?: number,"id"?: string,"is_founding"?: boolean,"is_verified"?: boolean,"name"?: string,"open_library_id"?: string | null,"photo_credit"?: string | null,"photo_credit_url"?: string | null,"photo_url"?: string | null,"releases_checked_at"?: string | null,"slug"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bestseller_entries": {
                  Row: {
                    "author": string,"cover_url": string | null,"isbn13": string | null,"list_date": string,"list_name": string,"rank": number,"rank_last_week": number,"title": string,"weeks_on_list": number,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author": string,"cover_url"?: string | null,"isbn13"?: string | null,"list_date": string,"list_name": string,"rank": number,"rank_last_week"?: number,"title": string,"weeks_on_list"?: number,"work_id"?: string | null
                  }
                  Update: {
                    "author"?: string,"cover_url"?: string | null,"isbn13"?: string | null,"list_date"?: string,"list_name"?: string,"rank"?: number,"rank_last_week"?: number,"title"?: string,"weeks_on_list"?: number,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bestseller_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "bestseller_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"book_holds": {
                  Row: {
                    "author": string | null,"checked_at": string | null,"checks": number,"created_at": string,"filled_at": string | null,"id": string,"isbn13": string | null,"lapsed_at": string | null,"notified_at": string | null,"title": string,"user_id": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: string | null,"checked_at"?: string | null,"checks"?: number,"created_at"?: string,"filled_at"?: string | null,"id"?: string,"isbn13"?: string | null,"lapsed_at"?: string | null,"notified_at"?: string | null,"title": string,"user_id": string,"work_id"?: string | null
                  }
                  Update: {
                    "author"?: string | null,"checked_at"?: string | null,"checks"?: number,"created_at"?: string,"filled_at"?: string | null,"id"?: string,"isbn13"?: string | null,"lapsed_at"?: string | null,"notified_at"?: string | null,"title"?: string,"user_id"?: string,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "book_holds_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "book_holds_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "book_holds_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_requests": {
                  Row: {
                    "author_id": string,"cover_path": string | null,"created_at": string,"decided_at": string | null,"description": string | null,"id": string,"isbn_13": string | null,"kind": Database["public"]['Enums']["catalog_request_kind"],"links": NonNullable<Json>,"note": string | null,"release_confirmed": boolean,"release_date": string | null,"reviewer_message": string | null,"series_name": string | null,"series_position": number | null,"status": Database["public"]['Enums']["catalog_request_status"],"subtitle": string | null,"title": string | null,"user_id": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"cover_path"?: string | null,"created_at"?: string,"decided_at"?: string | null,"description"?: string | null,"id"?: string,"isbn_13"?: string | null,"kind": Database["public"]['Enums']["catalog_request_kind"],"links"?: NonNullable<Json>,"note"?: string | null,"release_confirmed"?: boolean,"release_date"?: string | null,"reviewer_message"?: string | null,"series_name"?: string | null,"series_position"?: number | null,"status"?: Database["public"]['Enums']["catalog_request_status"],"subtitle"?: string | null,"title"?: string | null,"user_id"?: string,"work_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"cover_path"?: string | null,"created_at"?: string,"decided_at"?: string | null,"description"?: string | null,"id"?: string,"isbn_13"?: string | null,"kind"?: Database["public"]['Enums']["catalog_request_kind"],"links"?: NonNullable<Json>,"note"?: string | null,"release_confirmed"?: boolean,"release_date"?: string | null,"reviewer_message"?: string | null,"series_name"?: string | null,"series_position"?: number | null,"status"?: Database["public"]['Enums']["catalog_request_status"],"subtitle"?: string | null,"title"?: string | null,"user_id"?: string,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_requests_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_requests_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "catalog_requests_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"club_invites": {
                  Row: {
                    "club_id": string,"created_at": string,"created_by": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"created_by"?: string | null,"token"?: string
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"created_by"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_invites_club_id_fkey"
      columns: ["club_id"]
isOneToOne: true
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_members": {
                  Row: {
                    "club_id": string,"joined_at": string,"role": Database["public"]['Enums']["club_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"joined_at"?: string,"role"?: Database["public"]['Enums']["club_role"],"user_id": string
                  }
                  Update: {
                    "club_id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["club_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_members_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_posts": {
                  Row: {
                    "body": string,"club_id": string,"club_read_id": string | null,"created_at": string,"id": string,"spoiler_page": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"club_id": string,"club_read_id"?: string | null,"created_at"?: string,"id"?: string,"spoiler_page"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"club_id"?: string,"club_read_id"?: string | null,"created_at"?: string,"id"?: string,"spoiler_page"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_posts_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_club_read_id_fkey"
      columns: ["club_read_id"]
isOneToOne: false
      referencedRelation: "club_reads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_reads": {
                  Row: {
                    "club_id": string,"created_at": string,"ends_on": string | null,"id": string,"starts_on": string | null,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on"?: string | null,"work_id": string
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on"?: string | null,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_reads_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_reads_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "club_reads_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"clubs": {
                  Row: {
                    "cover_color": string | null,"created_at": string,"description": string | null,"id": string,"is_private": boolean,"name": string,"owner_id": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_color"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_private"?: boolean,"name": string,"owner_id"?: string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "cover_color"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_private"?: boolean,"name"?: string,"owner_id"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clubs_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"editions": {
                  Row: {
                    "audio_minutes": number | null,"cover_url": string | null,"created_at": string,"format": Database["public"]['Enums']["edition_format"],"id": string,"isbn_10": string | null,"isbn_13": string | null,"language": string | null,"open_library_id": string | null,"page_count": number | null,"published_date": string | null,"publisher": string | null,"title": string | null,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_minutes"?: number | null,"cover_url"?: string | null,"created_at"?: string,"format"?: Database["public"]['Enums']["edition_format"],"id"?: string,"isbn_10"?: string | null,"isbn_13"?: string | null,"language"?: string | null,"open_library_id"?: string | null,"page_count"?: number | null,"published_date"?: string | null,"publisher"?: string | null,"title"?: string | null,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "audio_minutes"?: number | null,"cover_url"?: string | null,"created_at"?: string,"format"?: Database["public"]['Enums']["edition_format"],"id"?: string,"isbn_10"?: string | null,"isbn_13"?: string | null,"language"?: string | null,"open_library_id"?: string | null,"page_count"?: number | null,"published_date"?: string | null,"publisher"?: string | null,"title"?: string | null,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "editions_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "editions_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"email_preferences": {
                  Row: {
                    "email_author_news": boolean,"email_reminders": boolean,"monthly_picks": boolean,"monthly_picks_issue": string | null,"notify_author_releases": boolean,"notify_author_updates": boolean,"unsubscribe_token": string,"updated_at": string,"user_id": string,"welcomed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "email_author_news"?: boolean,"email_reminders"?: boolean,"monthly_picks"?: boolean,"monthly_picks_issue"?: string | null,"notify_author_releases"?: boolean,"notify_author_updates"?: boolean,"unsubscribe_token"?: string,"updated_at"?: string,"user_id": string,"welcomed_at"?: string | null
                  }
                  Update: {
                    "email_author_news"?: boolean,"email_reminders"?: boolean,"monthly_picks"?: boolean,"monthly_picks_issue"?: string | null,"notify_author_releases"?: boolean,"notify_author_updates"?: boolean,"unsubscribe_token"?: string,"updated_at"?: string,"user_id"?: string,"welcomed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"follower_id": string,"following_id": string,"status": Database["public"]['Enums']["follow_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"follower_id"?: string,"following_id": string,"status"?: Database["public"]['Enums']["follow_status"]
                  }
                  Update: {
                    "created_at"?: string,"follower_id"?: string,"following_id"?: string,"status"?: Database["public"]['Enums']["follow_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"news_items": {
                  Row: {
                    "announcement_id": string | null,"author_id": string | null,"author_name": string | null,"cover_url": string | null,"data": NonNullable<Json>,"expires_at": string | null,"happens_at": string | null,"headline": string,"id": string,"key": string,"kind": Database["public"]['Enums']["news_kind"],"label": string | null,"published_at": string,"source": string | null,"title": string | null,"url": string | null,"weight": number,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id"?: string | null,"author_id"?: string | null,"author_name"?: string | null,"cover_url"?: string | null,"data"?: NonNullable<Json>,"expires_at"?: string | null,"happens_at"?: string | null,"headline": string,"id"?: string,"key": string,"kind": Database["public"]['Enums']["news_kind"],"label"?: string | null,"published_at"?: string,"source"?: string | null,"title"?: string | null,"url"?: string | null,"weight"?: number,"work_id"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"author_id"?: string | null,"author_name"?: string | null,"cover_url"?: string | null,"data"?: NonNullable<Json>,"expires_at"?: string | null,"happens_at"?: string | null,"headline"?: string,"id"?: string,"key"?: string,"kind"?: Database["public"]['Enums']["news_kind"],"label"?: string | null,"published_at"?: string,"source"?: string | null,"title"?: string | null,"url"?: string | null,"weight"?: number,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_items_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "author_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_items_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["announcement_id"]
    },{
      foreignKeyName: "news_items_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_items_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "news_items_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "announcement_id": string | null,"author_id": string | null,"created_at": string,"emailed_at": string | null,"event_key": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"read_at": string | null,"user_id": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id"?: string | null,"author_id"?: string | null,"created_at"?: string,"emailed_at"?: string | null,"event_key": string,"id"?: string,"kind": Database["public"]['Enums']["notification_kind"],"read_at"?: string | null,"user_id": string,"work_id"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"author_id"?: string | null,"created_at"?: string,"emailed_at"?: string | null,"event_key"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"read_at"?: string | null,"user_id"?: string,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "author_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["announcement_id"]
    },{
      foreignKeyName: "notifications_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "notifications_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"display_name": string | null,"followers_count": number,"following_count": number,"id": string,"is_private": boolean,"role": Database["public"]['Enums']["user_role"],"theme_color": string | null,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"followers_count"?: number,"following_count"?: number,"id": string,"is_private"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"theme_color"?: string | null,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"followers_count"?: number,"following_count"?: number,"id"?: string,"is_private"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"theme_color"?: string | null,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reading_sessions": {
                  Row: {
                    "created_at": string,"current_page": number | null,"edition_id": string | null,"finished_at": string | null,"id": string,"percent": number | null,"started_at": string,"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_page"?: number | null,"edition_id"?: string | null,"finished_at"?: string | null,"id"?: string,"percent"?: number | null,"started_at"?: string,"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"current_page"?: number | null,"edition_id"?: string | null,"finished_at"?: string | null,"id"?: string,"percent"?: number | null,"started_at"?: string,"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reading_sessions_edition_id_fkey"
      columns: ["edition_id"]
isOneToOne: false
      referencedRelation: "editions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reading_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reading_sessions_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "reading_sessions_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"release_reminders": {
                  Row: {
                    "created_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id"?: string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "release_reminders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "release_reminders_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "release_reminders_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"notified_at": string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string,"resolved_at": string | null,"snapshot": Json,"target_id": string,"target_type": Database["public"]['Enums']["report_target"],"target_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"notified_at"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string,"resolved_at"?: string | null,"snapshot"?: Json,"target_id": string,"target_type": Database["public"]['Enums']["report_target"],"target_user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"notified_at"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string,"resolved_at"?: string | null,"snapshot"?: Json,"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"],"target_user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"parent_id": string | null,"review_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"parent_id"?: string | null,"review_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"parent_id"?: string | null,"review_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "review_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_likes": {
                  Row: {
                    "created_at": string,"review_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"review_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"review_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_likes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string | null,"comments_count": number,"created_at": string,"edition_id": string | null,"has_spoilers": boolean,"id": string,"likes_count": number,"rating": number | null,"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"comments_count"?: number,"created_at"?: string,"edition_id"?: string | null,"has_spoilers"?: boolean,"id"?: string,"likes_count"?: number,"rating"?: number | null,"updated_at"?: string,"user_id"?: string,"work_id": string
                  }
                  Update: {
                    "body"?: string | null,"comments_count"?: number,"created_at"?: string,"edition_id"?: string | null,"has_spoilers"?: boolean,"id"?: string,"likes_count"?: number,"rating"?: number | null,"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_edition_id_fkey"
      columns: ["edition_id"]
isOneToOne: false
      referencedRelation: "editions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "reviews_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"search_misses": {
                  Row: {
                    "dismissed_at": string | null,"first_at": string,"id": number,"last_at": string,"note_closed_at": string | null,"notified_at": string | null,"query": string,"times": number,"told_by": string,"user_id": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "dismissed_at"?: string | null,"first_at"?: string,"id"?: never,"last_at"?: string,"note_closed_at"?: string | null,"notified_at"?: string | null,"query": string,"times"?: number,"told_by"?: string,"user_id": string,"work_id"?: string | null
                  }
                  Update: {
                    "dismissed_at"?: string | null,"first_at"?: string,"id"?: never,"last_at"?: string,"note_closed_at"?: string | null,"notified_at"?: string | null,"query"?: string,"times"?: number,"told_by"?: string,"user_id"?: string,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "search_misses_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "search_misses_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "search_misses_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"series": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"name": string,"open_library_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"open_library_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"open_library_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"series_works": {
                  Row: {
                    "position": number | null,"series_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "position"?: number | null,"series_id": string,"work_id": string
                  }
                  Update: {
                    "position"?: number | null,"series_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "series_works_series_id_fkey"
      columns: ["series_id"]
isOneToOne: false
      referencedRelation: "series"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "series_works_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "series_works_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"shelf_items": {
                  Row: {
                    "added_at": string,"position": number,"shelf_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"position"?: number,"shelf_id": string,"work_id": string
                  }
                  Update: {
                    "added_at"?: string,"position"?: number,"shelf_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shelf_items_shelf_id_fkey"
      columns: ["shelf_id"]
isOneToOne: false
      referencedRelation: "shelves"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shelf_items_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "shelf_items_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"shelves": {
                  Row: {
                    "color": string | null,"created_at": string,"description": string | null,"emoji": string | null,"id": string,"is_public": boolean,"name": string,"position": number,"slug": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"id"?: string,"is_public"?: boolean,"name": string,"position"?: number,"slug": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"id"?: string,"is_public"?: boolean,"name"?: string,"position"?: number,"slug"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shelves_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tag_votes": {
                  Row: {
                    "created_at": string,"tag_id": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"tag_id": string,"user_id"?: string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"tag_id"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tag_votes_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tag_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tag_votes_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "tag_votes_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["tag_kind"],"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": Database["public"]['Enums']["tag_kind"],"name": string,"slug": string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["tag_kind"],"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tip_answers": {
                  Row: {
                    "created_at": string,"description_hash": string,"guesses": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description_hash": string,"guesses": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"description_hash"?: string,"guesses"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"tip_asks": {
                  Row: {
                    "created_at": string,"description": string,"found": number,"id": number,"suggested": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"found"?: number,"id"?: never,"suggested"?: number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"found"?: number,"id"?: never,"suggested"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tip_asks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_books": {
                  Row: {
                    "created_at": string,"edition_id": string | null,"finished_at": string | null,"page_count": number | null,"position": number | null,"shelved_at": string,"started_at": string | null,"status": Database["public"]['Enums']["reading_status"],"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"edition_id"?: string | null,"finished_at"?: string | null,"page_count"?: number | null,"position"?: number | null,"shelved_at"?: string,"started_at"?: string | null,"status": Database["public"]['Enums']["reading_status"],"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"edition_id"?: string | null,"finished_at"?: string | null,"page_count"?: number | null,"position"?: number | null,"shelved_at"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["reading_status"],"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_books_edition_id_fkey"
      columns: ["edition_id"]
isOneToOne: false
      referencedRelation: "editions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_books_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_books_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "user_books_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_buy_clicks_daily": {
                  Row: {
                    "clicks": number,"day": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clicks"?: number,"day"?: string,"work_id": string
                  }
                  Update: {
                    "clicks"?: number,"day"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_buy_clicks_daily_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "work_buy_clicks_daily_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_contributors": {
                  Row: {
                    "author_id": string,"position": number,"role": Database["public"]['Enums']["contributor_role"],"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"position"?: number,"role"?: Database["public"]['Enums']["contributor_role"],"work_id": string
                  }
                  Update: {
                    "author_id"?: string,"position"?: number,"role"?: Database["public"]['Enums']["contributor_role"],"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_contributors_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_contributors_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "work_contributors_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_redirects": {
                  Row: {
                    "created_at": string,"old_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"old_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"old_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_redirects_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "work_redirects_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_tags": {
                  Row: {
                    "seeded": boolean,"tag_id": string,"votes": number,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "seeded"?: boolean,"tag_id": string,"votes"?: number,"work_id": string
                  }
                  Update: {
                    "seeded"?: boolean,"tag_id"?: string,"votes"?: number,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_tags_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "notification_details"
      referencedColumns: ["work_id"]
    },{
      foreignKeyName: "work_tags_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"works": {
                  Row: {
                    "avg_rating": number,"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn": string | null,"cover_checked_at": string | null,"cover_color": string | null,"cover_source": Database["public"]['Enums']["cover_source"] | null,"cover_url": string | null,"created_at": string,"description": string | null,"embedding": string | null,"first_published_year": number | null,"id": string,"moods_checked_at": string | null,"open_library_id": string | null,"original_language": string | null,"ratings_count": number,"release_confirmed": boolean,"release_date": string | null,"reviews_count": number,"search": unknown,"shelved_count": number,"subtitle": string | null,"title": string,"upcoming_since": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_rating"?: number,"backdrop_style"?: Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn"?: string | null,"cover_checked_at"?: string | null,"cover_color"?: string | null,"cover_source"?: Database["public"]['Enums']["cover_source"] | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"embedding"?: string | null,"first_published_year"?: number | null,"id"?: string,"moods_checked_at"?: string | null,"open_library_id"?: string | null,"original_language"?: string | null,"ratings_count"?: number,"release_confirmed"?: boolean,"release_date"?: string | null,"reviews_count"?: number,"search"?: never,"shelved_count"?: number,"subtitle"?: string | null,"title": string,"upcoming_since"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avg_rating"?: number,"backdrop_style"?: Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn"?: string | null,"cover_checked_at"?: string | null,"cover_color"?: string | null,"cover_source"?: Database["public"]['Enums']["cover_source"] | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"embedding"?: string | null,"first_published_year"?: number | null,"id"?: string,"moods_checked_at"?: string | null,"open_library_id"?: string | null,"original_language"?: string | null,"ratings_count"?: number,"release_confirmed"?: boolean,"release_date"?: string | null,"reviews_count"?: number,"search"?: never,"shelved_count"?: number,"subtitle"?: string | null,"title"?: string,"upcoming_since"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "notification_details": {
                  Row: {
                    "announcement_id": string | null,"announcement_kind": Database["public"]['Enums']["announcement_kind"] | null,"announcement_text": string | null,"announcement_title": string | null,"author_id": string | null,"author_name": string | null,"author_verified": boolean | null,"cover_color": string | null,"cover_url": string | null,"created_at": string,"emailed_at": string | null,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"read_at": string | null,"release_confirmed": boolean | null,"release_date": string | null,"user_id": string,"work_id": string | null,"work_title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "notifications_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "answer_author_claim":
{ Args: { "p_claim": string,"p_reply": string }; Returns: undefined
                           },
"arrange_shelf":
{ Args: { "p_status": Database["public"]['Enums']["reading_status"],"p_work_ids": (string)[] }; Returns: undefined
                           },
"author_insights":
{ Args: { "p_author": string }; Returns: Json
                           },
"author_news":
{ Args: { "max_results"?: number,"target": string }; Returns: {
              "author_id": string,"author_name": string,"book_id": string,"cover_color": string,"cover_url": string,"for_you": boolean,"happens_at": string,"headline": string,"id": string,"kind": Database["public"]['Enums']["news_kind"],"label": string,"published_at": string,"shelf_status": Database["public"]['Enums']["reading_status"],"source": string,"title": string,"url": string,"work_id": string
            }[]
                           },
"author_slug_for":
{ Args: { "p_author": string }; Returns: string
                           },
"authors_to_refresh":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string,"name": string,"open_library_id": string,"photo_url": string,"readers": number
            }[]
                           },
"buzz_works":
{ Args: { "days"?: number,"max_results"?: number,"min_readers"?: number }; Returns: {
              "club_posts": number,"clubs": number,"finished": number,"readers": number,"reviewed": number,"shelved": number,"started": number,"work_id": string
            }[]
                           },
"can_view_user":
{ Args: { "target": string }; Returns: boolean
                           },
"club_invite_preview":
{ Args: { "p_token": string }; Returns: {
              "cover_color": string,"description": string,"id": string,"is_member": boolean,"is_private": boolean,"member_count": number,"name": string,"slug": string
            }[]
                           },
"club_invite_token":
{ Args: { "p_club_id": string,"p_reset"?: boolean }; Returns: string
                           },
"count_author_view":
{ Args: { "p_author": string }; Returns: undefined
                           },
"count_buy_click":
{ Args: { "p_work": string }; Returns: undefined
                           },
"count_promo_visit":
{ Args: { "p_from": string }; Returns: string
                           },
"featured_pool":
{ Args: { "max_results"?: number }; Returns: {
              "work_id": string
            }[]
                           },
"followed_upcoming":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string,"author_name": string,"cover_color": string,"cover_url": string,"id": string,"release_confirmed": boolean,"release_date": string,"title": string
            }[]
                           },
"get_club_posts":
{ Args: { "before"?: string,"max_results"?: number,"p_club_id": string }; Returns: {
              "avatar_url": string,"body": string,"club_read_id": string,"created_at": string,"display_name": string,"id": string,"is_hidden": boolean,"spoiler_page": number,"theme_color": string,"updated_at": string,"user_id": string,"username": string,"work_id": string
            }[]
                           },
"get_feed":
{ Args: { "before"?: string,"max_results"?: number }; Returns: {
              "actor_id": string,
"created_at": string,
"id": number,
"metadata": NonNullable<Json>,
"review_id": string | null,
"target_user_id": string | null,
"verb": Database["public"]['Enums']["activity_verb"],
"work_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "activities"
        isOneToOne: false
        isSetofReturn: true
      } },
"has_crowd":
{ Args: { "book_status"?: Database["public"]['Enums']["reading_status"] }; Returns: boolean
                           },
"import_reading_history":
{ Args: { "p_items": Json }; Returns: {
              "outcome": string,"work_id": string
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_author_manager":
{ Args: { "target": string }; Returns: boolean
                           },
"is_blocked_between":
{ Args: { "a": string,"b": string }; Returns: boolean
                           },
"is_club_admin":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"is_club_member":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"is_credited":
{ Args: { "p_author": string,"p_work": string }; Returns: boolean
                           },
"is_importing":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_librarian":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_club_with_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"found_book_notes":
{ Args: Record<PropertyKey, never>; Returns: {
              "author": string | null,"cover_color": string | null,"cover_url": string | null,"id": number,"query": string,"title": string,"work_id": string
            }[]
                           },
"close_found_book_note":
{ Args: { "note_id": number }; Returns: undefined
                           },
"log_search_miss":
{ Args: { "q": string }; Returns: undefined
                           },
"merge_authors":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"merge_authors_rows":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"merge_works":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"merge_works_rows":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"min_crowd":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"moderate_announcement":
{ Args: { "p_announcement": string,"p_decision": string,"p_reason"?: string }; Returns: string
                           },
"monthly_picks":
{ Args: { "max_results"?: number,"target": string }; Returns: {
              "context": string,"reason": string,"work_id": string
            }[]
                           },
"monthly_picks_recipients":
{ Args: { "issue": string,"max_results"?: number }; Returns: {
              "display_name": string,"email": string,"unsubscribe_token": string,"user_id": string,"username": string
            }[]
                           },
"mood_seed_retire_at":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"my_notifications":
{ Args: { "max_results"?: number,"skip"?: number }; Returns: {
              "announcement_id": string,"announcement_kind": Database["public"]['Enums']["announcement_kind"],"announcement_text": string,"announcement_title": string,"author_id": string,"author_name": string,"author_verified": boolean,"cover_color": string,"cover_url": string,"created_at": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"read_at": string,"release_confirmed": boolean,"release_date": string,"work_id": string,"work_title": string
            }[]
                           },
"news_feed":
{ Args: { "max_results"?: number }; Returns: {
              "announcement_id": string,"author_id": string,"author_name": string,"book_id": string,"cover_color": string,"cover_url": string,"followed": boolean,"for_you": boolean,"happens_at": string,"headline": string,"id": string,"kind": Database["public"]['Enums']["news_kind"],"label": string,"published_at": string,"shelf_status": Database["public"]['Enums']["reading_status"],"source": string,"title": string,"url": string,"work_id": string
            }[]
                           },
"next_read":
{ Args: Record<PropertyKey, never>; Returns: {
              "context": string,"reason": string,"work_id": string
            }[]
                           },
"nightstand_works":
{ Args: { "max_results"?: number }; Returns: {
              "readers": number,"work_id": string
            }[]
                           },
"profile_stats":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"promoting_author":
{ Args: { "p_from": string }; Returns: string
                           },
"publish_announcement":
{ Args: { "p_announcement": string }; Returns: number
                           },
"reader_page":
{ Args: { "p_work_id": string }; Returns: number
                           },
"record_author_referral":
{ Args: { "p_from": string }; Returns: string
                           },
"report_announcement":
{ Args: { "p_announcement": string,"p_note"?: string,"p_reason": string }; Returns: undefined
                           },
"review_author_claim":
{ Args: { "p_author"?: string,"p_claim": string,"p_decision": string,"p_message"?: string,"p_transfer"?: boolean }; Returns: {
              "author_id": string,"transferred_from": string
            }[]
                           },
"review_catalog_request":
{ Args: { "p_cover"?: string,"p_decision": string,"p_message"?: string,"p_request": string,"p_work"?: string }; Returns: string
                           },
"revoke_author_access":
{ Args: { "p_author": string,"p_reason": string }; Returns: string
                           },
"search_authors":
{ Args: { "max_results"?: number,"q": string }; Returns: {
              "birth_date": string,"death_date": string,"id": string,"name": string,"works": number
            }[]
                           },
"search_catalog":
{ Args: { "max_results"?: number,"q"?: string,"tag_slugs"?: (string)[] }; Returns: {
              "avg_rating": number,
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,
"bookshop_isbn": string | null,
"cover_checked_at": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"moods_checked_at": string | null,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"release_confirmed": boolean,
"release_date": string | null,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
"upcoming_since": string | null,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "works"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_works":
{ Args: { "max_results"?: number,"q": string }; Returns: {
              "avg_rating": number,
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,
"bookshop_isbn": string | null,
"cover_checked_at": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"moods_checked_at": string | null,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"release_confirmed": boolean,
"release_date": string | null,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
"upcoming_since": string | null,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "works"
        isOneToOne: false
        isSetofReturn: true
      } },
"send_due_notices":
{ Args: Record<PropertyKey, never>; Returns: {
              "releases": number,"reminders": number,"upcoming": number
            }[]
                           },
"set_founding_author":
{ Args: { "p_author": string,"p_founding": boolean }; Returns: undefined
                           },
"similar_works":
{ Args: { "max_results"?: number,"p_work_id": string }; Returns: {
              "avg_rating": number,
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,
"bookshop_isbn": string | null,
"cover_checked_at": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"moods_checked_at": string | null,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"release_confirmed": boolean,
"release_date": string | null,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
"upcoming_since": string | null,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "works"
        isOneToOne: false
        isSetofReturn: true
      } },
"submit_author_claim":
{ Args: { "p_author"?: string,"p_books"?: string,"p_details"?: string,"p_email"?: string,"p_name"?: string,"p_publisher"?: string,"p_social"?: string,"p_website"?: string }; Returns: string
                           },
"tag_drawer_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "kind": Database["public"]['Enums']["tag_kind"],"name": string,"slug": string,"works": number
            }[]
                           },
"unread_notifications":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"unsent_notices":
{ Args: { "max_readers"?: number }; Returns: {
              "announcement_id": string,"announcement_text": string,"announcement_title": string,"author_id": string,"author_name": string,"display_name": string,"email": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"release_confirmed": boolean,"release_date": string,"unsubscribe_token": string,"user_id": string,"username": string,"work_id": string,"work_title": string
            }[]
                           },
"unsubscribe_monthly_picks":
{ Args: { "token": string }; Returns: boolean
                           },
"unsubscribe_notices":
{ Args: { "token": string }; Returns: boolean
                           },
"valid_author_socials":
{ Args: { "links": Json }; Returns: boolean
                           },
"valid_book_links":
{ Args: { "links": Json }; Returns: boolean
                           },
"watched_authors":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string,"name": string,"open_library_id": string,"readers": number
            }[]
                           },
"work_rating_distribution":
{ Args: { "p_work_id": string }; Returns: {
              "ratings": number,"stars": number
            }[]
                           }
          }
          Enums: {
            "activity_verb": "shelved"|"started"|"finished"|"dnf"|"rated"|"reviewed"|"followed","announcement_kind": "update"|"new_book"|"cover_reveal"|"release_date"|"writing"|"event"|"promotion","author_claim_status": "pending"|"needs_info"|"approved"|"rejected"|"revoked","backdrop_style": "cover"|"motif"|"setting"|"generated","catalog_request_kind": "new_book"|"correction","catalog_request_status": "pending"|"approved"|"rejected"|"withdrawn","club_role": "owner"|"moderator"|"member","contributor_role": "author"|"translator"|"illustrator"|"editor"|"narrator","cover_source": "open_library"|"google_books"|"manual","edition_format": "hardcover"|"paperback"|"mass_market"|"ebook"|"audiobook"|"other","follow_status": "pending"|"accepted","news_kind": "chart"|"release"|"buzz"|"article"|"award"|"adaptation"|"announcement","notification_kind": "author_update"|"upcoming_book"|"author_release"|"release_reminder","reading_status": "want_to_read"|"reading"|"read"|"did_not_finish","tag_kind": "genre"|"mood"|"trope"|"pace"|"content_warning","user_role": "member"|"librarian"|"admin","report_reason": "spam"|"harassment"|"hate"|"sexual"|"violence"|"self_harm"|"other","report_target": "club_post"|"review"|"profile"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_verb": ["shelved", "started", "finished", "dnf", "rated", "reviewed", "followed"],"announcement_kind": ["update", "new_book", "cover_reveal", "release_date", "writing", "event", "promotion"],"author_claim_status": ["pending", "needs_info", "approved", "rejected", "revoked"],"backdrop_style": ["cover", "motif", "setting", "generated"],"catalog_request_kind": ["new_book", "correction"],"catalog_request_status": ["pending", "approved", "rejected", "withdrawn"],"club_role": ["owner", "moderator", "member"],"contributor_role": ["author", "translator", "illustrator", "editor", "narrator"],"cover_source": ["open_library", "google_books", "manual"],"edition_format": ["hardcover", "paperback", "mass_market", "ebook", "audiobook", "other"],"follow_status": ["pending", "accepted"],"news_kind": ["chart", "release", "buzz", "article", "award", "adaptation", "announcement"],"notification_kind": ["author_update", "upcoming_book", "author_release", "release_reminder"],"reading_status": ["want_to_read", "reading", "read", "did_not_finish"],"tag_kind": ["genre", "mood", "trope", "pace", "content_warning"],"user_role": ["member", "librarian", "admin"],"report_reason": ["spam", "harassment", "hate", "sexual", "violence", "self_harm", "other"],"report_target": ["club_post", "review", "profile"]
          }
        }
} as const
