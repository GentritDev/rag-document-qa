"use client";

import { useMemo, useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { AlertCircle, Check, ChevronDown, FileText, FileUp, Filter, MoreHorizontal, Plus, Search, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Attachment, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspaceDocument } from "@/lib/types";

type UploadState = { name: string; progress: number; stage: string } | null;

type DocumentPanelProps = {
  documents: WorkspaceDocument[];
  activeDocumentId: string | null;
  demoMode: boolean;
  loading: boolean;
  uploadState: UploadState;
  uploadError: string | null;
  onSelect: (id: string | null) => void;
  onUpload: (files: FileList | File[]) => void;
  onDelete: (document: WorkspaceDocument) => void;
  onOpenSettings: () => void;
};

const supportedTypes = ["PDF", "DOCX", "TXT", "MD"];

export function DocumentPanel({
  documents,
  activeDocumentId,
  demoMode,
  loading,
  uploadState,
  uploadError,
  onSelect,
  onUpload,
  onDelete,
  onOpenSettings,
}: DocumentPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [isDragging, setIsDragging] = useState(false);
  const [showTypes, setShowTypes] = useState(false);

  const filteredDocuments = useMemo(() => documents.filter((document) => {
    const matchesName = document.filename.toLowerCase().includes(query.trim().toLowerCase());
    const matchesType = typeFilter === "All types" || document.kind === typeFilter;
    return matchesName && matchesType;
  }), [documents, query, typeFilter]);

  function handleFiles(files: FileList | null) {
    if (files?.length) onUpload(files);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length) onUpload(event.dataTransfer.files);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files);
  }

  return (
    <section id="documents" aria-labelledby="documents-heading" aria-busy={loading} className="panel-card flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-5 sm:px-6">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h2 id="documents-heading" className="font-heading text-lg font-semibold tracking-tight">Your library</h2>
            <Badge variant="outline" className="rounded-full px-2 font-mono text-[11px]">{documents.length}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">Indexed files for this workspace</p>
        </div>
        <Button size="sm" onClick={() => inputRef.current?.click()} aria-label="Add documents">
          <Plus data-icon="inline-start" /> Add files
        </Button>
      </div>

      <div className="space-y-3 border-b border-border px-5 py-4 sm:px-6">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your documents" aria-label="Search documents" className="h-10 border-0 bg-secondary/70 pl-9 shadow-none focus-visible:ring-1" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear document search" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
        <div className="flex items-center justify-between">
          <div className="relative">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowTypes((visible) => !visible)} aria-expanded={showTypes} className="h-8 px-2 text-muted-foreground">
              <Filter data-icon="inline-start" /> {typeFilter} <ChevronDown data-icon="inline-end" />
            </Button>
            {showTypes && <div className="absolute left-0 top-full z-10 mt-1 min-w-36 rounded-lg border border-border bg-card p-1 shadow-lg" role="group" aria-label="Filter by file type">
              {["All types", ...supportedTypes].map((type) => <button type="button" key={type} onClick={() => { setTypeFilter(type); setShowTypes(false); }} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-secondary ${typeFilter === type ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                {type}{typeFilter === type && <Check className="size-3.5" />}
              </button>)}
            </div>}
          </div>
          <span className="text-xs text-muted-foreground">{filteredDocuments.length} shown</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
        <div
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false); }}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed px-4 py-5 transition-colors ${isDragging ? "border-primary bg-accent/70" : "border-border bg-background/40"}`}
        >
          <input ref={inputRef} type="file" accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown" onChange={handleFileChange} className="sr-only" aria-label="Choose files to upload" />
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><FileUp className="size-5" aria-hidden="true" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Drop files here to index</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">PDF, DOCX, TXT or MD · One file at a time · 10 MB max</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>Browse</Button>
          </div>
        </div>
        {uploadState && <Attachment state={uploadState.stage.toLowerCase().includes("process") ? "processing" : "uploading"} className="mt-4 w-full flex-col items-stretch gap-3 p-3" role="status" aria-live="polite">
          <div className="flex items-center gap-3">
            <AttachmentMedia><FileUp /></AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{uploadState.name}</AttachmentTitle>
              <AttachmentDescription>{uploadState.stage}</AttachmentDescription>
            </AttachmentContent>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">{Math.round(uploadState.progress)}%</span>
          </div>
          <Progress value={uploadState.progress} aria-label={`Indexing ${uploadState.name}`} />
        </Attachment>}
        {uploadError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{uploadError}</p>}

        <div className="mt-5 space-y-2">
          {loading && documents.length === 0 && <div className="space-y-3 rounded-xl border border-border bg-card p-4" role="status" aria-label="Loading indexed documents">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-2.5 w-1/2" /></div>
            </div>)}
          </div>}
          {filteredDocuments.map((document) => {
            const isActive = document.id === activeDocumentId;
            return <article key={document.id} className={`group rounded-xl border transition-colors ${isActive ? "border-primary/35 bg-accent/55" : "border-transparent hover:border-border hover:bg-card"}`}>
              <div className="flex items-center gap-3 px-3 py-3">
                <div className={`grid size-10 shrink-0 place-items-center rounded-lg ${isActive ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}><FileText className="size-[18px]" aria-hidden="true" /></div>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(isActive ? null : document.id)} aria-pressed={isActive}>
                  <span className="block truncate text-sm font-medium">{document.filename}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{document.sizeLabel}</span><span aria-hidden="true">·</span><span>{document.chunks ? `${document.chunks} chunks` : "Indexed"}</span>
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="secondary" className="hidden rounded-md font-mono text-[10px] uppercase sm:inline-flex">{document.kind}</Badge>
                  <Badge variant="outline" className="rounded-full border-primary/20 bg-card text-[10px] text-primary"><span className="mr-1 size-1.5 rounded-full bg-primary" aria-hidden="true" />Ready</Badge>
                  <div className="relative">
                    <details className="relative">
                      <summary className="grid size-8 cursor-pointer list-none place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={`Actions for ${document.filename}`}><MoreHorizontal className="size-4" /></summary>
                      <div className="absolute right-0 top-full z-10 mt-1 w-52 rounded-lg border border-border bg-card p-1 shadow-lg">
                        <p className="px-3 py-2 text-xs leading-relaxed text-muted-foreground">{demoMode ? "Remove this sample from the demo library." : "The connected API does not support deleting indexed documents yet."}</p>
                        <button type="button" disabled={!demoMode} onClick={() => onDelete(document)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-45"><Trash2 className="size-3.5" />{demoMode ? "Remove from demo" : "Delete unavailable"}</button>
                      </div>
                    </details>
                  </div>
                </div>
              </div>
              {isActive && <div className="flex items-center justify-between border-t border-primary/10 px-3 py-2 text-xs text-muted-foreground">
                <span>Selected for scoped search</span><button type="button" onClick={() => onSelect(null)} className="font-medium text-primary hover:underline">Clear selection</button>
              </div>}
            </article>;
          })}
          {filteredDocuments.length === 0 && <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-border px-5 text-center">
            <FileText className="mb-2 size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">{documents.length ? "No files match your search" : "Your library is empty"}</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">{documents.length ? "Try another filename or file type." : "Add a document to start asking questions with source context."}</p>
            {!documents.length && <Button variant="link" size="sm" className="mt-1" onClick={() => inputRef.current?.click()}>Choose a file</Button>}
          </div>}
        </div>
      </div>

      <div className="border-t border-border px-5 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium">Search scope</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{activeDocumentId ? documents.find((document) => document.id === activeDocumentId)?.filename : "All indexed documents"}</p>
          </div>
          <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs text-muted-foreground" onClick={onOpenSettings}>Settings</Button>
        </div>
        {!demoMode && <p className="mt-3 rounded-lg bg-secondary/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">This API currently indexes PDF only. DOCX, TXT and MD uploads require backend support.</p>}
      </div>
    </section>
  );
}
