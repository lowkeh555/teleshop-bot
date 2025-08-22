import express from "express";
import { createServer } from "http";
import { setupVite, log } from "./vite";
import { registerRoutes } from "./routes";
import { teleShopBot } from "./bot";

const app = express();
const port = parseInt(process.env.PORT || "5000");

// Parse JSON bodies
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

async function startServer() {
  try {
    log(`Starting TeleShop Bot server...`);
    
    // Create HTTP server
    const server = createServer(app);
    
    // Setup Vite for development
    if (process.env.NODE_ENV === "development") {
      await setupVite(app, server);
    }
    
    // Register API routes and initialize bot
    await registerRoutes(app);
    
    // Initialize Telegram bot
    if (process.env.TELEGRAM_BOT_TOKEN) {
      log(`Initializing bot with token... ${process.env.TELEGRAM_BOT_TOKEN ? 'YES' : 'NO'}`);
      await teleShopBot.initialize(process.env.TELEGRAM_BOT_TOKEN);
      log(`Telegram bot initialized with ${process.env.NODE_ENV === 'production' ? 'webhook' : 'polling'} for ${process.env.NODE_ENV}`);
    } else {
      log("Warning: TELEGRAM_BOT_TOKEN not provided. Bot will not be initialized.");
    }
    
    // Serve static files in production
    if (process.env.NODE_ENV === "production") {
      app.use(express.static("dist"));
      app.get("*", (req, res) => {
        res.sendFile(path.resolve("dist/index.html"));
      });
    }
    
    // Start server
    server.listen(port, "0.0.0.0", () => {
      log(`serving on port ${port}`);
    });
    
    // Graceful shutdown
    process.on('SIGTERM', async () => {
      log('SIGTERM received, shutting down gracefully');
      await teleShopBot.shutdown();
      server.close(() => {
        log('Process terminated');
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      log('SIGINT received, shutting down gracefully');
      await teleShopBot.shutdown();
      server.close(() => {
        log('Process terminated');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();