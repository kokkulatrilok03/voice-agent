import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { VoiceAgentOrchestrator } from "./lib/orchestrator.ts";

const orchestrator = new VoiceAgentOrchestrator();
const port = Number(process.env.PORT ?? 3000);

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/api/bootstrap") {
      return sendJson(res, 200, orchestrator.bootstrap());
    }

    if (req.method === "POST" && url.pathname === "/api/session/start") {
      const body = await readJson(req);
      return sendJson(res, 200, orchestrator.startSession(body));
    }

    if (req.method === "POST" && url.pathname === "/api/agent/turn") {
      const body = await readJson(req);
      return sendJson(res, 200, orchestrator.runTurn(body));
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    return sendJson(res, 500, { error: message });
  }
});

server.listen(port, () => {
  console.log(`Clinical voice agent running at http://localhost:${port}`);
});

function sendJson(res: import("node:http").ServerResponse, statusCode: number, payload: unknown) {
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

async function readJson(req: import("node:http").IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
}

function serveStatic(pathname: string, res: import("node:http").ServerResponse) {
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const publicFilePath = join(process.cwd(), "public", relativePath);
  const rootFilePath = join(process.cwd(), relativePath);
  const filePath = existsSync(publicFilePath) ? publicFilePath : rootFilePath;
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const extension = extname(filePath);
  res.writeHead(200, { "content-type": mimeTypes[extension] ?? "text/plain; charset=utf-8" });
  res.end(readFileSync(filePath));
}
