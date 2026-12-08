import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number.parseInt(process.env.PORT || "5173", 10);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".png": "image/png"
};

const server = createServer((request, response) => {
  const requestPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const relativePath = requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
  const filePath = resolve(root, relativePath);

  if (!filePath.startsWith(root.endsWith(sep) ? root : `${root}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404).end("Not found");
    return;
  }

  const fileStats = statSync(filePath);
  const rangeHeader = request.headers.range;
  let responseStatus = 200;
  let streamOptions;
  let contentLength = fileStats.size;
  const responseHeaders = {
    "Cache-Control": "no-store",
    "Content-Type": contentTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Accept-Ranges": "bytes"
  };

  if (rangeHeader?.startsWith("bytes=")) {
    const [rangeStart, rangeEnd] = rangeHeader.slice(6).split("-");
    const start = Number.parseInt(rangeStart, 10);
    const requestedEnd = rangeEnd ? Number.parseInt(rangeEnd, 10) : fileStats.size - 1;
    const end = Math.min(Number.isFinite(requestedEnd) ? requestedEnd : fileStats.size - 1, fileStats.size - 1);
    if (Number.isFinite(start) && start >= 0 && start <= end) {
      responseStatus = 206;
      streamOptions = { start, end };
      contentLength = end - start + 1;
      responseHeaders["Content-Range"] = `bytes ${start}-${end}/${fileStats.size}`;
    }
  }

  responseHeaders["Content-Length"] = contentLength;
  response.writeHead(responseStatus, {
    ...responseHeaders
  });
  createReadStream(filePath, streamOptions).pipe(response);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`T'fillah is running at http://localhost:${port}`);

  const localAddresses = Object.values(networkInterfaces())
    .flat()
    .filter((address) => address?.family === "IPv4" && !address.internal)
    .map((address) => address.address);

  for (const address of localAddresses) {
    console.log(`TV/network address: http://${address}:${port}`);
  }

  console.log("Press Ctrl+C to stop.");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Try: $env:PORT=5174; npm run dev`);
    process.exitCode = 1;
    return;
  }
  throw error;
});
