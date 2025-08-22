import type { Express } from "express";
import { storage } from "./storage";
import { teleShopBot } from "./bot";
import { 
  insertCategorySchema, 
  insertProductSchema, 
  insertInquirySchema,
  insertBotSettingSchema,
  insertDeliveryMethodSchema
} from "@shared/schema";

export async function registerRoutes(app: Express) {
  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Integration test endpoint
  app.get("/api/integration/test", async (req, res) => {
    try {
      const tests = {
        database: false,
        bot: false,
        settings: false
      };

      // Test database connection
      try {
        await storage.getDashboardStats();
        tests.database = true;
      } catch (error) {
        console.error("Database test failed:", error);
      }

      // Test bot status
      try {
        const botStatus = teleShopBot.getStatus();
        tests.bot = botStatus.status === 'online';
      } catch (error) {
        console.error("Bot test failed:", error);
      }

      // Test settings
      try {
        await storage.getBotSettings();
        tests.settings = true;
      } catch (error) {
        console.error("Settings test failed:", error);
      }

      res.json({ success: Object.values(tests).every(t => t), tests });
    } catch (error) {
      res.status(500).json({ error: "Integration test failed", details: error });
    }
  });

  // Dashboard overview
  app.get("/api/dashboard/overview", async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json({ stats });
    } catch (error) {
      console.error("Dashboard overview error:", error);
      res.status(500).json({ error: "Failed to fetch dashboard data" });
    }
  });

  // Categories routes
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error("Get categories error:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.post("/api/categories", async (req, res) => {
    try {
      const categoryData = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(categoryData);
      res.status(201).json(category);
    } catch (error) {
      console.error("Create category error:", error);
      res.status(400).json({ error: "Failed to create category" });
    }
  });

  app.put("/api/categories/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const categoryData = insertCategorySchema.partial().parse(req.body);
      const category = await storage.updateCategory(id, categoryData);
      res.json(category);
    } catch (error) {
      console.error("Update category error:", error);
      res.status(400).json({ error: "Failed to update category" });
    }
  });

  app.delete("/api/categories/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCategory(id);
      res.status(204).send();
    } catch (error) {
      console.error("Delete category error:", error);
      res.status(400).json({ error: "Failed to delete category" });
    }
  });

  // Products routes
  app.get("/api/products", async (req, res) => {
    try {
      const products = await storage.getProducts();
      res.json(products);
    } catch (error) {
      console.error("Get products error:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const product = await storage.getProduct(id);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      console.error("Get product error:", error);
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const productData = insertProductSchema.parse(req.body);
      const product = await storage.createProduct(productData);
      res.status(201).json(product);
    } catch (error) {
      console.error("Create product error:", error);
      res.status(400).json({ error: "Failed to create product" });
    }
  });

  app.put("/api/products/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const productData = insertProductSchema.partial().parse(req.body);
      const product = await storage.updateProduct(id, productData);
      res.json(product);
    } catch (error) {
      console.error("Update product error:", error);
      res.status(400).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteProduct(id);
      res.status(204).send();
    } catch (error) {
      console.error("Delete product error:", error);
      res.status(400).json({ error: "Failed to delete product" });
    }
  });

  // Orders routes
  app.get("/api/orders", async (req, res) => {
    try {
      const orders = await storage.getAllOrders();
      res.json(orders);
    } catch (error) {
      console.error("Get orders error:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  app.put("/api/orders/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const order = await storage.updateOrderStatus(id, status);
      res.json(order);
    } catch (error) {
      console.error("Update order status error:", error);
      res.status(400).json({ error: "Failed to update order status" });
    }
  });

  // Inquiries routes
  app.get("/api/inquiries", async (req, res) => {
    try {
      const inquiries = await storage.getInquiries();
      res.json(inquiries);
    } catch (error) {
      console.error("Get inquiries error:", error);
      res.status(500).json({ error: "Failed to fetch inquiries" });
    }
  });

  app.post("/api/inquiries", async (req, res) => {
    try {
      const inquiryData = insertInquirySchema.parse(req.body);
      const inquiry = await storage.createInquiry(inquiryData);
      res.status(201).json(inquiry);
    } catch (error) {
      console.error("Create inquiry error:", error);
      res.status(400).json({ error: "Failed to create inquiry" });
    }
  });

  app.put("/api/inquiries/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const inquiry = await storage.updateInquiryStatus(id, status);
      res.json(inquiry);
    } catch (error) {
      console.error("Update inquiry status error:", error);
      res.status(400).json({ error: "Failed to update inquiry status" });
    }
  });

  app.delete("/api/inquiries/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteInquiry(id);
      res.status(204).send();
    } catch (error) {
      console.error("Delete inquiry error:", error);
      res.status(400).json({ error: "Failed to delete inquiry" });
    }
  });

  // Bot settings routes
  app.get("/api/bot/settings", async (req, res) => {
    try {
      const settings = await storage.getBotSettings();
      res.json(settings);
    } catch (error) {
      console.error("Get bot settings error:", error);
      res.status(500).json({ error: "Failed to fetch bot settings" });
    }
  });

  app.put("/api/bot/settings", async (req, res) => {
    try {
      const updates = req.body;
      const updatedSettings = [];
      
      for (const [key, value] of Object.entries(updates)) {
        const setting = await storage.updateBotSetting(key, value as string);
        updatedSettings.push(setting);
      }
      
      res.json(updatedSettings);
    } catch (error) {
      console.error("Update bot settings error:", error);
      res.status(400).json({ error: "Failed to update bot settings" });
    }
  });

  // Bot control routes
  app.get("/api/bot/status", (req, res) => {
    try {
      const status = teleShopBot.getStatus();
      res.json(status);
    } catch (error) {
      console.error("Get bot status error:", error);
      res.status(500).json({ error: "Failed to get bot status" });
    }
  });

  app.post("/api/bot/restart", async (req, res) => {
    try {
      if (process.env.TELEGRAM_BOT_TOKEN) {
        console.log('Restarting bot...');
        await teleShopBot.shutdown();
        console.log('Restarting bot...');
        await teleShopBot.initialize(process.env.TELEGRAM_BOT_TOKEN);
        console.log('Bot restart completed successfully');
        res.json({ message: "Bot restarted successfully" });
        console.log('Bot restarted successfully');
      } else {
        res.status(400).json({ error: "Bot token not configured" });
      }
    } catch (error) {
      console.error("Restart bot error:", error);
      res.status(500).json({ error: "Failed to restart bot" });
    }
  });

  // Broadcasting route
  app.post("/api/bot/broadcast", async (req, res) => {
    try {
      const { message, imageUrl } = req.body;
      
      if (!message || message.trim().length === 0) {
        return res.status(400).json({ error: "Message is required" });
      }

      const result = await teleShopBot.broadcastMessage(message, imageUrl);
      res.json(result);
    } catch (error) {
      console.error("Broadcast error:", error);
      res.status(500).json({ error: "Failed to send broadcast" });
    }
  });

  // Delivery methods routes
  app.get("/api/delivery-methods", async (req, res) => {
    try {
      const methods = await storage.getDeliveryMethods();
      res.json(methods);
    } catch (error) {
      console.error("Get delivery methods error:", error);
      res.status(500).json({ error: "Failed to fetch delivery methods" });
    }
  });

  app.post("/api/delivery-methods", async (req, res) => {
    try {
      const methodData = insertDeliveryMethodSchema.parse(req.body);
      const method = await storage.createDeliveryMethod(methodData);
      res.status(201).json(method);
    } catch (error) {
      console.error("Create delivery method error:", error);
      res.status(400).json({ error: "Failed to create delivery method" });
    }
  });

  app.put("/api/delivery-methods/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const methodData = insertDeliveryMethodSchema.partial().parse(req.body);
      const method = await storage.updateDeliveryMethod(id, methodData);
      res.json(method);
    } catch (error) {
      console.error("Update delivery method error:", error);
      res.status(400).json({ error: "Failed to update delivery method" });
    }
  });

  app.delete("/api/delivery-methods/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDeliveryMethod(id);
      res.status(204).send();
    } catch (error) {
      console.error("Delete delivery method error:", error);
      res.status(400).json({ error: "Failed to delete delivery method" });
    }
  });

  // Auto-initialize bot after routes are set up
  console.log("Bot auto-initialized and running");
}