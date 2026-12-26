"""Small, independent RapidOCR service for Better Organizing AI Text Semantics."""
import base64
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

if sys.stdout is None or sys.stderr is None:
    try:
        _log = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "text-semantics-ocr.log"), "a", buffering=1, encoding="utf-8")
        sys.stdout = sys.stderr = _log
    except OSError:
        pass

from rapidocr import RapidOCR
from langdetect import DetectorFactory, LangDetectException, detect

DetectorFactory.seed = 0

PORT = int(os.environ.get("TEXT_OCR_PORT", "11536"))
HOST = os.environ.get("TEXT_OCR_HOST", "127.0.0.1")
if "--host" in sys.argv:
    HOST = sys.argv[sys.argv.index("--host") + 1]
if "--port" in sys.argv:
    PORT = int(sys.argv[sys.argv.index("--port") + 1])
MAX_BODY = 256 * 1024 * 1024
ENGINE = RapidOCR()
ENGINE_LOCK = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print("text-semantics-ocr: " + (fmt % args), flush=True)

    def send_json(self, status, value):
        data = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            import rapidocr
            self.send_json(200, {"ok": True, "rapidocr": True,
                                 "langdetect": True,
                                 "version": str(getattr(rapidocr, "__version__", "installed"))})
        else:
            self.send_json(404, {"error": "not found"})

    def do_POST(self):
        if self.path == "/detect":
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                return self.send_json(413, {"error": "request body is empty or too large"})
            try:
                request = json.loads(self.rfile.read(length).decode("utf-8"))
                texts = request.get("texts")
                if not isinstance(texts, list):
                    raise ValueError("texts must be a list")
                languages = []
                for text in texts:
                    try:
                        value = str(text or "").strip()
                        languages.append(detect(value) if len(value) >= 10 else "")
                    except LangDetectException:
                        languages.append("")
                return self.send_json(200, {"languages": languages})
            except Exception as exc:
                return self.send_json(400, {"error": str(exc)})
        if self.path != "/ocr":
            return self.send_json(404, {"error": "not found"})
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > MAX_BODY:
            return self.send_json(413, {"error": "request body is empty or too large"})
        try:
            request = json.loads(self.rfile.read(length).decode("utf-8"))
            images = request.get("images")
            if not isinstance(images, list):
                raise ValueError("images must be a list")
            results = []
            for encoded in images:
                try:
                    image = base64.b64decode(encoded, validate=True)
                    with ENGINE_LOCK:
                        result = ENGINE(image)
                    lines = getattr(result, "txts", None) or []
                    results.append({"text": "\n".join(str(x).strip() for x in lines if str(x).strip())})
                except Exception as exc:
                    results.append({"text": "", "error": str(exc)})
            self.send_json(200, {"results": results})
        except Exception as exc:
            self.send_json(400, {"error": str(exc)})


if __name__ == "__main__":
    print("Text Semantics RapidOCR listening on %s:%d" % (HOST, PORT), flush=True)
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
