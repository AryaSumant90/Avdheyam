import { loadEnv } from "vite";
import agent from "./api/agent.js";
export default {
  plugins: [
    {
      name: "local-api",
      configureServer(server) {
        Object.assign(process.env, loadEnv("development", process.cwd(), ""));
        server.middlewares.use("/api/agent", async (req, res) => {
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
            await agent(req, res);
          } catch {
            res.statusCode = 400;
            res.end();
          }
        });
      },
    },
  ],
};
