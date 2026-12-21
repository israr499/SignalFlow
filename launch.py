"""Open the desktop browser only after the loopback socket is ready."""
import webbrowser
from werkzeug.serving import make_server
from app import create_app

if __name__ == "__main__":
    with make_server("127.0.0.1", 5000, create_app(), threaded=True) as server:
        url = "http://127.0.0.1:5000"
        print(f"SignalFlow is running at {url}. Press Ctrl+C to stop.", flush=True)
        webbrowser.open(url)
        server.serve_forever()
