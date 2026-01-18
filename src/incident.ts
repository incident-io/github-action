export interface CreateAlertRequest {
  title: string;
  alert_source_id: string;
  status: "firing" | "resolved";
  description?: string;
  severity?: string;
  deduplication_key: string;
  metadata?: Record<string, unknown>;
  source?: string;
  source_url?: string;
}

/**
 * Note: The alert events API returns a receipt acknowledging the event,
 * not the full alert details. The alert is processed asynchronously.
 */
export interface CreateAlertResponse {
  deduplication_key: string;
  message: string;
  status: string;
}

export interface IncidentApiError {
  type: string;
  status: number;
  errors?: Array<{
    field?: string;
    message: string;
    code?: string;
  }>;
  message?: string;
}

export interface IncidentClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  retryConfig?: RetryConfig;
}

export interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}
