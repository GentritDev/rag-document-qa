import { NextResponse } from "next/server";

function unavailable() {
  return NextResponse.json(
    { error: "Document operations are temporarily unavailable while private, account-scoped retrieval is being completed." },
    { status: 503, headers: { "cache-control": "no-store", "retry-after": "300" } },
  );
}

export const GET = unavailable;
export const POST = unavailable;
