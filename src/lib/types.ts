export interface Tab {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  isLoading: boolean;
  isActive: boolean;
  history: string[];
  historyIndex: number;
}

export interface SessionData {
  url: string;
  domain: string;
  cookies: string[];
  timestamp: string;
  headers: Record<string, string>;
  userAgent: string;
}

export interface DevLog {
  type: "log" | "error" | "warn" | "info";
  message: string;
  timestamp: string;
}

export interface NetworkRequest {
  id: string;
  url: string;
  method: string;
  status?: number;
  type: string;
  startTime: number;
  endTime?: number;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
}
