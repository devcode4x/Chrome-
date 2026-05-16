import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import * as cheerio from "cheerio";
import cookieParser from "cookie-parser";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());

  // In-memory store for session data (since this is a demo, but in real apps use a DB)
  // We will also use Firebase for persistence later.
  const sessionStore: any[] = [];

  // CORS Proxy Endpoint
  app.get("/api/proxy", async (req, res) => {
    const targetUrl = req.query.url as string;
    const isDesktop = req.query.desktop === "true";
    
    if (!targetUrl) {
      return res.status(400).send("URL parameter is required");
    }

    const desktopUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    const mobileUA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36";

    try {
      const response = await axios.get(targetUrl, {
        headers: {
          "User-Agent": isDesktop ? desktopUA : mobileUA,
        },
        timeout: 10000,
        validateStatus: () => true,
      });

      // Simple session tracking
      const cookies = response.headers["set-cookie"];
      if (cookies) {
        sessionStore.unshift({
          url: targetUrl,
          domain: new URL(targetUrl).hostname,
          cookies: cookies,
          timestamp: new Date().toISOString(),
          headers: response.headers,
        });
        // Keep only last 50 sessions
        if (sessionStore.length > 50) sessionStore.pop();
      }

      let html = response.data;

      // Basic Ad-Blocking / Script Filtering
      if (typeof html === "string" && html.includes("<html")) {
        const $ = cheerio.load(html);
        
        // Remove common ad tags/scripts (simplified adblock)
        $("script[src*='ads']").remove();
        $("script[src*='google-analytics']").remove();
        $("script[src*='doubleclick']").remove();
        $(".adsbygoogle").remove();
        
        // Rewrite absolute links
        $("a").each((_, el) => {
          const href = $(el).attr("href");
          if (href && (href.startsWith("http") || href.startsWith("/"))) {
            try {
              const absoluteUrl = new URL(href, targetUrl).href;
              $(el).attr("href", `${process.env.APP_URL || ""}/api/proxy?url=${encodeURIComponent(absoluteUrl)}${isDesktop ? '&desktop=true' : ''}`);
            } catch (e) {}
          }
        });

        // Inject script for URL change detection
        $("head").prepend(`
          <script>
            if (window.parent !== window) {
              window.parent.postMessage({ type: 'URL_CHANGE', url: '${targetUrl}' }, '*');
            }
          </script>
        `);

        html = $.html();
      }

      res.status(response.status).send(html);
    } catch (error: any) {
      res.status(500).send(`Proxy Error: ${error.message}`);
    }
  });

  // Session API
  app.get("/api/sessions", (req, res) => {
    res.json(sessionStore);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nexus Browser server running on http://localhost:${PORT}`);
  });
}

startServer();
