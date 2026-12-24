export type GenRankErrorCode =
  | 'API_KEY_MISSING'
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'UNAVAILABLE'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'WEEK_NOT_MEASURED'
  | 'GONE'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN_REGION'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR';

export interface QuotaInfo {
  rateLimit: number | null;
  rateRemaining: number | null;
  rateReset: number | null;
  quotaLimit: number | null;
  quotaRemaining: number | null;
  quotaMonthLimit: number | null;
  quotaMonthRemaining: number | null;
  stale: string | null;
}

export interface SerializedGenRankError {
  code: GenRankErrorCode;
  status: number;
  message: string;
  retryAfterSeconds?: number;
  retryAt?: string;
  quota?: QuotaInfo;
}
