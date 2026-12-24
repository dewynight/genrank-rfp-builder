/**
 * Response types for the GenRank.com API v2 (https://www.genrank.com/api/v2/docs.md).
 * Only the fields this app reads are declared; everything is optional where the API
 * allows null.
 */

export type Language = 'ko' | 'en' | 'ja';

export interface GenRankMeta {
  api_version: string;
  language: Language;
  scope: string;
  region_id: string | null;
  methodology_version: string | null;
  week_start: string | null;
  measured_at: string | null;
  generated_at: string;
}

export interface CategoryRef {
  key: string;
  name_ko: string | null;
  name_en: string;
  name_ja: string | null;
  level: number;
  geo_mode: 'city' | 'metro' | 'country' | null;
}

export interface Leader {
  id: string;
  slug: string;
  name: string;
  score: number;
}

export interface Category extends CategoryRef {
  parent_key?: string | null;
  questions?: number;
  regional_questions?: number;
  brands?: number;
  leaders?: Leader[];
}

export interface CategoriesResponse {
  meta: GenRankMeta;
  total: number;
  categories: Category[];
}

export interface RankingRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface CategoryRankingsResponse {
  meta: GenRankMeta;
  category: CategoryRef;
  week_start: string;
  previous_week: string;
  methodology_version: string;
  total: number;
  offset: number;
  rankings: RankingRow[];
}

export interface Run {
  id: string;
  week_start: string;
  scope: 'national' | 'regional';
  language: Language | null;
  trigger_type: string;
  status: 'running' | 'completed' | 'failed';
  questions_total: number;
  questions_completed: number;
  started_at: string;
  completed_at: string | null;
}

export interface RunsResponse {
  meta: GenRankMeta;
  runs: Run[];
}

export interface CategoryQuestion {
  id: string;
  slug: string;
  text: string;
  status: 'active' | 'retired';
  first_measured_week?: string | null;
  weeks_measured?: number | null;
}

export interface CategoryQuestionsResponse {
  meta: GenRankMeta;
  category: CategoryRef;
  total: number;
  questions: CategoryQuestion[];
}

export interface EntitySiteLink {
  domain: string;
  rank: number;
}

export interface EntitySite {
  host: string;
  cited_answers: number | null;
  reading: {
    read_at: string;
    status: number;
    https: boolean;
    robots: 'found' | 'none' | 'unreadable';
    crawlers: Record<string, 'open' | 'closed' | 'partial'> | null;
    sitemap: boolean | null;
    llms_txt: boolean | null;
  } | null;
  links: {
    release: string;
    domain: string;
    linking_domains: number;
    rank: { harmonic: number; pagerank: number; of: number };
    top: EntitySiteLink[];
    cited: { count: number; top: { domain: string; answers: number }[] } | null;
  } | null;
  cited_pages: {
    week: string;
    pages: number;
    marked: number;
    list: { url: string; answers: number; links: number; marked: boolean }[];
  } | null;
}

export interface EntityCore {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string | null;
  aliases: string[];
  website: string | null;
  region_id: string | null;
  parent_entity_id: string | null;
  categories: CategoryRef[];
  score_summary: {
    inclusion_rate_4w: number;
    trials_4w: number;
    mentions_4w: number;
    questions: number;
  };
  site: EntitySite | null;
}

export interface EntityOverviewCategory extends CategoryRef {
  rank: number;
  total: number;
  score: number;
  mentions_4w: number;
  questions: number;
}

export interface EntityOverviewQuestion {
  slug: string;
  text: string;
  status: 'active' | 'retired';
  from_week: string | null;
  to_week: string | null;
  inclusion_rate_4w: number;
  mean_rank: number;
  models: {
    model_id: string;
    trials: number;
    mentions: number;
    mean_rank: number;
    cited: number | null;
  }[];
}

export interface EntityOverviewResponse {
  meta: GenRankMeta;
  entity: EntityCore;
  categories: EntityOverviewCategory[];
  questions: EntityOverviewQuestion[];
  co_mentions: {
    id: string;
    slug: string;
    name: string;
    answers: number;
    questions: number;
    surfaces: number;
  }[];
  sources: {
    domain: string;
    type: string;
    answers: number;
    questions: number;
    surfaces: number;
  }[];
  regions: {
    region_id: string;
    region_slug: string;
    category_key: string;
    question_id: string;
    rank: number;
    score: number;
    week_start: string;
  }[];
  trend: {
    category: CategoryRef;
    points: {
      week_start: string;
      methodology_version: string;
      rank: number;
      total: number;
    }[];
  }[];
  runs: Run[];
  partial: string[];
}
