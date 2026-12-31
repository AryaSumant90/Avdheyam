import { readFileSync } from "node:fs";
const ocrFiles = new Map(
  ["san", "eng"].map((lang) => [
    "ocr/" + lang + ".traineddata.gz",
    "node_modules/@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
  ]),
);
import portal from "./api/portal.js";
import { loadEnv } from "vite";
import agent from "./api/agent.js";
export default {
  plugins: [
    {
      name: "offline-ocr-languages",
      generateBundle() {
        for (const [fileName, path] of ocrFiles)
          this.emitFile({
            type: "asset",
            fileName,
            source: readFileSync(path),
          });
      },
      configureServer(server) {
        for (const [name, path] of ocrFiles)
          server.middlewares.use("/" + name, (_req, res) =>
            res.end(readFileSync(path)),
          );
      },
    },
    {
      name: "local-api",
      configureServer(server) {
        Object.assign(process.env, loadEnv("development", process.cwd(), ""));
        for (const [path, handler] of [
          ["/api/agent", agent],
          ["/api/portal", portal],
        ])
          server.middlewares.use(path, async (req, res) => {
            try {
              let body = "";
              for await (let part of req) body += part;
              req.body = body ? JSON.parse(body) : {};
              res.status = (s) => {
                res.statusCode = s;
                return res;
              };
              res.json = (d) => {
                res.setHeader("content-type", "application/json");
                res.end(JSON.stringify(d));
              };
              await handler(req, res);
            } catch {
              res.statusCode = 400;
              res.end();
            }
          });
      },
    },
  ],
};
