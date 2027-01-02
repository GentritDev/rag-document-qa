"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUpRight, Bot, Check, Copy, FileText, LoaderCircle, MessageSquareText, RotateCcw, Send, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Marker, MarkerContent } from "@/components/ui/marker";
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";
import type { ChatMessage, WorkspaceDocument } from "@/lib/types";

type ChatPanelProps = {
  messages: ChatMessage[];
  documents: WorkspaceDocument[];
  activeDocumentId: string | null;
  busy: boolean;
  demoMode: boolean;
  onAsk: (question: string) => void;
  onClear: () => void;
  onFeedback: (messageId: string, feedback: "up" | "down") => void;
};

const suggestions = [
  "Summarize the key setup steps",
  "What are the main requirements?",
  "Find the authentication guidance",
];

function timeLabel(timestamp: string) {
  if (!timestamp) return "Just now";
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

export function ChatPanel({ messages, documents, activeDocumentId, busy, demoMode, onAsk, onClear, onFeedback }: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [copiedMessage, setCopiedMessage] = useState<string | null>(null);
  const activeDocument = documents.find((document) => document.id === activeDocumentId);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;
    setDraft("");
    onAsk(question);
  }

  function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function copyAnswer(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedMessage(message.id);
      window.setTimeout(() => setCopiedMessage(null), 1600);
    } catch {
      setCopiedMessage(null);
    }
  }

  return (
    <section id="chat" aria-labelledby="chat-heading" className="panel-card flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><MessageSquareText className="size-4" aria-hidden="true" /></div>
          <div className="min-w-0">
            <h2 id="chat-heading" className="font-heading text-base font-semibold tracking-tight">Document chat</h2>
            <p className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground"><span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />{activeDocument ? `Searching ${activeDocument.filename}` : "Searching all documents"}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear} disabled={busy} className="shrink-0 text-muted-foreground" aria-label="Clear conversation"><RotateCcw data-icon="inline-start" /> Clear</Button>
      </header>

      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/75 bg-background/50 px-4 py-1.5 text-[11px] sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground"><span className="grid size-5 shrink-0 place-items-center rounded bg-secondary text-primary"><FileText className="size-3" /></span><span className="truncate">{activeDocument?.filename ?? `${documents.length} documents in scope`}</span></div>
        <Badge variant="outline" className="shrink-0 rounded-full border-border font-mono text-[9px]">{demoMode ? "DEMO" : "API"}</Badge>
      </div>

      <MessageScrollerProvider autoScroll>
        <MessageScroller className="min-h-0 flex-1 overflow-hidden">
          <MessageScrollerViewport className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth">
            <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-3 px-4 py-4 sm:px-6 sm:py-5" aria-live="polite" aria-relevant="additions text">
              {messages.map((message) => (
                <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
                  <Message align={message.role === "user" ? "end" : "start"} className="animate-in fade-in slide-in-from-bottom-1 duration-200">
                    <MessageAvatar className={`size-8 self-start rounded-lg ${message.role === "assistant" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`} aria-hidden="true">
                      {message.role === "assistant" ? <Bot /> : <span className="text-[11px] font-semibold">G</span>}
                    </MessageAvatar>
                    <MessageContent className={`gap-1.5 ${message.role === "user" ? "items-end" : "items-start"}`} role={message.status === "loading" ? "status" : message.status === "error" ? "alert" : undefined} aria-live={message.status === "loading" || message.status === "error" ? "polite" : undefined}>
                      <MessageHeader className="gap-1.5 px-0 text-[11px]">
                        <span className="font-medium text-foreground">{message.role === "assistant" ? "DocuMind" : "You"}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={message.timestamp || undefined}>{timeLabel(message.timestamp)}</time>
                      </MessageHeader>
                      <Bubble align={message.role === "user" ? "end" : "start"} variant={message.role === "user" ? "default" : message.status === "loading" ? "muted" : "outline"} className={`max-w-full ${message.status === "error" ? "border-destructive/30 text-destructive" : ""}`}>
                        <BubbleContent className={`whitespace-pre-wrap break-words px-3 py-2.5 text-[13px] leading-relaxed ${message.status === "loading" ? "flex items-center gap-2" : ""}`}>
                          {message.status === "loading" && <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" aria-hidden="true" />}
                          {message.content}
                        </BubbleContent>
                      </Bubble>
                      {message.status === "no-result" && <Badge variant="secondary" className="rounded-full">No matching information found</Badge>}
                      {message.role === "assistant" && message.confidence === "low" && message.status !== "error" && message.status !== "no-result" && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Badge variant="outline" className="rounded-full border-destructive/25 text-destructive">Low confidence</Badge><span>Verify this response against the source text.</span></div>}
                      {message.role === "assistant" && message.citations && message.citations.length > 0 && <section className="w-full space-y-2 pt-1" aria-label="Retrieved passages">
                        <Marker variant="separator" className="gap-3">
                          <MarkerContent className="text-[11px] font-semibold uppercase tracking-[0.12em]">Retrieved passages</MarkerContent>
                          <span className="shrink-0 font-mono text-[10px]">{message.citations.length} source{message.citations.length === 1 ? "" : "s"}</span>
                        </Marker>
                        {message.citations.map((citation, index) => <details key={`${citation.label}-${index}`} className="group rounded-lg border border-border/80 bg-card">
                          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs hover:bg-secondary/40">
                            <FileText className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate font-medium">{citation.document ?? citation.label}</span>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{citation.page ? `p. ${citation.page}` : `Source ${index + 1}`}</span>
                            <ArrowDown className="size-3 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                          </summary>
                          <p className="border-t border-border/70 px-3 py-3 text-xs leading-relaxed text-muted-foreground">{citation.excerpt}</p>
                        </details>)}
                        {!demoMode && <p className="text-[11px] leading-relaxed text-muted-foreground">The API returns excerpt strings only; document names, page or chunk references, and similarity scores are not available.</p>}
                      </section>}
                      {message.status === "error" && message.question && <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => onAsk(message.question!)} disabled={busy}><RotateCcw data-icon="inline-start" /> Try again</Button>}
                      {message.role === "assistant" && message.status !== "loading" && <MessageFooter className="gap-0.5 px-0 opacity-70 transition-opacity hover:opacity-100 focus-within:opacity-100">
                        <Button variant="ghost" size="icon-sm" aria-label="Copy answer" className="size-7 text-muted-foreground" onClick={() => void copyAnswer(message)}>{copiedMessage === message.id ? <Check /> : <Copy />}</Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Helpful answer" aria-pressed={message.feedback === "up"} className={`size-7 ${message.feedback === "up" ? "text-primary" : "text-muted-foreground"}`} onClick={() => onFeedback(message.id, "up")}><ThumbsUp /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Not helpful answer" aria-pressed={message.feedback === "down"} className={`size-7 ${message.feedback === "down" ? "text-primary" : "text-muted-foreground"}`} onClick={() => onFeedback(message.id, "down")}><ThumbsDown /></Button>
                      </MessageFooter>}
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              ))}
              {messages.length === 1 && <div className="flex flex-wrap gap-2 pt-1" aria-label="Suggested questions">
                {suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => onAsk(suggestion)} disabled={busy} className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground disabled:opacity-50"><ArrowUpRight className="mr-1 inline size-3" aria-hidden="true" />{suggestion}</button>)}
              </div>}
              {busy && <MessageScrollerItem messageId="assistant-thinking"><Message align="start"><MessageAvatar className="size-8 self-start rounded-lg bg-primary text-primary-foreground" aria-hidden="true"><Sparkles /></MessageAvatar><MessageContent role="status" aria-live="polite"><Bubble variant="muted"><BubbleContent className="flex items-center gap-2"><span className="flex gap-1" aria-hidden="true"><span className="size-1.5 animate-pulse rounded-full bg-primary" /><span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:120ms]" /><span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:240ms]" /></span>Searching your documents…</BubbleContent></Bubble></MessageContent></Message></MessageScrollerItem>}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton direction="end" />
        </MessageScroller>
      </MessageScrollerProvider>

      <form onSubmit={submit} className="shrink-0 border-t border-border bg-background/60 px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:px-4">
        <FieldGroup className="mx-auto max-w-3xl gap-0">
          <Field className="gap-0">
            <FieldLabel htmlFor="question-input" className="sr-only">Ask a question about your documents</FieldLabel>
            <InputGroup className="h-auto min-h-9 rounded-lg bg-card shadow-sm">
              <InputGroupTextarea id="question-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={submitOnEnter} placeholder={documents.length ? "Ask something about your documents…" : "Add a document or try the demo questions…"} rows={1} maxLength={2000} className="max-h-24 !min-h-9 field-sizing-content resize-none px-3 py-1.5 text-sm leading-relaxed" disabled={busy} />
              <InputGroupAddon align="inline-end" className="px-1.5">
                <InputGroupButton type="submit" variant="default" size="icon-sm" disabled={!draft.trim() || busy} aria-label="Send question" className="rounded-lg"><Send /></InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </FieldGroup>
        <FieldDescription className="mx-auto mt-0.5 hidden max-w-3xl items-center justify-between gap-3 text-[10px] sm:flex">
          <span>Answers are grounded in retrieved passages. Verify critical details in the source.</span>
          <span className="hidden shrink-0 sm:inline">Enter to send · Shift + Enter for a new line</span>
        </FieldDescription>
      </form>
    </section>
  );
}
