export type ApiHealth = {
  status: string;
  vectorstore_ready: boolean;
};

export type ApiDocumentList = {
  indexed_files: string[];
};

export type ApiUploadResponse = {
  filename: string;
  chunks_indexed: number;
  indexed_files: string[];
  message: string;
};

export type ApiAskRequest = {
  question: string;
  source?: string | null;
};

export type ApiAskResponse = {
  answer: string;
  sources: string[];
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`/api/backend/${path}`, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    throw new ApiError(message);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail ?? payload?.error ?? `Request failed (${response.status})`;
    throw new ApiError(typeof detail === "string" ? detail : "The API request failed.", response.status);
  }

  return payload as T;
}

export const ragApi = {
  health: () => request<ApiHealth>("health"),
  listDocuments: () => request<ApiDocumentList>("documents"),
  upload: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<ApiUploadResponse>("upload", { method: "POST", body });
  },
  ask: (payload: ApiAskRequest) =>
    request<ApiAskResponse>("ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};

export function getConfiguredEndpoint() {
  return process.env.NEXT_PUBLIC_API_BASE_URL || "https://genti123-rag-document-qa.hf.space";
}
