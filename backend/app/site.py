"""Serve the compiled Mahalli site and API from one HTTPS origin."""
from pathlib import Path

from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from app.main import app as api


class Frontend(StaticFiles):
    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if (exc.status_code != 404 or path.startswith(("api/", "."))
                    or Path(path).suffix):
                raise
            return await super().get_response("index.html", scope)


dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
app = Starlette(routes=[
    Route("/api/{path:path}", api, methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]),
    Route("/health", api),
    Mount("/", Frontend(directory=dist, html=True)),
])
