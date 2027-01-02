import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowedPaths = new Set(["health", "documents", "upload", "ask"]);

async function proxyRequest(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401, headers: { "cache-control": "no-store" } });
  }

  const { path } = await context.params;
  const endpoint = path.join("/");

  if (!allowedPaths.has(endpoint)) {
    return NextResponse.json({ error: "Unknown API route." }, { status: 404 });
  }

  const backendBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://genti123-rag-document-qa.hf.space";

  let upstream: URL;
  try {
    const base = new URL(backendBaseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error("The API endpoint must use HTTP or HTTPS.");
    }
    upstream = new URL(endpoint, `${base.toString().replace(/\/+$/, "")}/`);
  } catch {
    return NextResponse.json({ error: "The API endpoint is invalid." }, { status: 500 });
  }

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  try {
    const response = await fetch(upstream, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    const responseBody = await response.arrayBuffer();
    return new NextResponse(responseBody, {
      status: response.status,
      headers: {
        "content-type": response.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The backend is unavailable.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
