import http.server
import socketserver
import webbrowser
import threading
import os
import sys

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

def open_browser():
    webbrowser.open(f"http://127.0.0.1:{PORT}/dashboard/index.html")

def main():
    print(f"Starting Smart Waste Management Local Server on port {PORT}...")
    print(f"Serving files from: {DIRECTORY}")
    
    # Run server in a thread or directly
    socketserver.TCPServer.allow_reuse_address = True
    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            print(f"Web Dashboard is available at http://127.0.0.1:{PORT}/dashboard/index.html")
            print("To stop the server, press Ctrl+C or close this window.")
            
            # Start browser after a short delay
            timer = threading.Timer(1.5, open_browser)
            timer.start()
            
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server. Goodbye!")
        sys.exit(0)
    except Exception as e:
        print(f"Error starting server: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
