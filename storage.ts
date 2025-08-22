import { db } from "./db";
import {
  categories,
  products,
  cartItems,
  wishlistItems,
  orders,
  orderItems,
  inquiries,
  botSettings,
  botStatistics,
  productRatings,
  deliveryMethods,
  productPricingTiers,
  type Category,
  type Product,
  type CartItem,
  type WishlistItem,
  type Order,
  type OrderItem,
  type Inquiry,
  type BotSetting,
  type BotStatistics,
  type ProductRating,
  type DeliveryMethod,
  type ProductPricingTier,
  type InsertCategory,
  type InsertProduct,
  type InsertOrder,
  type InsertInquiry,
  type InsertBotSetting,
  type InsertDeliveryMethod,
} from "@shared/schema";
import { eq, desc, sql, and, gte, lte } from "drizzle-orm";

export interface IStorage {
  // Categories
  getCategories(): Promise<Category[]>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: string, category: Partial<InsertCategory>): Promise<Category>;
  deleteCategory(id: string): Promise<void>;

  // Products
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  getProductsByCategory(categoryId: string): Promise<Product[]>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  getProductPriceForQuantity(productId: string, quantity: number): Promise<string | null>;

  // Cart
  getCart(userId: string): Promise<CartItem[]>;
  addToCart(userId: string, productId: string, quantity: number): Promise<CartItem>;
  updateCartItem(userId: string, productId: string, quantity: number): Promise<CartItem>;
  removeFromCart(userId: string, productId: string): Promise<void>;
  clearCart(userId: string): Promise<void>;

  // Wishlist
  getWishlist(userId: string): Promise<WishlistItem[]>;
  addToWishlist(userId: string, productId: string, quantity: number): Promise<WishlistItem>;
  removeFromWishlist(userId: string, productId: string): Promise<void>;

  // Orders
  createOrder(order: InsertOrder): Promise<Order>;
  getUserOrders(userId: string): Promise<Order[]>;
  getAllOrders(): Promise<Order[]>;
  updateOrderStatus(id: string, status: string): Promise<Order>;

  // Order Items
  createOrderItem(orderItem: Omit<OrderItem, 'id' | 'createdAt'>): Promise<OrderItem>;
  getOrderItems(orderId: string): Promise<OrderItem[]>;

  // Inquiries
  getInquiries(): Promise<Inquiry[]>;
  createInquiry(inquiry: InsertInquiry): Promise<Inquiry>;
  updateInquiryStatus(id: string, status: string): Promise<Inquiry>;
  deleteInquiry(id: string): Promise<void>;

  // Bot Settings
  getBotSettings(): Promise<BotSetting[]>;
  getBotSetting(key: string): Promise<BotSetting | undefined>;
  createBotSetting(setting: InsertBotSetting): Promise<BotSetting>;
  updateBotSetting(key: string, value: string): Promise<BotSetting>;

  // Bot Statistics
  getBotStatistics(): Promise<BotStatistics | undefined>;
  initializeStats(): Promise<BotStatistics>;
  incrementMessageCount(): Promise<void>;
  incrementOrderCount(): Promise<void>;
  addToRevenue(amount: number): Promise<void>;

  // Product Ratings
  rateProduct(userId: string, productId: string, rating: number): Promise<ProductRating>;
  getProductRatings(days?: string): Promise<any[]>;

  // Delivery Methods
  getDeliveryMethods(): Promise<DeliveryMethod[]>;
  getActiveDeliveryMethods(): Promise<DeliveryMethod[]>;
  createDeliveryMethod(method: InsertDeliveryMethod): Promise<DeliveryMethod>;
  updateDeliveryMethod(id: string, method: Partial<InsertDeliveryMethod>): Promise<DeliveryMethod>;
  deleteDeliveryMethod(id: string): Promise<void>;

  // Dashboard Statistics
  getDashboardStats(): Promise<{
    totalUsers: number;
    totalOrders: number;
    totalRevenue: number;
    messagesCount: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // Categories implementation
  async getCategories(): Promise<Category[]> {
    return db.select().from(categories).orderBy(desc(categories.createdAt));
  }

  async createCategory(category: InsertCategory): Promise<Category> {
    const [created] = await db.insert(categories).values(category).returning();
    return created;
  }

  async updateCategory(id: string, category: Partial<InsertCategory>): Promise<Category> {
    const [updated] = await db
      .update(categories)
      .set({ ...category, updatedAt: new Date() })
      .where(eq(categories.id, id))
      .returning();
    return updated;
  }

  async deleteCategory(id: string): Promise<void> {
    await db.delete(categories).where(eq(categories.id, id));
  }

  // Products implementation
  async getProducts(): Promise<Product[]> {
    return db.select().from(products).orderBy(desc(products.createdAt));
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product;
  }

  async getProductsByCategory(categoryId: string): Promise<Product[]> {
    return db
      .select()
      .from(products)
      .where(and(eq(products.categoryId, categoryId), eq(products.isActive, true)))
      .orderBy(desc(products.createdAt));
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const [created] = await db.insert(products).values(product).returning();
    return created;
  }

  async updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product> {
    const [updated] = await db
      .update(products)
      .set({ ...product, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return updated;
  }

  async deleteProduct(id: string): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  }

  async getProductPriceForQuantity(productId: string, quantity: number): Promise<string | null> {
    const [tier] = await db
      .select()
      .from(productPricingTiers)
      .where(
        and(
          eq(productPricingTiers.productId, productId),
          lte(productPricingTiers.minQuantity, quantity),
          sql`(${productPricingTiers.maxQuantity} IS NULL OR ${productPricingTiers.maxQuantity} >= ${quantity})`
        )
      )
      .orderBy(desc(productPricingTiers.minQuantity))
      .limit(1);
    
    return tier?.price || null;
  }

  // Cart implementation
  async getCart(userId: string): Promise<CartItem[]> {
    return db
      .select()
      .from(cartItems)
      .where(eq(cartItems.userId, userId))
      .orderBy(desc(cartItems.createdAt));
  }

  async addToCart(userId: string, productId: string, quantity: number): Promise<CartItem> {
    const existing = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));

    if (existing.length > 0) {
      return this.updateCartItem(userId, productId, existing[0].quantity + quantity);
    }

    const [created] = await db
      .insert(cartItems)
      .values({ userId, productId, quantity })
      .returning();
    return created;
  }

  async updateCartItem(userId: string, productId: string, quantity: number): Promise<CartItem> {
    const [updated] = await db
      .update(cartItems)
      .set({ quantity, updatedAt: new Date() })
      .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
      .returning();
    return updated;
  }

  async removeFromCart(userId: string, productId: string): Promise<void> {
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
  }

  async clearCart(userId: string): Promise<void> {
    await db.delete(cartItems).where(eq(cartItems.userId, userId));
  }

  // Wishlist implementation
  async getWishlist(userId: string): Promise<WishlistItem[]> {
    return db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, userId))
      .orderBy(desc(wishlistItems.createdAt));
  }

  async addToWishlist(userId: string, productId: string, quantity: number): Promise<WishlistItem> {
    const existing = await db
      .select()
      .from(wishlistItems)
      .where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId)));

    if (existing.length > 0) {
      const [updated] = await db
        .update(wishlistItems)
        .set({ quantity: existing[0].quantity + quantity })
        .where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId)))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(wishlistItems)
      .values({ userId, productId, quantity })
      .returning();
    return created;
  }

  async removeFromWishlist(userId: string, productId: string): Promise<void> {
    await db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId)));
  }

  // Orders implementation
  async createOrder(order: InsertOrder): Promise<Order> {
    const [created] = await db.insert(orders).values(order).returning();
    await this.incrementOrderCount();
    if (order.totalAmount) {
      await this.addToRevenue(parseFloat(order.totalAmount));
    }
    return created;
  }

  async getUserOrders(userId: string): Promise<Order[]> {
    return db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
  }

  async getAllOrders(): Promise<Order[]> {
    return db.select().from(orders).orderBy(desc(orders.createdAt));
  }

  async updateOrderStatus(id: string, status: string): Promise<Order> {
    const [updated] = await db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return updated;
  }

  // Order Items implementation
  async createOrderItem(orderItem: Omit<OrderItem, 'id' | 'createdAt'>): Promise<OrderItem> {
    const [created] = await db.insert(orderItems).values(orderItem).returning();
    return created;
  }

  async getOrderItems(orderId: string): Promise<OrderItem[]> {
    return db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  // Inquiries implementation
  async getInquiries(): Promise<Inquiry[]> {
    return db.select().from(inquiries).orderBy(desc(inquiries.createdAt));
  }

  async createInquiry(inquiry: InsertInquiry): Promise<Inquiry> {
    const [created] = await db.insert(inquiries).values(inquiry).returning();
    return created;
  }

  async updateInquiryStatus(id: string, status: string): Promise<Inquiry> {
    const [updated] = await db
      .update(inquiries)
      .set({ status, updatedAt: new Date() })
      .where(eq(inquiries.id, id))
      .returning();
    return updated;
  }

  async deleteInquiry(id: string): Promise<void> {
    await db.delete(inquiries).where(eq(inquiries.id, id));
  }

  // Bot Settings implementation
  async getBotSettings(): Promise<BotSetting[]> {
    return db.select().from(botSettings).orderBy(botSettings.key);
  }

  async getBotSetting(key: string): Promise<BotSetting | undefined> {
    const [setting] = await db.select().from(botSettings).where(eq(botSettings.key, key));
    return setting;
  }

  async createBotSetting(setting: InsertBotSetting): Promise<BotSetting> {
    const [created] = await db.insert(botSettings).values(setting).returning();
    return created;
  }

  async updateBotSetting(key: string, value: string): Promise<BotSetting> {
    const existing = await this.getBotSetting(key);
    if (existing) {
      const [updated] = await db
        .update(botSettings)
        .set({ value, updatedAt: new Date() })
        .where(eq(botSettings.key, key))
        .returning();
      return updated;
    } else {
      return this.createBotSetting({ key, value });
    }
  }

  // Bot Statistics implementation
  async getBotStatistics(): Promise<BotStatistics | undefined> {
    const [stats] = await db.select().from(botStatistics).orderBy(desc(botStatistics.createdAt));
    return stats;
  }

  async initializeStats(): Promise<BotStatistics> {
    const [created] = await db
      .insert(botStatistics)
      .values({
        totalUsers: 0,
        totalOrders: 0,
        totalRevenue: "0",
        messagesCount: 0,
      })
      .returning();
    return created;
  }

  async incrementMessageCount(): Promise<void> {
    const stats = await this.getBotStatistics();
    if (stats) {
      await db
        .update(botStatistics)
        .set({
          messagesCount: stats.messagesCount + 1,
          updatedAt: new Date(),
        })
        .where(eq(botStatistics.id, stats.id));
    } else {
      await this.initializeStats();
    }
  }

  async incrementOrderCount(): Promise<void> {
    const stats = await this.getBotStatistics();
    if (stats) {
      await db
        .update(botStatistics)
        .set({
          totalOrders: stats.totalOrders + 1,
          updatedAt: new Date(),
        })
        .where(eq(botStatistics.id, stats.id));
    }
  }

  async addToRevenue(amount: number): Promise<void> {
    const stats = await this.getBotStatistics();
    if (stats) {
      const currentRevenue = parseFloat(stats.totalRevenue || "0");
      const newRevenue = currentRevenue + amount;
      await db
        .update(botStatistics)
        .set({
          totalRevenue: newRevenue.toString(),
          updatedAt: new Date(),
        })
        .where(eq(botStatistics.id, stats.id));
    }
  }

  // Product Ratings implementation
  async rateProduct(userId: string, productId: string, rating: number): Promise<ProductRating> {
    const existing = await db
      .select()
      .from(productRatings)
      .where(and(eq(productRatings.userId, userId), eq(productRatings.productId, productId)));

    if (existing.length > 0) {
      const [updated] = await db
        .update(productRatings)
        .set({ rating })
        .where(and(eq(productRatings.userId, userId), eq(productRatings.productId, productId)))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(productRatings)
      .values({ userId, productId, rating })
      .returning();
    return created;
  }

  async getProductRatings(days: string = "7"): Promise<any[]> {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days));

    const ratings = await db
      .select({
        productId: productRatings.productId,
        productName: products.name,
        averageRating: sql<number>`AVG(${productRatings.rating})`,
        totalRatings: sql<number>`COUNT(${productRatings.rating})`,
        rating1: sql<number>`COUNT(CASE WHEN ${productRatings.rating} = 1 THEN 1 END)`,
        rating2: sql<number>`COUNT(CASE WHEN ${productRatings.rating} = 2 THEN 1 END)`,
        rating3: sql<number>`COUNT(CASE WHEN ${productRatings.rating} = 3 THEN 1 END)`,
        rating4: sql<number>`COUNT(CASE WHEN ${productRatings.rating} = 4 THEN 1 END)`,
        rating5: sql<number>`COUNT(CASE WHEN ${productRatings.rating} = 5 THEN 1 END)`,
      })
      .from(productRatings)
      .leftJoin(products, eq(productRatings.productId, products.id))
      .where(gte(productRatings.createdAt, daysAgo))
      .groupBy(productRatings.productId, products.name)
      .orderBy(sql`AVG(${productRatings.rating}) DESC`);

    return ratings.map(rating => ({
      ...rating,
      ratingCounts: {
        1: rating.rating1,
        2: rating.rating2,
        3: rating.rating3,
        4: rating.rating4,
        5: rating.rating5,
      }
    }));
  }

  // Delivery Methods implementation
  async getDeliveryMethods(): Promise<DeliveryMethod[]> {
    return db.select().from(deliveryMethods).orderBy(deliveryMethods.name);
  }

  async getActiveDeliveryMethods(): Promise<DeliveryMethod[]> {
    return db
      .select()
      .from(deliveryMethods)
      .where(eq(deliveryMethods.isActive, true))
      .orderBy(deliveryMethods.name);
  }

  async createDeliveryMethod(method: InsertDeliveryMethod): Promise<DeliveryMethod> {
    const [created] = await db.insert(deliveryMethods).values(method).returning();
    return created;
  }

  async updateDeliveryMethod(id: string, method: Partial<InsertDeliveryMethod>): Promise<DeliveryMethod> {
    const [updated] = await db
      .update(deliveryMethods)
      .set({ ...method, updatedAt: new Date() })
      .where(eq(deliveryMethods.id, id))
      .returning();
    return updated;
  }

  async deleteDeliveryMethod(id: string): Promise<void> {
    await db.delete(deliveryMethods).where(eq(deliveryMethods.id, id));
  }

  // Dashboard Statistics implementation
  async getDashboardStats(): Promise<{
    totalUsers: number;
    totalOrders: number;
    totalRevenue: number;
    messagesCount: number;
  }> {
    const stats = await this.getBotStatistics();
    if (!stats) {
      await this.initializeStats();
      return { totalUsers: 0, totalOrders: 0, totalRevenue: 0, messagesCount: 0 };
    }

    // Calculate unique users from orders
    const uniqueUsersResult = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${orders.userId})` })
      .from(orders);
    
    const totalUsers = uniqueUsersResult[0]?.count || 0;

    return {
      totalUsers,
      totalOrders: stats.totalOrders,
      totalRevenue: parseFloat(stats.totalRevenue || "0"),
      messagesCount: stats.messagesCount,
    };
  }
}

export const storage = new DatabaseStorage();