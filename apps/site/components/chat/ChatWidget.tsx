"use client";

/**
 * Keyword-matching support widget.
 *
 * It is not AI and does not pretend to be. Store facts — the free-delivery
 * threshold, accepted payment methods — come from `/config/`, because this
 * once quoted a ₦200,000 threshold against a configured ₦80,000 and offered
 * PayPal, which was never a payment method here.
 *
 * It also pretended to be a person: "Online • Typically replies instantly",
 * and a typing indicator held for a random one to two seconds before each
 * answer. The owner chose to keep the answers and make the widget honest
 * (Phase 4, 2026-12-07), so it now says its answers are automatic, answers at
 * once, and always shows how to reach a person. Answers state only what the
 * store has said: no product list, delivery times, review times or discount
 * thresholds of its own.
 */
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { inCustomerArea } from "@/components/layout/chrome";
import { X, Send, Bot, User as UserIcon } from "lucide-react";
import { BrandLeaf, cx } from "@kuyash/ui";
import { useAuth } from "@kuyash/auth/AuthContext";
import { getStoreConfig } from "@kuyash/api/cart";
import type { StoreConfig } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";
import { telHref } from "@kuyash/site-kit/lib/contact";
import { useAddBar } from "@/lib/store/useAddBar";
import { useCartDrawer } from "@/lib/store/useCartDrawer";

import { useModalOpen } from "./useModalOpen";

interface Message {
  id: string;
  text: string;
  sender: "user" | "bot";
  timestamp: Date;
}

/**
 * Where this must not appear.
 *
 * It is a `fixed bottom-4 right-4 z-50` button mounted once in
 * `ClientProviders`, so it sits over every page in the application — including
 * the ones it has no business being on.
 *
 * That is not only untidy. It overlays the rightmost column of every
 * back-office table, which is where the row actions live, and on the driver's
 * screen it covers the "Couldn't deliver" button — at a gate, on a phone, in
 * the rain. The end-to-end suite found it by being unable to click a status
 * dropdown for forty-five seconds.
 *
 * It is a customer sales bot besides. Staff and drivers have nobody to ask.
 */
const HIDDEN_ON = ["/admin", "/driver"];

/**
 * Floating support widget, on customer-facing pages only.
 */
export function ChatWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      text: "Hello! These are automatic answers to common questions. For anything else, contact a person using the links below.",
      sender: "bot",
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const { user } = useAuth();

  // Out of the way while the cart drawer or any modal is open: the launcher
  // sat on top of the drawer's Checkout button (D-17). The conversation is
  // kept; it comes back when the drawer or dialog closes.
  const cartOpen = useCartDrawer((state) => state.isOpen);
  const modalOpen = useModalOpen();
  const addBarShown = useAddBar((state) => state.shown);

  // The widget used to quote a ₦200,000 free-shipping threshold, PayPal as a
  // payment method and a flat ₦15,000 delivery fee — none of which were true.
  // Store facts come from /config/ now, so the bot and the checkout cannot
  // disagree about the same number.
  const [config, setConfig] = useState<StoreConfig | null>(null);
  useEffect(() => {
    void getStoreConfig().then(setConfig, () => setConfig(null));
  }, []);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;

    const userName = user?.full_name?.split(" ")[0] || "Customer";

    // Add user message
    const userMessage: Message = {
      id: `user_${Date.now()}`,
      text: inputMessage,
      sender: "user",
      timestamp: new Date(),
    };

    // Answered at once: nobody is typing, so nothing pretends to.
    const botMessage: Message = {
      id: `bot_${Date.now()}`,
      text: generateBotResponse(inputMessage, userName, config),
      sender: "bot",
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage, botMessage]);
    setInputMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // After every hook, never before: a conditional return above them changes
  // the hook order between renders, which React refuses at runtime.
  if (HIDDEN_ON.some((prefix) => pathname.startsWith(prefix))) return null;
  if (cartOpen || modalOpen) return null;

  return (
    <>
      {/* Chat Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className={cx(
            "group fixed right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white shadow-xl transition-colors duration-300 hover:bg-primary sm:right-6 sm:h-auto sm:min-h-11 sm:w-auto sm:gap-2.5 sm:py-3 sm:pl-4 sm:pr-5",
            // The customer area's phone tab bar sits at the foot of the
            // screen below the large breakpoint; clear it there, and on the
            // market also the cart bar above it. A product page pins its
            // "Add" bar to the foot of a phone's screen (A4 UX-2).
            addBarShown
              ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6"
              : pathname === "/shop"
              ? "bottom-44 lg:bottom-6"
              : inCustomerArea(pathname)
                ? "bottom-28 lg:bottom-6"
                : "bottom-4 sm:bottom-6",
          )}
        >
          {/*
            On a phone the pill covered product names and prices at the
            bottom of the screen (A3 §8), so it is a round button there and
            the words are for screen readers; they still name the button.
          */}
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary transition-colors duration-300 group-hover:bg-white/20">
            <BrandLeaf className="h-3.5 w-3.5 text-white" />
          </span>
          <span className="sr-only font-sans text-sm font-semibold sm:not-sr-only">Chat with us</span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-6 z-50 w-auto sm:w-96 h-[calc(100vh-2rem)] sm:h-[600px] max-h-[700px] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-border">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary to-secondary text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold">Kuyash Integrated Farm Support</h3>
                <p className="text-xs text-white/80">Automatic answers · not a person</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white transition-colors p-2 -m-2"
              aria-label="Close chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-canvas">
            {messages.map((message) => (
              <div
                key={message.id}
                data-testid={message.sender === "bot" ? "bot-message" : undefined}
                className={`flex gap-2 ${
                  message.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.sender === "bot" && (
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                    message.sender === "user"
                      ? "bg-primary text-white rounded-br-sm"
                      : "bg-white text-ink rounded-bl-sm shadow-sm"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                  <p
                    className={`text-xs mt-1 ${
                      message.sender === "user" ? "text-white/70" : "text-body"
                    }`}
                  >
                    {message.timestamp.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {message.sender === "user" && (
                  <div className="w-8 h-8 bg-border rounded-full flex items-center justify-center flex-shrink-0">
                    <UserIcon className="w-5 h-5 text-body" />
                  </div>
                )}
              </div>
            ))}

            <div ref={messagesEndRef} />
          </div>

          {/* A person, always one tap away. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border bg-white px-4 py-2 text-xs text-body">
            <span>Need a person?</span>
            <Link href="/contact" className="font-semibold text-primary underline underline-offset-2">
              Contact us
            </Link>
            {config?.support_phone && (
              <a href={telHref(config.support_phone) ?? undefined}
                className="font-semibold text-primary underline underline-offset-2">
                {config.support_phone}
              </a>
            )}
          </div>

          {/* Quick Actions */}
          <div className="px-4 py-2 bg-white border-t border-border">
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {quickActions.map((action) => (
                <button
                  key={action.id}
                  onClick={() => setInputMessage(action.text)}
                  className="flex-shrink-0 px-3 py-1.5 text-xs bg-canvas hover:bg-border text-ink rounded-full transition-colors"
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input */}
          <div className="p-4 bg-white border-t border-border">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask us anything, e.g. Do you deliver to Enugu?"
                className="flex-1 px-4 py-2 border border-control rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim()}
                className="bg-primary text-white rounded-full p-2 hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Quick action buttons for common queries
 */
const quickActions = [
  { id: 1, label: "Order status", text: "What's my order status?" },
  { id: 2, label: "Product info", text: "Tell me about your products" },
  { id: 3, label: "Wholesale", text: "How do I apply for wholesale?" },
  { id: 4, label: "Shipping", text: "What are your shipping options?" },
];

/**
 * Generate contextual bot responses based on user input
 */
function generateBotResponse(
  userInput: string,
  userName: string,
  config: StoreConfig | null,
): string {
  const input = userInput.toLowerCase();

  // Order status queries
  if (input.includes("order") && (input.includes("status") || input.includes("track"))) {
    return `Hi ${userName}! Signed-in customers can see each order's status on the Orders page. Guest orders have their status page linked from the confirmation email. For help with a specific order, contact us with your order number.`;
  }

  // Product queries
  if (input.includes("product") || input.includes("vegetable") || input.includes("fruit") || input.includes("dairy")) {
    // No list of our own: it named strawberries, apples and organic cheese,
    // none of which the farm sells. The shop is the list.
    return `Everything we have for sale, with today's prices and stock, is in the shop. Browse it by category from the Shop menu.`;
  }

  // Wholesale queries
  if (input.includes("wholesale") || input.includes("bulk")) {
    return `We offer wholesale pricing to approved business customers. Bulk price breaks apply automatically once your account is approved.\n\nTo apply, head to /become-wholesaler (or /become-distributor if you supply retailers). You'll need an account, since approval upgrades your account's pricing. We'll email you when your application has been reviewed.`;
  }

  // Shipping queries
  if (input.includes("ship") || input.includes("delivery") || input.includes("deliver")) {
    {
      const threshold = config
        ? formatPrice(Number(config.free_shipping_threshold))
        : null;
      return `Our shipping details:\n\n${
        threshold ? `📦 Free delivery on orders over ${threshold}\n` : ""
      }🚚 Delivery is calculated at checkout from your address\n\nYou'll see the exact delivery cost before you pay. For delivery times to your area, contact us.`;
    }
  }

  // Payment queries
  if (input.includes("payment") || input.includes("pay")) {
    return `We accept:\n\n💳 Cards, bank transfer and USSD — securely through Paystack${
      config && !config.cod_enabled ? "" : "\n💵 Cash on delivery"
    }\n\nWe never see or store your card details — Paystack handles that side entirely. Choose your method at checkout.`;
  }

  // Price queries
  if (input.includes("price") || input.includes("cost") || input.includes("expensive")) {
    return `Prices are on each product in the shop, in Nigerian Naira (₦). Approved wholesale customers get bulk price breaks, shown on the product.`;
  }

  // Account queries
  if (input.includes("account") || input.includes("profile") || input.includes("login")) {
    return `You can manage your profile and see your orders from the account menu (top-right corner). Forgot your password? Use "Forgot password?" on the sign-in page.`;
  }

  // Greeting
  if (input.includes("hello") || input.includes("hi") || input.includes("hey")) {
    return `Hello ${userName}! 👋 Welcome to Kuyash Integrated Farm. How can I assist you today? I can help with:\n\n• Product information\n• Order tracking\n• Wholesale applications\n• Shipping & delivery\n• Payment options\n\nWhat would you like to know?`;
  }

  // Thank you
  if (input.includes("thank")) {
    return `You're welcome, ${userName}! Have a great day.`;
  }

  // Contact
  //
  // From `/config/`, like every other store fact this bot quotes. It used to
  // recite a hardcoded address, a "+234 800 KUYASH" vanity number and
  // "Mon-Sat, 8AM-6PM WAT" — a third set of contact details, agreeing with
  // neither the footer nor the back office, and reachable by nobody. Same
  // failure as the threshold this file already documents: the bot quoted
  // N200,000 against a configured N80,000 because it held its own copy.
  if (input.includes("contact") || input.includes("phone") || input.includes("email")) {
    const lines = [
      config?.support_email && `\u{1F4E7} Email: ${config.support_email}`,
      config?.support_phone && `\u{1F4F1} Phone: ${config.support_phone}`,
      config?.opening_hours && `\u{23F0} Hours: ${config.opening_hours}`,
      config?.address && `\u{1F4CD} ${config.address}`,
    ].filter(Boolean);

    // An outage must not make the bot invent details. Saying it cannot reach
    // them is honest; quoting a number nobody answers is not.
    if (lines.length === 0) {
      return `I can't load our contact details right now, ${userName}. The contact page has them.`;
    }

    return `You can reach us through:\n\n${lines.join("\n")}`;
  }

  // Anything the script does not recognise goes to a person. A refund
  // complaint used to get a generic menu.
  const phone = config?.support_phone ? ` or call ${config.support_phone}` : "";
  return `Sorry, ${userName}, I only have automatic answers about products, orders, wholesale, delivery and payment. For anything else, please use the contact page${phone} and a person will get back to you.`;
}
