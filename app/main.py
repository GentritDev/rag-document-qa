"""FastAPI entry point during DocuMind's account-scoped storage migration.

The legacy Chroma index and Gradio interface were shared across visitors. They
are intentionally not started or exposed while private storage and verified
user-scoped retrieval are being wired up.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield


app = FastAPI(
    title="DocuMind API",
    description="Account-scoped document operations are being migrated to Supabase.",
    version="2.0.0",
    lifespan=lifespan,
)


class HealthResponse(BaseModel):
    status: str
    document_operations_enabled: bool


@app.get("/health", response_model=HealthResponse, tags=["Monitoring"])
async def health_check() -> HealthResponse:
    return HealthResponse(status="ok", document_operations_enabled=False)


def _migration_unavailable() -> None:
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Document operations are temporarily unavailable during the private-storage migration.",
        headers={"Retry-After": "300"},
    )


@app.post("/upload", tags=["Documents"])
async def upload_document() -> None:
    _migration_unavailable()


@app.get("/documents", tags=["Documents"])
async def list_documents() -> None:
    _migration_unavailable()


@app.post("/ask", tags=["Questions"])
async def ask_question() -> None:
    _migration_unavailable()
