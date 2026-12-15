import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const host = "127.0.0.1";
const port = 8090;
const files = new Map([
  ["/", ["./index.html", "text/html; charset=utf-8"]],
  ["/pilot.js", ["./pilot.js", "text/javascript; charset=utf-8"]],
]);

createServer(async (request, response) => {
  if (![`${host}:${port}`, `localhost:${port}`].includes(request.headers.host) || request.method !== "GET") {
    response.writeHead(403).end();
    return;
  }

  const path = request.url?.split("?")[0];
  const sipModule = path?.match(/^\/sipjs\/((?:[\w-]+\/)*[\w-]+\.js)$/);
  const file = files.get(path) ?? (sipModule && [`./node_modules/sip.js/lib/${sipModule[1]}`, "text/javascript; charset=utf-8"]);
  if (!file) {
    response.writeHead(404).end();
    return;
  }

  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    response.writeHead(200, {
      "Content-Type": file[1],
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:8088; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
    }).end(body);
  } catch {
    response.writeHead(404).end("Run npm ci in the pilot web directory if SIP.js is missing.");
  }
}).listen(port, host, () => console.log(`Sky Haven Intercom pilot: http://${host}:${port}/`));
