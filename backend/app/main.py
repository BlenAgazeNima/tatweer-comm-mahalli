from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import products, categories, producers

app = FastAPI(
    title="Mahalli API",
    description="AI-powered Emirati local product discovery",
    version="1.0.0"
)

# Allow our local React frontend to access the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(products.router)
app.include_router(categories.router)
app.include_router(producers.router)


@app.get("/")
def home():
    return {
        "message": "Welcome to Mahalli API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}