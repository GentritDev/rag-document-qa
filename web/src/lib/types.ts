export type WorkspaceDocument = {
  id: string;
  filename: string;
  sizeLabel: string;
  kind: string;
  chunks?: number;
  indexedAt: string;
  demo?: boolean;
};

export type Citation = {
  label: string;
  excerpt: string;
  document?: string;
  page?: number;
  similarity?: number;
};

export type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
  citations?: Citation[];
  confidence?: "high" | "medium" | "low";
  status?: "loading" | "no-result" | "error";
  question?: string;
  feedback?: "up" | "down";
};
