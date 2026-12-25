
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
      referencedRelation: "works"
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
                },"authors": {
                  Row: {
                    "bio": string | null,"birth_date": string | null,"catalogue_checked_at": string | null,"created_at": string,"death_date": string | null,"followers_count": number,"id": string,"name": string,"open_library_id": string | null,"photo_credit": string | null,"photo_credit_url": string | null,"photo_url": string | null,"releases_checked_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"birth_date"?: string | null,"catalogue_checked_at"?: string | null,"created_at"?: string,"death_date"?: string | null,"followers_count"?: number,"id"?: string,"name": string,"open_library_id"?: string | null,"photo_credit"?: string | null,"photo_credit_url"?: string | null,"photo_url"?: string | null,"releases_checked_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "bio"?: string | null,"birth_date"?: string | null,"catalogue_checked_at"?: string | null,"created_at"?: string,"death_date"?: string | null,"followers_count"?: number,"id"?: string,"name"?: string,"open_library_id"?: string | null,"photo_credit"?: string | null,"photo_credit_url"?: string | null,"photo_url"?: string | null,"releases_checked_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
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
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"news_items": {
                  Row: {
                    "author_id": string | null,"author_name": string | null,"cover_url": string | null,"data": Json,"expires_at": string | null,"happens_at": string | null,"headline": string,"id": string,"key": string,"kind": Database["public"]["Enums"]["news_kind"],"label": string | null,"published_at": string,"source": string | null,"title": string | null,"url": string | null,"weight": number,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_name"?: string | null,"cover_url"?: string | null,"data"?: Json,"expires_at"?: string | null,"happens_at"?: string | null,"headline": string,"id"?: string,"key": string,"kind": Database["public"]["Enums"]["news_kind"],"label"?: string | null,"published_at"?: string,"source"?: string | null,"title"?: string | null,"url"?: string | null,"weight"?: number,"work_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"author_name"?: string | null,"cover_url"?: string | null,"data"?: Json,"expires_at"?: string | null,"happens_at"?: string | null,"headline"?: string,"id"?: string,"key"?: string,"kind"?: Database["public"]["Enums"]["news_kind"],"label"?: string | null,"published_at"?: string,"source"?: string | null,"title"?: string | null,"url"?: string | null,"weight"?: number,"work_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_items_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "authors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_items_work_id_fkey"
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
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"search_misses": {
                  Row: {
                    "dismissed_at": string | null,"first_at": string,"id": number,"last_at": string,"notified_at": string | null,"query": string,"times": number,"user_id": string,"work_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "dismissed_at"?: string | null,"first_at"?: string,"id"?: never,"last_at"?: string,"notified_at"?: string | null,"query": string,"times"?: number,"user_id": string,"work_id"?: string | null
                  }
                  Update: {
                    "dismissed_at"?: string | null,"first_at"?: string,"id"?: never,"last_at"?: string,"notified_at"?: string | null,"query"?: string,"times"?: number,"user_id"?: string,"work_id"?: string | null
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
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"tip_answers": {
                  Row: {
                    "created_at": string,"description_hash": string,"guesses": Json
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description_hash": string,"guesses": Json
                  }
                  Update: {
                    "created_at"?: string,"description_hash"?: string,"guesses"?: Json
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
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"email_preferences": {
                  Row: {
                    "monthly_picks": boolean,"monthly_picks_issue": string | null,"unsubscribe_token": string,"updated_at": string,"user_id": string,"welcomed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "monthly_picks"?: boolean,"monthly_picks_issue"?: string | null,"unsubscribe_token"?: string,"updated_at"?: string,"user_id": string,"welcomed_at"?: string | null
                  }
                  Update: {
                    "monthly_picks"?: boolean,"monthly_picks_issue"?: string | null,"unsubscribe_token"?: string,"updated_at"?: string,"user_id"?: string,"welcomed_at"?: string | null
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
      referencedRelation: "works"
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
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"works": {
                  Row: {
                    "avg_rating": number,"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn": string | null,"cover_checked_at": string | null,"cover_color": string | null,"cover_source": Database["public"]['Enums']["cover_source"] | null,"cover_url": string | null,"created_at": string,"description": string | null,"embedding": string | null,"first_published_year": number | null,"id": string,"moods_checked_at": string | null,"open_library_id": string | null,"original_language": string | null,"ratings_count": number,"reviews_count": number,"search": unknown,"shelved_count": number,"subtitle": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_rating"?: number,"backdrop_style"?: Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn"?: string | null,"cover_checked_at"?: string | null,"cover_color"?: string | null,"cover_source"?: Database["public"]['Enums']["cover_source"] | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"embedding"?: string | null,"first_published_year"?: number | null,"id"?: string,"moods_checked_at"?: string | null,"open_library_id"?: string | null,"original_language"?: string | null,"ratings_count"?: number,"reviews_count"?: number,"search"?: never,"shelved_count"?: number,"subtitle"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "avg_rating"?: number,"backdrop_style"?: Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn"?: string | null,"cover_checked_at"?: string | null,"cover_color"?: string | null,"cover_source"?: Database["public"]['Enums']["cover_source"] | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"embedding"?: string | null,"first_published_year"?: number | null,"id"?: string,"moods_checked_at"?: string | null,"open_library_id"?: string | null,"original_language"?: string | null,"ratings_count"?: number,"reviews_count"?: number,"search"?: never,"shelved_count"?: number,"subtitle"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
"author_news":
{ Args: { "max_results"?: number,"target": string }; Returns: {
              "author_id": string | null,"author_name": string | null,"book_id": string | null,"cover_color": string | null,"cover_url": string | null,"for_you": boolean,"happens_at": string | null,"headline": string,"id": string,"kind": Database["public"]["Enums"]["news_kind"],"label": string | null,"published_at": string,"shelf_status": Database["public"]["Enums"]["reading_status"] | null,"source": string | null,"title": string | null,"url": string | null,"work_id": string | null
            }[]
                           },
            "arrange_shelf":
{ Args: { "p_status": Database["public"]['Enums']["reading_status"],"p_work_ids": (string)[] }; Returns: undefined
                           },
"authors_to_refresh":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string,"name": string,"open_library_id": string | null,"photo_url": string | null,"readers": number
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
"log_search_miss":
{ Args: { "q": string }; Returns: undefined
                           },
"featured_pool":
{ Args: { "max_results"?: number }; Returns: {
              "work_id": string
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
{ Args: { "book_status"?: Database["public"]["Enums"]["reading_status"] }; Returns: boolean
                           },
"import_reading_history":
{ Args: { "p_items": Json }; Returns: {
              "outcome": string,"work_id": string
            }[]
                           },
"club_invite_preview":
{ Args: { "p_token": string }; Returns: {
              "cover_color": string,"description": string,"id": string,"is_member": boolean,"is_private": boolean,"member_count": number,"name": string,"slug": string
            }[]
                           },
"club_invite_token":
{ Args: { "p_club_id": string,"p_reset"?: boolean }; Returns: string
                           },
"join_club_with_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"is_club_admin":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"is_club_member":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"is_importing":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_librarian":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"min_crowd":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"merge_authors":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"merge_works":
{ Args: { "p_dupe": string,"p_keep": string }; Returns: undefined
                           },
"monthly_picks":
{ Args: { "max_results"?: number,"target": string }; Returns: {
              "context": string | null,"reason": string,"work_id": string
            }[]
                           },
"monthly_picks_recipients":
{ Args: { "issue": string,"max_results"?: number }; Returns: {
              "display_name": string | null,"email": string,"unsubscribe_token": string,"user_id": string,"username": string
            }[]
                           },
"next_read":
{ Args: Record<PropertyKey, never>; Returns: {
              "context": string,"reason": string,"work_id": string
            }[]
                           },
"news_feed":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string | null,"author_name": string | null,"book_id": string | null,"cover_color": string | null,"cover_url": string | null,"for_you": boolean,"happens_at": string | null,"headline": string,"id": string,"kind": Database["public"]["Enums"]["news_kind"],"label": string | null,"published_at": string,"shelf_status": Database["public"]["Enums"]["reading_status"] | null,"source": string | null,"title": string | null,"url": string | null,"work_id": string | null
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
"reader_page":
{ Args: { "p_work_id": string }; Returns: number
                           },
"unsubscribe_monthly_picks":
{ Args: { "token": string }; Returns: boolean
                           },
"watched_authors":
{ Args: { "max_results"?: number }; Returns: {
              "author_id": string,"name": string,"open_library_id": string | null,"readers": number
            }[]
                           },
"search_authors":
{ Args: { "max_results"?: number,"q": string }; Returns: {
              "birth_date": string,"death_date": string,"id": string,"name": string,"works": number
            }[]
                           },
"search_catalog":
{ Args: { "max_results"?: number,"q"?: string,"tag_slugs"?: (string)[] }; Returns: {
              "avg_rating": number,
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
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
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "works"
        isOneToOne: false
        isSetofReturn: true
      } },
"similar_works":
{ Args: { "max_results"?: number,"p_work_id": string }; Returns: {
              "avg_rating": number,
"backdrop_style": Database["public"]['Enums']["backdrop_style"] | null,"bookshop_isbn": string | null,
"cover_color": string | null,
"cover_source": Database["public"]['Enums']["cover_source"] | null,
"cover_url": string | null,
"created_at": string,
"description": string | null,
"embedding": string | null,
"first_published_year": number | null,
"id": string,
"open_library_id": string | null,
"original_language": string | null,
"ratings_count": number,
"reviews_count": number,
"search": unknown,
"shelved_count": number,
"subtitle": string | null,
"title": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "works"
        isOneToOne: false
        isSetofReturn: true
      } },
"tag_drawer_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "kind": Database["public"]['Enums']["tag_kind"],"name": string,"slug": string,"works": number
            }[]
                           },
"work_rating_distribution":
{ Args: { "p_work_id": string }; Returns: {
              "ratings": number,"stars": number
            }[]
                           }
          }
          Enums: {
            "activity_verb": "shelved"|"started"|"finished"|"dnf"|"rated"|"reviewed"|"followed","backdrop_style": "cover"|"motif"|"setting"|"generated","club_role": "owner"|"moderator"|"member","contributor_role": "author"|"translator"|"illustrator"|"editor"|"narrator","cover_source": "open_library"|"google_books"|"manual","edition_format": "hardcover"|"paperback"|"mass_market"|"ebook"|"audiobook"|"other","follow_status": "pending"|"accepted","news_kind": "chart"|"release"|"buzz"|"article"|"award"|"adaptation","reading_status": "want_to_read"|"reading"|"read"|"did_not_finish","tag_kind": "genre"|"mood"|"trope"|"pace"|"content_warning","user_role": "member"|"librarian"|"admin"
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
            "activity_verb": ["shelved", "started", "finished", "dnf", "rated", "reviewed", "followed"],"backdrop_style": ["cover", "motif", "setting", "generated"],"club_role": ["owner", "moderator", "member"],"contributor_role": ["author", "translator", "illustrator", "editor", "narrator"],"cover_source": ["open_library", "google_books", "manual"],"edition_format": ["hardcover", "paperback", "mass_market", "ebook", "audiobook", "other"],"follow_status": ["pending", "accepted"],"news_kind": ["chart", "release", "buzz", "article", "award", "adaptation"],"reading_status": ["want_to_read", "reading", "read", "did_not_finish"],"tag_kind": ["genre", "mood", "trope", "pace", "content_warning"],"user_role": ["member", "librarian", "admin"]
          }
        }
} as const
