from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError
from httpx import RequestError
from app.config import FRONTEND_ORIGINS
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, memories
from app.routers import products, categories, producers, search
from app.routers import passport
from app.routers import wishes
from app.routers import analytics
from app.routers import dashboard
from app.routers import producer_registration
from app.routers import admin
from app.routers import producer_products
from app.routers import producer_channels
from app.routers import producer_images
from app.routers import stories


app = FastAPI(
    title="Mahalli API",
    description="AI-powered Emirati local product discovery",
    version="1.0.0"
)

# Allow our local React frontend to access the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.exception_handler(APIError)
@app.exception_handler(RequestError)
async def database_unavailable(request: Request, error: Exception):
    return JSONResponse(status_code=503, content={"detail": "Mahalli storage is temporarily unavailable."})


app.include_router(products.router)
app.include_router(categories.router)
app.include_router(producers.router)
app.include_router(search.router)
app.include_router(auth.router)
app.include_router(passport.router)
app.include_router(wishes.router)
app.include_router(analytics.router)
app.include_router(dashboard.router)
app.include_router(producer_registration.router)
app.include_router(admin.router)
app.include_router(producer_products.router)
app.include_router(producer_channels.router)
app.include_router(producer_images.router)
app.include_router(stories.router)
app.include_router(memories.router)

@app.get("/")
def home():
    return {
        "message": "Welcome to Mahalli API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}
