// Serves _site the way GitHub Pages does: folders give index.html, unknown paths give 404.html.
const http = require("node:http"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..", "_site");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain" };

http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, "http://x").pathname));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!request.url.split("?")[0].endsWith("/")) return response.writeHead(301, { Location: request.url + "/" }).end();
    file = path.join(file, "index.html");
  }
  const found = file.startsWith(root) && fs.existsSync(file);
  if (!found) file = path.join(root, "404.html");
  const type = TYPES[path.extname(file)] || "application/octet-stream";
  const zip = /text|javascript|xml|svg/.test(type) && /gzip/.test(request.headers["accept-encoding"] || "");
  response.writeHead(found ? 200 : 404, { "Content-Type": type, "Cache-Control": "max-age=600", ...(zip ? { "Content-Encoding": "gzip" } : {}) });
  const body = fs.createReadStream(file);
  (zip ? body.pipe(zlib.createGzip()) : body).pipe(response);
}).listen(4173, "127.0.0.1");
