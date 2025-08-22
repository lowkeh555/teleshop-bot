import TelegramBot from "node-telegram-bot-api";
import { storage } from "./storage";

interface BotStatus {
  status: 'online' | 'offline' | 'error';
  ready: Record<string, any>;
  mode: 'polling' | 'webhook';
}

class TeleShopBot {
  private bot: TelegramBot | null = null;
  private userSessions: Map<string, any> = new Map();
  private status: BotStatus = { status: 'offline', ready: {}, mode: 'polling' };

  async initialize(token: string) {
    try {
      console.log('Initializing TeleShop Bot...');
      
      if (this.bot) {
        await this.shutdown();
      }

      // Initialize bot with polling in development
      const usePolling = process.env.NODE_ENV !== 'production';
      this.bot = new TelegramBot(token, { 
        polling: usePolling,
        request: {
          agentOptions: {
            keepAlive: true,
            family: 4
          }
        }
      });

      this.status = { 
        status: 'online', 
        ready: { initialized: true }, 
        mode: usePolling ? 'polling' : 'webhook' 
      };

      // Initialize default settings
      await this.initializeDefaultSettings();

      // Setup message handlers
      this.setupHandlers();

      console.log(`TeleShop Bot initialized with ${usePolling ? 'polling' : 'webhook'}`);
    } catch (error) {
      console.error('Failed to initialize bot:', error);
      this.status = { status: 'error', ready: {}, mode: 'polling' };
      throw error;
    }
  }

  private async initializeDefaultSettings() {
    try {
      const defaultSettings = [
        { key: 'bot_name', value: 'TeleShop Bot' },
        { key: 'welcome_message', value: '🛍️ Welcome to TeleShop Bot!\n\nYour one-stop shop for amazing products. Browse our catalog and start shopping today!' },
        { key: 'help_message', value: 'ℹ️ Need help?\n\n🏪 /products - Browse our products\n🛒 /cart - View your cart\n❤️ /wishlist - View your wishlist\n📞 /contact - Contact support' },
        { key: 'contact_info', value: 'For support, please contact us at: support@teleshop.com' },
        { key: 'payment_methods', value: 'Credit Card, PayPal, Bank Transfer' },
        { key: 'operator_username', value: '@teleshop_admin' },
        { key: 'auto_vanish_enabled', value: 'true' },
        { key: 'auto_vanish_delay', value: '30' }
      ];

      for (const setting of defaultSettings) {
        const existing = await storage.getBotSetting(setting.key);
        if (!existing) {
          await storage.createBotSetting(setting);
        }
      }
    } catch (error) {
      console.error('Failed to initialize default settings:', error);
    }
  }

  private setupHandlers() {
    if (!this.bot) return;

    // Start command
    this.bot.onText(/\/start/, async (msg) => {
      await this.handleStart(msg);
    });

    // Help command
    this.bot.onText(/\/help/, async (msg) => {
      await this.handleHelp(msg);
    });

    // Products command
    this.bot.onText(/\/products/, async (msg) => {
      await this.handleProducts(msg);
    });

    // Cart command
    this.bot.onText(/\/cart/, async (msg) => {
      await this.handleCart(msg);
    });

    // Wishlist command
    this.bot.onText(/\/wishlist/, async (msg) => {
      await this.handleWishlist(msg);
    });

    // Contact command
    this.bot.onText(/\/contact/, async (msg) => {
      await this.handleContact(msg);
    });

    // Callback query handlers
    this.bot.on('callback_query', async (query) => {
      await this.handleCallbackQuery(query);
    });

    // Text message handlers
    this.bot.on('message', async (msg) => {
      if (!msg.text?.startsWith('/')) {
        await this.handleTextMessage(msg);
      }
    });

    // Error handling
    this.bot.on('error', (error) => {
      console.error('TeleShop Bot error:', error);
    });

    // Polling error handling
    this.bot.on('polling_error', (error) => {
      console.error('TeleShop Bot polling error:', error);
    });
  }

  private async handleStart(msg: any) {
    try {
      const chatId = msg.chat.id;
      await storage.incrementMessageCount();

      const welcomeSetting = await storage.getBotSetting('welcome_message');
      const welcomeMessage = welcomeSetting?.value || '🛍️ Welcome to TeleShop Bot!';

      const keyboard = {
        inline_keyboard: [
          [
            { text: '🏪 Browse Products', callback_data: 'browse_products' },
            { text: '🛒 My Cart', callback_data: 'view_cart' }
          ],
          [
            { text: '❤️ Wishlist', callback_data: 'view_wishlist' },
            { text: '📞 Contact Us', callback_data: 'contact_support' }
          ]
        ]
      };

      const sentMessage = await this.bot!.sendMessage(chatId, welcomeMessage, {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle start error:', error);
    }
  }

  private async handleHelp(msg: any) {
    try {
      const chatId = msg.chat.id;
      await storage.incrementMessageCount();

      const helpSetting = await storage.getBotSetting('help_message');
      const helpMessage = helpSetting?.value || 'ℹ️ Available commands:\n\n/products - Browse products\n/cart - View cart\n/wishlist - View wishlist\n/contact - Contact support';

      const sentMessage = await this.bot!.sendMessage(chatId, helpMessage);
      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle help error:', error);
    }
  }

  private async handleProducts(msg: any) {
    try {
      const chatId = msg.chat.id;
      await storage.incrementMessageCount();

      const categories = await storage.getCategories();
      
      if (categories.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '🏪 No products available at the moment. Please check back later!');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      const keyboard = {
        inline_keyboard: categories.map(category => [
          { text: `📂 ${category.name}`, callback_data: `category_${category.id}` }
        ]).concat([[
          { text: '🔙 Back to Menu', callback_data: 'main_menu' }
        ]])
      };

      const sentMessage = await this.bot!.sendMessage(chatId, '🏪 Product Categories:', {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle products error:', error);
    }
  }

  private async handleCart(msg: any) {
    try {
      const chatId = msg.chat.id;
      const userId = msg.from.id.toString();
      await storage.incrementMessageCount();

      const cartItems = await storage.getCart(userId);
      
      if (cartItems.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '🛒 Your cart is empty.\n\nBrowse our products and add items to your cart!', {
          reply_markup: {
            inline_keyboard: [[
              { text: '🏪 Browse Products', callback_data: 'browse_products' }
            ]]
          }
        });
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      let message = '🛒 Your Cart:\n\n';
      let totalAmount = 0;

      for (const item of cartItems) {
        const product = await storage.getProduct(item.productId);
        if (product) {
          const itemTotal = parseFloat(product.price) * item.quantity;
          totalAmount += itemTotal;
          message += `📦 ${product.name}\n`;
          message += `   Quantity: ${item.quantity}\n`;
          message += `   Price: $${product.price} each\n`;
          message += `   Subtotal: $${itemTotal.toFixed(2)}\n\n`;
        }
      }

      message += `💰 Total: $${totalAmount.toFixed(2)}`;

      const keyboard = {
        inline_keyboard: [
          [
            { text: '🛍️ Checkout', callback_data: 'checkout' },
            { text: '🗑️ Clear Cart', callback_data: 'clear_cart' }
          ],
          [
            { text: '🔙 Continue Shopping', callback_data: 'browse_products' }
          ]
        ]
      };

      const sentMessage = await this.bot!.sendMessage(chatId, message, {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle cart error:', error);
    }
  }

  private async handleWishlist(msg: any) {
    try {
      const chatId = msg.chat.id;
      const userId = msg.from.id.toString();
      await storage.incrementMessageCount();

      const wishlistItems = await storage.getWishlist(userId);
      
      if (wishlistItems.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '❤️ Your wishlist is empty.\n\nAdd products you love to your wishlist!', {
          reply_markup: {
            inline_keyboard: [[
              { text: '🏪 Browse Products', callback_data: 'browse_products' }
            ]]
          }
        });
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      let message = '❤️ Your Wishlist:\n\n';

      for (const item of wishlistItems) {
        const product = await storage.getProduct(item.productId);
        if (product) {
          message += `💝 ${product.name}\n`;
          message += `   Price: $${product.price}\n`;
          message += `   Stock: ${product.stock}\n\n`;
        }
      }

      const keyboard = {
        inline_keyboard: [
          [{ text: '🔙 Back to Menu', callback_data: 'main_menu' }]
        ]
      };

      const sentMessage = await this.bot!.sendMessage(chatId, message, {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle wishlist error:', error);
    }
  }

  private async handleContact(msg: any) {
    try {
      const chatId = msg.chat.id;
      await storage.incrementMessageCount();

      const contactSetting = await storage.getBotSetting('contact_info');
      const contactMessage = contactSetting?.value || '📞 Contact us at: support@teleshop.com';

      const sentMessage = await this.bot!.sendMessage(chatId, contactMessage, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '📝 Send Message', callback_data: 'send_inquiry' }],
            [{ text: '🔙 Back to Menu', callback_data: 'main_menu' }]
          ]
        }
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle contact error:', error);
    }
  }

  private async handleCallbackQuery(query: any) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      const data = query.data;

      await this.bot!.answerCallbackQuery(query.id);
      await storage.incrementMessageCount();

      if (data === 'main_menu') {
        await this.handleStart(query.message);
      } else if (data === 'browse_products') {
        await this.handleProducts(query.message);
      } else if (data === 'view_cart') {
        await this.handleCart(query.message);
      } else if (data === 'view_wishlist') {
        await this.handleWishlist(query.message);
      } else if (data === 'contact_support') {
        await this.handleContact(query.message);
      } else if (data.startsWith('category_')) {
        await this.handleCategoryProducts(query, data.replace('category_', ''));
      } else if (data.startsWith('product_')) {
        await this.handleProductDetails(query, data.replace('product_', ''));
      } else if (data.startsWith('add_to_cart_')) {
        await this.handleAddToCart(query, data.replace('add_to_cart_', ''));
      } else if (data.startsWith('add_to_wishlist_')) {
        await this.handleAddToWishlist(query, data.replace('add_to_wishlist_', ''));
      } else if (data === 'checkout') {
        await this.handleCheckout(query);
      } else if (data === 'clear_cart') {
        await this.handleClearCart(query);
      } else if (data === 'send_inquiry') {
        await this.handleSendInquiry(query);
      }
    } catch (error) {
      console.error('Handle callback query error:', error);
    }
  }

  private async handleCategoryProducts(query: any, categoryId: string) {
    try {
      const chatId = query.message.chat.id;
      const products = await storage.getProductsByCategory(categoryId);
      
      if (products.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '📦 No products available in this category.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      const keyboard = {
        inline_keyboard: products
          .filter(product => product.isActive && product.stock > 0)
          .map(product => [
            { text: `${product.name} - $${product.price}`, callback_data: `product_${product.id}` }
          ]).concat([[
            { text: '🔙 Back to Categories', callback_data: 'browse_products' }
          ]])
      };

      const sentMessage = await this.bot!.sendMessage(chatId, '📦 Available Products:', {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle category products error:', error);
    }
  }

  private async handleProductDetails(query: any, productId: string) {
    try {
      const chatId = query.message.chat.id;
      const product = await storage.getProduct(productId);
      
      if (!product) {
        const sentMessage = await this.bot!.sendMessage(chatId, '❌ Product not found.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      let message = `📦 ${product.name}\n\n`;
      if (product.description) {
        message += `${product.description}\n\n`;
      }
      message += `💰 Price: $${product.price}\n`;
      message += `📊 Stock: ${product.stock} available\n`;

      const keyboard = {
        inline_keyboard: [
          [
            { text: '🛒 Add to Cart', callback_data: `add_to_cart_${product.id}` },
            { text: '❤️ Add to Wishlist', callback_data: `add_to_wishlist_${product.id}` }
          ],
          [
            { text: '🔙 Back to Products', callback_data: `category_${product.categoryId}` }
          ]
        ]
      };

      const sentMessage = await this.bot!.sendMessage(chatId, message, {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle product details error:', error);
    }
  }

  private async handleAddToCart(query: any, productId: string) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      const product = await storage.getProduct(productId);
      
      if (!product || !product.isActive || product.stock <= 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '❌ Product is not available.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      await storage.addToCart(userId, productId, 1);
      const sentMessage = await this.bot!.sendMessage(chatId, `✅ ${product.name} added to cart!`, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🛒 View Cart', callback_data: 'view_cart' },
              { text: '🛍️ Continue Shopping', callback_data: 'browse_products' }
            ]
          ]
        }
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle add to cart error:', error);
    }
  }

  private async handleAddToWishlist(query: any, productId: string) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      const product = await storage.getProduct(productId);
      
      if (!product) {
        const sentMessage = await this.bot!.sendMessage(chatId, '❌ Product not found.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      await storage.addToWishlist(userId, productId, 1);
      const sentMessage = await this.bot!.sendMessage(chatId, `💝 ${product.name} added to wishlist!`, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '❤️ View Wishlist', callback_data: 'view_wishlist' },
              { text: '🛍️ Continue Shopping', callback_data: 'browse_products' }
            ]
          ]
        }
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle add to wishlist error:', error);
    }
  }

  private async handleCheckout(query: any) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      
      const cartItems = await storage.getCart(userId);
      if (cartItems.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '🛒 Your cart is empty.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      // Store checkout session
      this.userSessions.set(userId, {
        type: 'checkout',
        step: 'delivery_method',
        cartItems
      });

      const deliveryMethods = await storage.getActiveDeliveryMethods();
      
      if (deliveryMethods.length === 0) {
        const sentMessage = await this.bot!.sendMessage(chatId, '❌ No delivery methods available. Please contact support.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
        return;
      }

      const keyboard = {
        inline_keyboard: deliveryMethods.map(method => [
          { text: `${method.name} - $${method.price}`, callback_data: `delivery_${method.id}` }
        ]).concat([[
          { text: '🔙 Back to Cart', callback_data: 'view_cart' }
        ]])
      };

      const sentMessage = await this.bot!.sendMessage(chatId, '🚚 Choose delivery method:', {
        reply_markup: keyboard
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle checkout error:', error);
    }
  }

  private async handleClearCart(query: any) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      
      await storage.clearCart(userId);
      const sentMessage = await this.bot!.sendMessage(chatId, '🗑️ Cart cleared successfully!', {
        reply_markup: {
          inline_keyboard: [[
            { text: '🏪 Browse Products', callback_data: 'browse_products' }
          ]]
        }
      });

      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle clear cart error:', error);
    }
  }

  private async handleSendInquiry(query: any) {
    try {
      const chatId = query.message.chat.id;
      const userId = query.from.id.toString();
      
      this.userSessions.set(userId, {
        type: 'inquiry',
        step: 'message'
      });

      const sentMessage = await this.bot!.sendMessage(chatId, '📝 Please type your message/inquiry:');
      await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
    } catch (error) {
      console.error('Handle send inquiry error:', error);
    }
  }

  private async handleTextMessage(msg: any) {
    try {
      const chatId = msg.chat.id;
      const userId = msg.from.id.toString();
      const text = msg.text;

      const session = this.userSessions.get(userId);
      
      if (session?.type === 'inquiry' && session.step === 'message') {
        await storage.createInquiry({
          telegramUserId: userId,
          customerName: msg.from.first_name || 'Unknown',
          contactInfo: msg.from.username || 'N/A',
          message: text
        });

        this.userSessions.delete(userId);
        
        const sentMessage = await this.bot!.sendMessage(chatId, '✅ Your inquiry has been sent! We will get back to you soon.', {
          reply_markup: {
            inline_keyboard: [[
              { text: '🔙 Back to Menu', callback_data: 'main_menu' }
            ]]
          }
        });

        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
      } else {
        // Default response for unhandled messages
        const sentMessage = await this.bot!.sendMessage(chatId, '🤖 I understand you have a message. Use /start to see available options or /help for assistance.');
        await this.scheduleMessageDeletion(chatId, sentMessage.message_id);
      }
    } catch (error) {
      console.error('Handle text message error:', error);
    }
  }

  private async scheduleMessageDeletion(chatId: number, messageId: number) {
    try {
      const autoVanishSetting = await storage.getBotSetting('auto_vanish_enabled');
      const delaySetting = await storage.getBotSetting('auto_vanish_delay');
      
      if (autoVanishSetting?.value === 'true') {
        const delay = parseInt(delaySetting?.value || '30') * 1000;
        setTimeout(async () => {
          try {
            await this.bot?.deleteMessage(chatId, messageId);
          } catch (error) {
            // Ignore deletion errors (message might be already deleted)
          }
        }, delay);
      }
    } catch (error) {
      // Ignore auto-vanish errors
    }
  }

  async broadcastMessage(message: string, imageUrl?: string) {
    try {
      if (!this.bot) {
        throw new Error('Bot not initialized');
      }

      const orders = await storage.getAllOrders();
      const userIds = new Set(orders.map(order => order.userId));
      
      let successCount = 0;
      let errorCount = 0;

      for (const userId of userIds) {
        try {
          if (imageUrl) {
            await this.bot.sendPhoto(parseInt(userId), imageUrl, {
              caption: message
            });
          } else {
            await this.bot.sendMessage(parseInt(userId), message);
          }
          successCount++;
        } catch (error) {
          console.error(`Failed to send message to user ${userId}:`, error);
          errorCount++;
        }
      }

      return {
        success: true,
        sent: successCount,
        failed: errorCount,
        total: userIds.size
      };
    } catch (error) {
      console.error('Broadcast error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  getStatus(): BotStatus {
    return this.status;
  }

  async shutdown() {
    try {
      if (this.bot) {
        await this.bot.stopPolling();
        this.bot = null;
      }
      this.status = { status: 'offline', ready: {}, mode: 'polling' };
      console.log('TeleShop Bot shutdown complete');
    } catch (error) {
      console.error('Bot shutdown error:', error);
    }
  }
}

export const teleShopBot = new TeleShopBot();