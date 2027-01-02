"use client";

import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { Activity, AlertTriangle, ArrowUpRight, BookOpenCheck, ChevronRight, CircleHelp, CloudOff, FileText, Gauge, Layers3, LogOut, MessageSquareText, RefreshCw, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { ChatPanel } from "@/components/chat-panel";
import { signOut } from "@/app/dashboard/sign-out";
import { DocumentPanel } from "@/components/document-panel";
import { ApiError, getConfiguredEndpoint, ragApi } from "@/lib/api";
import type { ChatMessage, Citation, WorkspaceDocument } from "@/lib/types";

const demoDocuments: WorkspaceDocument[] = [
  { id: "demo-fastapi", filename: "FastAPI-Production-Guide.pdf", sizeLabel: "2.4 MB", kind: "PDF", chunks: 18, indexedAt: "Today", demo: true },
  { id: "demo-auth", filename: "OAuth-Integration-Notes.pdf", sizeLabel: "1.8 MB", kind: "PDF", chunks: 12, indexedAt: "Yesterday", demo: true },
  { id: "demo-rag", filename: "RAG-Architecture.md", sizeLabel: "34 KB", kind: "MD", chunks: 8, indexedAt: "Yesterday", demo: true },
];

const initialMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: "Hi, I’m DocuMind. Ask a question about your documents to get a grounded answer with source passages.",
  timestamp: "",
};

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getErrorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : "Something went wrong while contacting the API.";
}

function fileSizeLabel(size: number) {
  return size >= 1024 * 1024 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;
}

function parseCitations(sources: string[], scopedDocument?: string): Citation[] {
  return sources.map((source, index) => {
    const match = source.match(/^\[([^\]]+)\]\s*/);
    return {
      label: match?.[1] ?? `Source ${index + 1}`,
      document: match?.[1] ?? scopedDocument,
      excerpt: source.replace(/^\[[^\]]+\]\s*/, "").trim(),
    };
  });
}

function demoAnswer(question: string, scopedDocument?: WorkspaceDocument, topK = 3, threshold = 0.7) {
  const isAuthQuestion = /auth|token|oauth|credential|bearer/i.test(question);
  const document = scopedDocument ?? demoDocuments.find((item) => item.id === (isAuthQuestion ? "demo-auth" : "demo-fastapi")) ?? demoDocuments[0];
  const answer = isAuthQuestion
    ? "The integration guide recommends using OAuth 2.0 bearer tokens for authenticated requests. Keep access tokens outside client-visible code, send them in the Authorization header, and validate their scope before granting access. This is a sample answer in demo mode, not a response from your indexed files."
    : "The guide recommends validating request data at the API boundary, keeping long-running indexing work off the request path where possible, and reporting clear health and readiness states. This is a sample answer in demo mode, not a response from your indexed files.";
  const samplePassages = isAuthQuestion
    ? ["Use an OAuth 2.0 access token as a bearer credential in the Authorization header. Keep tokens out of logs, URLs, and client-side storage.", "Check scopes and expiry on protected operations; a valid session alone does not grant access to every resource."]
    : ["Validate file type, size, and user-controlled fields before passing data into document processing or retrieval.", "Expose a lightweight health endpoint and return actionable errors when the index is not ready or a request is invalid."];
  const confidence = threshold > 0.9 ? "low" : threshold > 0.8 ? "medium" : "high";
  return {
    answer,
    confidence: confidence as ChatMessage["confidence"],
    citations: samplePassages.slice(0, Math.max(1, Math.min(topK, samplePassages.length))).map((excerpt, index) => ({
      label: `${document.filename} · excerpt ${index + 1}`,
      document: document.filename,
      page: isAuthQuestion ? 4 + index : 2 + index,
      similarity: index === 0 ? 0.91 : 0.84,
      excerpt,
    })),
  };
}

export function RagWorkspace({ userEmail }: { userEmail: string }) {
  const { data: health, error: healthError, isLoading: healthLoading, mutate: refreshHealth } = useSWR("backend-health", () => ragApi.health(), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    revalidateOnReconnect: false,
  });
  const { data: remoteDocuments, error: documentsError, mutate: refreshDocuments } = useSWR(
    health ? "backend-documents" : null,
    () => ragApi.listDocuments(),
    { revalidateOnFocus: false, shouldRetryOnError: false, revalidateOnReconnect: false },
  );

  const [forcedDemo, setForcedDemo] = useState(false);
  const [demoFiles, setDemoFiles] = useState(demoDocuments);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"workspace" | "settings">("workspace");
  const [mobilePane, setMobilePane] = useState<"documents" | "chat">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([initialMessage]);
  const [isAsking, setIsAsking] = useState(false);
  const isAskingRef = useRef(false);
  const [uploadState, setUploadState] = useState<{ name: string; progress: number; stage: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);
  const [topK, setTopK] = useState(3);
  const [threshold, setThreshold] = useState(0.7);

  const demoMode = forcedDemo || Boolean(healthError) || Boolean(documentsError);
  const isChecking = healthLoading && !health && !forcedDemo;
  const isWakingUp = healthError instanceof ApiError
    ? healthError.status === 502 || healthError.status === 503 || /timeout|timed out|temporarily unavailable/i.test(healthError.message)
    : healthError instanceof Error && /timeout|timed out|temporarily unavailable/i.test(healthError.message);
  const endpoint = getConfiguredEndpoint();
  const documents = useMemo<WorkspaceDocument[]>(() => {
    if (demoMode) return demoFiles;
    return (remoteDocuments?.indexed_files ?? []).map((filename) => ({
      id: `remote:${filename}`,
      filename,
      sizeLabel: "—",
      kind: filename.split(".").pop()?.toUpperCase() ?? "FILE",
      indexedAt: "Indexed",
    }));
  }, [demoMode, demoFiles, remoteDocuments]);

  const activeDocument = documents.find((document) => document.id === activeDocumentId) ?? null;
  const activeCount = documents.length;

  async function handleAsk(question: string) {
    const trimmed = question.trim();
    if (!trimmed || isAskingRef.current) return;

    isAskingRef.current = true;
    setIsAsking(true);
    const userMessage: ChatMessage = { id: createId(), role: "user", content: trimmed, timestamp: new Date().toISOString() };
    const assistantId = createId();
    const pendingMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "Searching your documents…",
      timestamp: new Date().toISOString(),
      status: "loading",
    };
    setMessages((current) => [...current, userMessage, pendingMessage]);

    const loadingStages = ["Analyzing relevant passages…", "Preparing your answer…"];
    let loadingStageIndex = 0;
    const loadingTimer = window.setInterval(() => {
      const content = loadingStages[loadingStageIndex];
      if (!content) return;
      loadingStageIndex += 1;
      setMessages((current) => current.map((message) =>
        message.id === assistantId && message.status === "loading" ? { ...message, content } : message,
      ));
    }, 1800);

    try {
      let response: { answer: string; citations: Citation[]; confidence?: ChatMessage["confidence"]; status?: ChatMessage["status"] };
      if (demoMode) {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        if (documents.length === 0) {
          response = {
            answer: "There aren’t any documents in this demo library yet. Add a file to try the upload flow, or use Settings to check the configured API connection.",
            citations: [],
            confidence: "low",
          };
        } else {
          const generated = demoAnswer(trimmed, activeDocument ?? undefined, topK, threshold);
          response = { answer: generated.answer, citations: generated.citations, confidence: generated.confidence };
        }
      } else {
        const result = await ragApi.ask({ question: trimmed, source: activeDocument?.filename ?? null });
        if (!result || typeof result.answer !== "string" || !Array.isArray(result.sources) || !result.sources.every((source) => typeof source === "string")) {
          throw new ApiError("The document service returned an invalid response.", 502);
        }
        const answer = result.answer.trim();
        if (!answer) throw new ApiError("The document service returned an empty answer.", 502);
        const citations = parseCitations(result.sources.filter((source) => source.trim().length > 0), activeDocument?.filename);
        const noResult = /^(?:i (?:don't|do not) know(?:\b[^.!?]*)?|i (?:cannot|can't) answer(?:\b[^.!?]*)?)[.!?]*$/i.test(answer);
        response = {
          answer: noResult ? "I couldn't find this information in your indexed documents. Try rephrasing your question or uploading a relevant document." : answer,
          citations,
          confidence: noResult || citations.length === 0 ? "low" : undefined,
          status: noResult ? "no-result" : undefined,
        };
      }
      setMessages((current) => current.map((message) => message.id === assistantId
        ? {
            ...message,
            content: response.answer,
            citations: response.citations,
            confidence: response.confidence,
            status: response.status,
            timestamp: new Date().toISOString(),
          }
        : message,
      ));
    } catch {
      setMessages((current) => current.map((message) => message.id === assistantId
        ? {
            ...message,
            content: "I couldn’t get an answer from the document service. Please try again.",
            timestamp: new Date().toISOString(),
            citations: [],
            confidence: "low",
            status: "error",
            question: trimmed,
          }
        : message,
      ));
    } finally {
      window.clearInterval(loadingTimer);
      isAskingRef.current = false;
      setIsAsking(false);
    }
  }

  async function handleUpload(files: FileList | File[]) {
    const file = Array.from(files)[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("This file exceeds the 10 MB upload limit. Choose a smaller document.");
      return;
    }
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["pdf", "docx", "txt", "md"].includes(extension)) {
      setUploadError("Choose a PDF, DOCX, TXT, or MD document.");
      return;
    }
    if (!demoMode && extension !== "pdf") {
      setUploadError("The connected backend currently accepts PDF files only. DOCX, TXT, and MD are available in demo mode until backend support is added.");
      return;
    }
    setUploadState({ name: file.name, progress: 8, stage: demoMode ? "Preparing demo index…" : "Sending document to the API…" });
    const progressTimer = window.setInterval(() => setUploadState((current) => current ? ({ ...current, progress: Math.min(current.progress + 7, 88), stage: current.progress > 55 ? "Building searchable chunks…" : "Indexing document…" }) : null), 450);

    try {
      if (demoMode) {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
        const item: WorkspaceDocument = {
          id: `demo-upload:${createId()}`, filename: file.name, sizeLabel: fileSizeLabel(file.size),
          kind: extension.toUpperCase(), chunks: Math.max(1, Math.ceil(file.size / 22_000)), indexedAt: "Just now", demo: true,
        };
        setDemoFiles((current) => [item, ...current]);
        setActiveDocumentId(item.id);
        setUploadState({ name: file.name, progress: 100, stage: "Added to the local demo library. No document was sent to a backend." });
        window.setTimeout(() => setUploadState(null), 2200);
        return;
      }
      if (extension !== "pdf") {
        throw new ApiError("The connected backend currently accepts PDF files only. DOCX, TXT, and MD upload requires backend support.", 400);
      }
      const result = await ragApi.upload(file);
      await refreshDocuments({ indexed_files: result.indexed_files }, { revalidate: false });
      setActiveDocumentId(`remote:${result.filename}`);
      setUploadState({ name: file.name, progress: 100, stage: `Indexed ${result.chunks_indexed} chunks successfully.` });
      window.setTimeout(() => setUploadState(null), 2200);
    } catch (error) {
      const message = getErrorMessage(error);
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        setForcedDemo(true);
      }
      setUploadError(message);
      setUploadState(null);
    } finally {
      window.clearInterval(progressTimer);
    }
  }

  function handleDelete(document: WorkspaceDocument) {
    if (!demoMode) return;
    setDemoFiles((current) => current.filter((item) => item.id !== document.id));
    if (activeDocumentId === document.id) setActiveDocumentId(null);
  }

  function handleClearChat() {
    setMessages([{ ...initialMessage, id: createId(), timestamp: new Date().toISOString() }]);
  }

  function handleFeedback(messageId: string, feedback: "up" | "down") {
    setMessages((current) => current.map((message) => message.id === messageId ? { ...message, feedback: message.feedback === feedback ? undefined : feedback } : message));
  }

  async function testConnection() {
    setIsTestingConnection(true);
    setConnectionMessage(null);
    try {
      const result = await ragApi.health();
      setForcedDemo(false);
      setConnectionMessage(`Connected · vector store ${result.vectorstore_ready ? "ready" : "empty"}.`);
      await Promise.all([refreshHealth(), refreshDocuments()]);
    } catch (error) {
      setForcedDemo(true);
      setConnectionMessage(`Connection failed: ${getErrorMessage(error)}. Demo mode remains available.`);
    } finally {
      setIsTestingConnection(false);
    }
  }

  return <div className="app-shell h-dvh overflow-hidden">
    <div className="flex h-full min-h-0">
      <aside className="hidden h-full w-[232px] shrink-0 flex-col border-r border-border bg-card/70 px-4 py-5 lg:flex" aria-label="Main navigation">
        <a href="#top" className="mb-9 flex items-center gap-3 px-2" aria-label="DocuMind home">
          <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><BookOpenCheck className="size-[18px]" aria-hidden="true" /></div>
          <div><span className="block font-heading text-[15px] font-semibold tracking-tight">DocuMind</span><span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">RAG workspace</span></div>
        </a>
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Workspace</p>
        <nav className="mt-2 flex flex-col gap-1">
          <button type="button" onClick={() => { setActiveView("workspace"); setMobilePane("documents"); }} className={`nav-item ${activeView === "workspace" ? "nav-item-active" : ""}`} aria-current={activeView === "workspace" ? "page" : undefined}><Layers3 className="size-4" />Documents <Badge variant="secondary" className="ml-auto h-5 rounded-md px-1.5 font-mono text-[10px]">{activeCount}</Badge></button>
          <button type="button" onClick={() => { setActiveView("workspace"); setMobilePane("chat"); }} className="nav-item"><MessageSquareText className="size-4" />Ask questions</button>
        </nav>
        <p className="mt-8 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Manage</p>
        <nav className="mt-2 flex flex-col gap-1">
          <button type="button" onClick={() => setActiveView("settings")} className={`nav-item ${activeView === "settings" ? "nav-item-active" : ""}`} aria-current={activeView === "settings" ? "page" : undefined}><Settings2 className="size-4" />Settings</button>
        </nav>
        <div className="mt-auto rounded-xl border border-border bg-background/75 p-3.5">
          <div className="mb-2 flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /><span className="text-xs font-semibold">Use with care</span></div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">Don’t upload confidential or personal documents to this demo.</p>
          <button type="button" onClick={() => setConnectionOpen(true)} className="mt-3 flex items-center gap-1 text-xs font-medium text-primary hover:underline">API connection <ArrowUpRight className="size-3" /></button>
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-border px-2 pt-4">
          <div className="grid size-8 place-items-center rounded-full bg-secondary font-heading text-xs font-semibold text-foreground">{userEmail.slice(0, 2).toUpperCase()}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium" title={userEmail}>{userEmail}</p><p className="text-[10px] text-muted-foreground">Signed in</p></div>
          <CircleHelp className="size-4 text-muted-foreground" aria-hidden="true" />
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header id="top" className="sticky top-0 z-20 flex h-[68px] shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground lg:hidden"><BookOpenCheck className="size-4" /></div>
            <div className="min-w-0"><div className="flex items-center gap-2"><h1 className="truncate font-heading text-sm font-semibold tracking-tight sm:text-base">{activeView === "settings" ? "Workspace settings" : "Document workspace"}</h1><ChevronRight className="hidden size-3.5 text-muted-foreground sm:block" aria-hidden="true" /><span className="hidden text-xs text-muted-foreground sm:block">{activeView === "settings" ? "API & retrieval" : "Library / Q&A"}</span></div></div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 sm:flex"><span className={`size-1.5 rounded-full ${isChecking ? "animate-pulse bg-muted-foreground" : demoMode ? "bg-destructive" : "bg-primary"}`} aria-hidden="true" /><span className="text-xs text-muted-foreground">{isChecking ? "Checking API" : demoMode ? "Demo mode" : "API connected"}</span></div>
            <Button variant="outline" size="sm" onClick={() => setConnectionOpen(true)} className="h-8 gap-1.5"><Activity data-icon="inline-start" /> <span className="hidden sm:inline">Connection</span></Button>
            <form action={signOut}><button type="submit" className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-2 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Sign out" title="Sign out"><LogOut className="size-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Sign out</span></button></form>
            <Button variant="ghost" size="icon" className="size-8 lg:hidden" onClick={() => { if (activeView === "settings") { setActiveView("workspace"); setMobilePane("chat"); } else { setActiveView("settings"); } }} aria-label={activeView === "settings" ? "Back to workspace" : "Open settings"}>{activeView === "settings" ? <ChevronRight className="size-4 rotate-180" /> : <Settings2 className="size-4" />}</Button>
          </div>
        </header>

        <main className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col overflow-hidden px-3 py-2 sm:px-5 sm:py-3 lg:px-7">
          {activeView === "settings" ? <div className="mx-auto w-full max-w-4xl space-y-6">
            <div className="mb-6"><p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary"><Settings2 className="size-3.5" />Configuration</p><h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Settings & connection</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Inspect the API connection and adjust demo retrieval preferences. Backend-controlled values are read-only here.</p></div>
            <section className="settings-card">
              <div className="flex items-start justify-between gap-4"><div className="flex gap-3"><div className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"><Activity className="size-5" /></div><div><h3 className="font-heading text-base font-semibold">API connection</h3><p className="mt-1 text-sm text-muted-foreground">FastAPI endpoints for health, documents, upload, and Q&A.</p></div></div><Badge variant={demoMode ? "outline" : "secondary"} className="rounded-full">{isChecking ? "Checking" : demoMode ? "Demo fallback" : "Connected"}</Badge></div>
              <div className="mt-5 rounded-lg border border-border bg-background px-4 py-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Configured API base URL</p><code className="break-all font-mono text-xs text-foreground">{endpoint}</code></div>
              {healthError && <Alert className="mt-4"><CloudOff /><AlertTitle>{isWakingUp ? "Hugging Face Space may be waking up" : "Backend unavailable"}</AlertTitle><AlertDescription>{isWakingUp ? "The Space may be starting from an idle state. Retry the connection in a moment; the local demo remains available meanwhile." : "The interface switched to demo mode so you can explore without a live API. Demo uploads and answers remain in this browser session."}</AlertDescription></Alert>}
              {connectionMessage && <p role="status" className={`mt-3 text-sm leading-relaxed ${connectionMessage.startsWith("Connected") ? "text-primary" : "text-destructive"}`}>{connectionMessage}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-3"><Button onClick={() => void testConnection()} disabled={isTestingConnection}><RefreshCw data-icon="inline-start" className={isTestingConnection ? "animate-spin" : ""} />{isTestingConnection ? "Testing…" : "Test connection"}</Button><span className="text-xs text-muted-foreground">GET /health · GET /documents</span></div>
            </section>
            <section className="settings-card">
              <div className="mb-5 flex items-start gap-3"><div className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"><Gauge className="size-5" /></div><div><h3 className="font-heading text-base font-semibold">Retrieval preferences</h3><p className="mt-1 text-sm text-muted-foreground">Tune the sample search behavior for this demo.</p></div></div>
              <div className="grid gap-8 sm:grid-cols-2">
                <div><div className="mb-3 flex items-center justify-between"><Label htmlFor="top-k">Top-K passages</Label><span className="font-mono text-xs text-muted-foreground">{topK}</span></div><Slider id="top-k" min={1} max={8} step={1} value={[topK]} onValueChange={(values) => setTopK(typeof values === "number" ? values : Number(values[0] ?? 3))} disabled={!demoMode} aria-label="Top-K passages" /><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{demoMode ? "Used by the sample answer generator." : "The connected API uses its server-side RETRIEVAL_K setting."}</p></div>
                <div><div className="mb-3 flex items-center justify-between"><Label htmlFor="threshold">Similarity threshold</Label><span className="font-mono text-xs text-muted-foreground">{threshold.toFixed(2)}</span></div><Slider id="threshold" min={0.5} max={0.95} step={0.05} value={[threshold]} onValueChange={(values) => setThreshold(typeof values === "number" ? values : Number(values[0] ?? 0.7))} disabled={!demoMode} aria-label="Similarity threshold" /><p className="mt-2 text-xs leading-relaxed text-muted-foreground">The connected API does not currently return similarity scores or accept a threshold.</p></div>
              </div>
              <Separator className="my-6" />
              <div className="grid gap-4 sm:grid-cols-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Chunk size</p><p className="mt-1 font-mono text-sm">500 characters</p></div><div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Overlap</p><p className="mt-1 font-mono text-sm">50 characters</p></div><div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Max PDF size</p><p className="mt-1 font-mono text-sm">10 MB</p></div></div>
              <p className="mt-4 rounded-lg bg-secondary/70 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">Retrieval sliders are disabled while connected because the current API reads these values from server configuration and does not expose them as request parameters.</p>
            </section>
            <section className="settings-card">
              <div className="flex items-start gap-3"><div className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"><ShieldCheck className="size-5" /></div><div><h3 className="font-heading text-base font-semibold">Privacy & limits</h3><ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed text-muted-foreground"><li>Uploaded files are sent to the configured API only when the backend is connected.</li><li>The connected API indexes PDF files; additional file types are available in demo mode only.</li><li>Indexed document deletion is not exposed by the current API.</li><li>Do not upload confidential or sensitive documents to this demo service.</li></ul></div></div>
            </section>
          </div> : <>
            <section className="mb-1 flex shrink-0 flex-col justify-between gap-1 sm:mb-2 sm:flex-row sm:items-center max-[680px]:hidden">
              <div><p className="mb-0.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary"><Sparkles className="size-3" />Ask your documents</p><h2 className="font-serif text-xl font-semibold tracking-tight text-balance sm:text-2xl">Knowledge, in context.</h2><p className="hidden max-w-xl text-xs leading-relaxed text-muted-foreground sm:block">Search technical documents and inspect the passages behind every answer.</p></div>
              <div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"><FileText className="size-3.5 text-primary" /><span className="font-mono">{activeCount}</span><span className="text-muted-foreground">indexed</span></div><div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"><MessageSquareText className="size-3.5 text-primary" /><span className="font-mono">{messages.filter((message) => message.role === "user").length}</span><span className="text-muted-foreground">questions</span></div></div>
            </section>

            {demoMode && !isChecking && <Alert className="mb-2 border-primary/20 bg-accent/45 text-foreground">
              <AlertTriangle className="text-primary" /><AlertTitle className="text-sm">{isWakingUp ? "Hugging Face Space may be waking up" : "Demo mode · API not connected"}</AlertTitle><AlertDescription className="flex flex-col gap-2 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between">{isWakingUp ? "The Space may need a moment to start. Sample interactions remain available while you retry." : "Sample documents and answers are clearly labeled and do not use the RAG backend."}<Button variant="link" size="sm" className="h-auto justify-start p-0 text-xs" onClick={() => setConnectionOpen(true)}>Check connection <ArrowUpRight data-icon="inline-end" /></Button></AlertDescription>
            </Alert>}
            {isChecking && <div role="status" className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground"><RefreshCw className="size-3.5 animate-spin" />Checking the configured backend…</div>}

            <div className="mb-1 flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 lg:hidden" role="tablist" aria-label="Workspace panels">
              <button type="button" role="tab" id="documents-tab" aria-controls="documents-tab-panel" aria-selected={mobilePane === "documents"} onClick={() => setMobilePane("documents")} className={`flex min-h-9 flex-1 items-center justify-center gap-2 rounded-md text-xs font-medium ${mobilePane === "documents" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}><FileText className="size-3.5" />Documents <span className="font-mono">{activeCount}</span></button>
              <button type="button" role="tab" id="chat-tab" aria-controls="chat-tab-panel" aria-selected={mobilePane === "chat"} onClick={() => setMobilePane("chat")} className={`flex min-h-9 flex-1 items-center justify-center gap-2 rounded-md text-xs font-medium ${mobilePane === "chat" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}><MessageSquareText className="size-3.5" />Ask questions</button>
            </div>
            <div className="grid min-h-0 min-w-0 flex-1 grid-rows-1 gap-3 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.6fr)] xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.8fr)] 2xl:gap-4">
              <div id="documents-tab-panel" role="tabpanel" aria-labelledby="documents-tab" className={`${mobilePane === "documents" ? "block" : "hidden"} min-h-0 min-w-0 w-full lg:block`}><DocumentPanel documents={documents} activeDocumentId={activeDocumentId} demoMode={demoMode} loading={isChecking} uploadState={uploadState} uploadError={uploadError} onSelect={setActiveDocumentId} onUpload={(files) => void handleUpload(files)} onDelete={handleDelete} onOpenSettings={() => setActiveView("settings")} /></div>
              <div id="chat-tab-panel" role="tabpanel" aria-labelledby="chat-tab" className={`${mobilePane === "chat" ? "block" : "hidden"} min-h-0 min-w-0 w-full lg:block`}><ChatPanel messages={messages} documents={documents} activeDocumentId={activeDocumentId} busy={isAsking} demoMode={demoMode} onAsk={(question) => void handleAsk(question)} onClear={handleClearChat} onFeedback={handleFeedback} /></div>
            </div>
          </>}
        </main>
        <footer className="hidden shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 text-[10px] text-muted-foreground sm:flex sm:px-7 lg:px-9"><span>DocuMind · Retrieval-assisted document Q&amp;A</span><span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-primary" />{demoMode ? "Sample data · not connected to your files" : "API-connected · verify answers against source text"}</span></footer>
      </div>
    </div>

    <Dialog open={connectionOpen} onOpenChange={setConnectionOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>API connection status</DialogTitle><DialogDescription>Check the backend URL and test the health endpoint. In demo mode, sample interactions run locally without sending documents.</DialogDescription></DialogHeader>
        <div className="rounded-lg border border-border bg-background p-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Configured base URL</p><code className="break-all font-mono text-xs">{endpoint}</code></div>
        <div className="flex items-center gap-2 rounded-lg bg-secondary/70 px-3 py-2.5 text-xs"><span className={`size-2 rounded-full ${demoMode ? "bg-destructive" : "bg-primary"}`} /><span className="font-medium">{isChecking ? "Checking…" : demoMode ? "Demo fallback active" : "Backend connected"}</span><span className="ml-auto text-muted-foreground">{health?.vectorstore_ready ? "Index ready" : health ? "Index empty" : ""}</span></div>
        {connectionMessage && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{connectionMessage}</p>}
        <DialogFooter><Button variant="outline" onClick={() => setConnectionOpen(false)}>Close</Button><Button onClick={() => void testConnection()} disabled={isTestingConnection}><RefreshCw data-icon="inline-start" className={isTestingConnection ? "animate-spin" : ""} />{isTestingConnection ? "Testing…" : "Test connection"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
