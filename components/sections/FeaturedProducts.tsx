"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShoppingBasket } from "lucide-react";
import { ease as EASE } from "@/lib/tokens";
import { Container } from "@/components/ui";
import type { Product } from "@/lib/api/types";
import { formatPrice } from "@/lib/utils";

/**
 * Products come from the API, passed in by the server-rendered home page.
 *
 * DESIGN's version hardcoded four products with invented prices and "Best
 * Seller" badges. A price the server did not compute is a price the customer
 * may be charged differently, so the cards now show the catalogue's own
 * `unit_price` and link to the real product page. There is no badge: the API
 * has no notion of a best seller, and the contract forbids inventing one.
 */
export function FeaturedProducts({ products }: { products: Product[] }) {
  // An unreachable API or an empty catalogue: show nothing rather than an
  // empty grid under a "Fresh from the farm" heading.
  if (products.length === 0) return null;

  return (
    <section className="bg-white py-20 overflow-hidden">
      <Container>

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5 }}
          >
            <p className="text-caption font-mono uppercase tracking-[0.25em] text-brand mb-3">
              From Our Farm
            </p>
            <h2
              className="font-serif font-bold text-dark leading-[1.08]"
              style={{ fontSize: "clamp(1.8rem, 3vw, 2.8rem)" }}
            >
              Fresh from the farm.<br />Delivered to your door.
            </h2>
            <p className="mt-3 font-sans text-sm text-body max-w-sm leading-relaxed">
              Everything we sell comes directly from our land — no middlemen, no compromise on quality.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Link
              href="/categories"
              className="inline-flex items-center gap-2 border border-brand-border text-brand font-semibold text-sm px-5 py-2.5 rounded-full hover:bg-brand hover:text-white hover:border-brand transition-all duration-200 shrink-0"
            >
              Shop All Products <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>

        {/* Product grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {products.map((product, i) => (
            <motion.div
              key={product.slug}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
            >
              <Link
                href={`/shop/${product.category_slug}/${product.slug}`}
                className="group flex flex-col bg-cream border border-border hover:border-brand-border hover:shadow-xl rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1 h-full"
              >
                {/* Image */}
                <div className="relative h-52 overflow-hidden shrink-0">
                  {product.primary_image ? (
                    <Image
                      src={product.primary_image}
                      alt={product.name}
                      fill
                      sizes="(max-width:640px) 100vw,(max-width:1024px) 50vw,25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-brand-bg font-sans text-sm text-subtle">
                      No photograph yet
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex flex-col flex-1 p-5">
                  <p className="text-caption font-mono uppercase tracking-[0.2em] text-muted mb-1">
                    {product.category_name}
                  </p>
                  <h3 className="font-serif font-bold text-dark text-base leading-snug mb-3 group-hover:text-brand transition-colors duration-200">
                    {product.name}
                  </h3>

                  <div className="mt-auto flex items-center justify-between pt-3 border-t border-border">
                    <div>
                      <p className="font-serif font-bold text-dark text-lg leading-none">
                        {formatPrice(product.unit_price)}
                      </p>
                      <p className="text-caption text-subtle font-sans mt-0.5">{product.unit}</p>
                    </div>
                    <div className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-brand-bg border border-brand-border flex items-center justify-center group-hover:bg-brand group-hover:border-brand transition-all duration-300">
                      <ShoppingBasket className="w-4 h-4 text-brand group-hover:text-white transition-colors duration-300" />
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

      </Container>
    </section>
  );
}
