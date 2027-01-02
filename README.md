# DocuMind

**Ask your documents. Get answers grounded in their content.**

DocuMind is an AI-powered document question-answering application built with Retrieval-Augmented Generation (RAG). It allows users to upload PDF documents, ask questions in natural language, and receive context-aware answers based on the content of their documents.

Instead of relying entirely on an LLM's general knowledge, DocuMind retrieves relevant passages from indexed documents and uses them as context when generating answers.

**Live Demo:** [[Add your production URL here](https://documindhq.vercel.app/)]

---

## Features

- **PDF Document Upload** – Upload and index PDF documents.
- **AI-Powered Q&A** – Ask questions about your documents using natural language.
- **Retrieval-Augmented Generation** – Retrieve relevant document passages before generating answers.
- **Source-Grounded Responses** – Inspect retrieved passages and verify the information behind answers.
- **Semantic Search** – Find relevant content based on meaning, not just exact keyword matches.
- **Document Management** – View indexed documents and select the search scope.
- **Interactive Chat** – Ask follow-up questions through a conversational interface.
- **Loading and Error States** – Clear feedback while processing questions, including retry handling.
- **Responsive Interface** – Designed for desktop and mobile screens.

## How It Works

1. Upload a PDF document.
2. The backend extracts its text.
3. The text is split into smaller overlapping chunks.
4. A local Hugging Face embedding model converts the chunks into vector representations.
5. Chunks and their metadata are stored in ChromaDB.
6. When a user asks a question, relevant chunks are retrieved through semantic search.
7. Groq generates an answer using the retrieved context.

The goal is to keep answers grounded in the indexed documents and avoid inventing information when the answer cannot be found.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| LLM Provider | Groq |
| Embeddings | Hugging Face Sentence Transformers |
| Vector Database | ChromaDB |
| Document Processing | PyPDF |
| Deployment | Vercel, Hugging Face Spaces |

## Architecture

```text
                  User
                   |
                   v
          Next.js Frontend
             (Vercel)
                   |
                   v
            FastAPI Backend
          (Hugging Face Spaces)
                   |
          +--------+--------+
          |                 |
          v                 v
     PDF Processing    Groq LLM
          |
          v
      Text Chunks
          |
          v
  Hugging Face Embeddings
          |
          v
       ChromaDB
          |
          v
   Relevant Context
          |
          v
     AI-generated Answer
```

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js and npm
- A Groq API key
- Git

### 1. Clone the repository

```bash
git clone https://github.com/GentritDev/REPOSITORY-NAME.git
cd REPOSITORY-NAME
```

Replace `REPOSITORY-NAME` with the actual repository name.

### 2. Configure the backend

Install Python dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file in the backend directory:

```env
GROQ_API_KEY=your_groq_api_key
```

Never commit your `.env` file or expose API keys publicly.

Start the FastAPI application using the entry point configured in the project.

### 3. Configure the frontend

```bash
cd web
npm install
npm run dev
```

Configure the frontend API URL using the environment variable expected by the existing application.

### 4. Open the application

Visit:

```text
http://localhost:3000
```

The backend must also be running and accessible to the frontend.

## Deployment

DocuMind uses separate deployment services:

- **Frontend:** Vercel
- **Backend:** Hugging Face Spaces

Configure the backend API URL in the Vercel environment variables and configure `GROQ_API_KEY` as a secret in the backend environment.

For production deployments, ensure the frontend can communicate with the backend and that CORS settings allow the production domain.

## Current Limitations

- PDF is currently the supported document indexing format.
- DOCX, TXT and Markdown uploads require additional backend implementation.
- Answer quality depends on document quality, retrieval relevance and model availability.
- API usage is subject to provider rate limits.
- Uploaded documents should not contain sensitive information unless appropriate security and privacy controls are in place.

## Future Improvements

- Support for DOCX, TXT and Markdown.
- Better source citations with page numbers.
- Improved document retrieval and relevance evaluation.
- Document-level access control.
- Multi-document conversations.
- Improved response streaming.
- More comprehensive testing and observability.

## Author

**Gentrit Ahmeti**

Computer Science Graduate | AI Engineering & Full-Stack Development

- GitHub: [@GentritDev](https://github.com/GentritDev)
- Portfolio: [gentrit.me](https://gentrit.me)

---

*Built as a practical exploration of Retrieval-Augmented Generation, semantic search, LLM integration and full-stack application development.*
