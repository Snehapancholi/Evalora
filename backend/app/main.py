
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.knowledge_base import router as knowledge_base_router
from backend.app.api.conversations import router as conversations_router
from backend.app.api.evaluations import router as evaluations_router
from backend.app.api.regression import router as regression_router

app = FastAPI(
    title="Evalora API",
    description="AI-Powered Customer Support Quality Intelligence",
    version="1.0.0",
)

# Allow the React frontend to communicate with the backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(regression_router)
app.include_router(evaluations_router)
app.include_router(conversations_router)
app.include_router(knowledge_base_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to Evalora API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
    }
