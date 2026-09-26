# Serves Cube Coach on http://localhost:8000 and appends the page's log to cube.log (POST /log),
# so the log can be read while you use the cube. Localhost only; files are served uncached.
import http.server

open('cube.log', 'w').close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != '/log':
            return self.send_error(404)
        with open('cube.log', 'ab') as f:
            f.write(self.rfile.read(int(self.headers.get('Content-Length', 0))))
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')  # edits show up on a plain reload
        super().end_headers()

    def log_message(self, *args):
        pass


http.server.ThreadingHTTPServer(('127.0.0.1', 8000), Handler).serve_forever()
