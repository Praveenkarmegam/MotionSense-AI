"""Single-process Windows launcher: serve the built dashboard and API together."""
import os
import socket
import webbrowser
from urllib.request import urlopen

import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .app.config import ROOT
from .app.main import app

DIST = ROOT / "frontend/dist"
URL = "http://127.0.0.1:8000/"
app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/pulse.svg", include_in_schema=False)
def icon():
    return FileResponse(DIST / "pulse.svg")


app.router.routes[:] = [route for route in app.router.routes if getattr(route, "path", None) != "/"]


@app.get("/", include_in_schema=False)
@app.get("/about", include_in_schema=False)
@app.get("/performance", include_in_schema=False)
def dashboard():
    return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})


def open_dashboard():
    print(f"Open {URL}   |   Press Ctrl+C here to stop MotionSense AI.", flush=True)
    if not os.environ.get("MOTIONSENSE_NO_BROWSER"):
        webbrowser.open(URL)


class LocalServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets=sockets)
        if self.started:
            open_dashboard()


if __name__ == "__main__":
    with socket.socket() as probe:
        occupied = probe.connect_ex(("127.0.0.1", 8000)) == 0
    if occupied:
        try:
            with urlopen(URL, timeout=3) as response:
                if b"<title>MotionSense AI</title>" not in response.read(4096):
                    raise ValueError
        except (OSError, ValueError):
            raise SystemExit("Port 8000 is busy. Stop the other API server first.")
        open_dashboard()
    else:
        LocalServer(uvicorn.Config(app, host="127.0.0.1", port=8000)).run()
