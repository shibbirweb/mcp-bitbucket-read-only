import { createServer } from "node:http";

/**
 * A local stand-in for the Bitbucket API, so the integration tests exercise
 * the real server process without credentials or a network.
 *
 * Routes are keyed by the raw request target (path and query exactly as sent),
 * which is what lets a test assert how the server encoded a branch name or a
 * file path. Every request is recorded with its method, Authorization header
 * and body, so a test can prove what was never sent as well as what was.
 */
export class FakeBitbucket {
  constructor(routes = {}) {
    this.routes = routes;
    this.requests = [];
    this.server = createServer((request, response) => this.#handle(request, response));
  }

  async start() {
    await new Promise((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    const { port } = this.server.address();
    this.origin = `http://127.0.0.1:${port}`;
    this.base = `${this.origin}/2.0`;
    return this;
  }

  async stop() {
    await new Promise((resolve) => this.server.close(resolve));
  }

  /** Requests whose target starts with this prefix (after /2.0). */
  requestsTo(prefix) {
    return this.requests.filter((entry) => entry.target.startsWith(`/2.0${prefix}`));
  }

  async #handle(request, response) {
    const chunks = [];
    for await (const chunk of request) {
      chunks.push(chunk);
    }
    const received = Buffer.concat(chunks).toString("utf8");
    this.requests.push({
      method: request.method,
      target: request.url,
      authorization: request.headers.authorization,
      contentType: request.headers["content-type"],
      body: received === "" ? undefined : received,
    });
    const route = this.routes[request.url.replace(/^\/2\.0/, "")];
    if (!route) {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({ type: "error", error: { message: `No fake route for ${request.url}` } }));
      return;
    }
    const answer = typeof route === "function" ? route(this) : route;
    const headers = { ...(answer.headers ?? {}) };
    let body = answer.text ?? "";
    if (answer.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(answer.json);
    }
    response.writeHead(answer.status ?? 200, headers);
    response.end(body);
  }
}
