import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { AcademyClassDetail } from "@kuyash/api/academy";
import type { ProductDetail, StoreConfig } from "@kuyash/api/types";
import { StructuredData } from "@/components/StructuredData";
import type { BlogPost } from "@/lib/api/blog";
import { articleData, classData, farmData, productData } from "@/lib/structured-data";

/**
 * What a search engine is told about a page (A4 FSEC-11): the price and stock
 * of a product, the date and place of a class, who wrote an article. Only
 * what the page itself says, and nothing where the farm has not said it.
 */
const product = {
  name: "Bananas", slug: "bananas", sku: "FR-1", category_slug: "fruits", description: "Sweet.", long_description: "",
  unit_price: "1500.00", available_stock: 4, primary_image: "https://api.example/bananas.webp",
} as ProductDetail;
const cls = {
  title: "Poultry basics", slug: "poultry", description: "Birds.", scheduled_date: "2027-01-10T09:00:00Z",
  location: "Uke Karu", format: "IN_PERSON", price: "5000.00", image: "/images/hens.webp", is_full: false,
  is_open_for_registration: true, instructor_name: "Ada",
} as AcademyClassDetail;
const post = {
  title: "Raising broilers", slug: "broilers", excerpt: "Chicks.", published_at: "2026-08-18T10:00:00Z", author_name: "Ada", cover_image: null,
} as BlogPost;

describe("a product", () => {
  it("has the price a visitor pays and whether it can be bought", () => {
    expect(productData(product)).toMatchObject({
      "@type": "Product",
      name: "Bananas",
      image: "https://api.example/bananas.webp",
      offers: {
        price: "1500.00",
        priceCurrency: "NGN",
        availability: "https://schema.org/InStock",
        url: "https://kuyashfarm.com/shop/fruits/bananas",
      },
    });
  });

  it("is out of stock when none is left, and claims no picture it lacks", () => {
    const data = productData({ ...product, available_stock: 0, primary_image: null });
    expect(data.offers.availability).toBe("https://schema.org/OutOfStock");
    expect(JSON.parse(JSON.stringify(data))).not.toHaveProperty("image");
  });
});

describe("a class", () => {
  it("has its date, place and price", () => {
    expect(classData(cls)).toMatchObject({
      "@type": "EducationEvent",
      name: "Poultry basics",
      startDate: "2027-01-10T09:00:00Z",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: "Uke Karu" },
      image: "https://kuyashfarm.com/images/hens.webp",
      offers: { price: "5000.00", priceCurrency: "NGN", availability: "https://schema.org/InStock" },
    });
  });

  it.each([{ is_full: true }, { is_open_for_registration: false }])("cannot be booked when %o", (change) => {
    expect(classData({ ...cls, ...change }).offers.availability).toBe("https://schema.org/SoldOut");
  });

  it("online is not at a place", () => {
    expect(classData({ ...cls, format: "ONLINE" })).toMatchObject({
      eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
      location: { "@type": "VirtualLocation", url: "https://kuyashfarm.com/academy/classes/poultry" },
    });
  });
});

it("an article has its author and date", () => {
  expect(articleData(post)).toMatchObject({
    "@type": "BlogPosting",
    headline: "Raising broilers",
    datePublished: "2026-08-18T10:00:00Z",
    author: { "@type": "Person", name: "Ada" },
  });
});

it("the farm gives the contact details that are set, and no others", () => {
  const config = { support_phone: "+234 1", support_email: "", address: "Uke Karu", map_url: "" } as StoreConfig;
  const data = JSON.parse(JSON.stringify(farmData(config)));

  expect(data).toMatchObject({ "@type": "LocalBusiness", telephone: "+234 1", address: "Uke Karu" });
  expect(data).not.toHaveProperty("email");
  expect(data).not.toHaveProperty("hasMap");
  expect(JSON.parse(JSON.stringify(farmData(null)))).toMatchObject({ name: "Kuyash Integrated Farm" });
});

it("text from the back office cannot end the script it is written in", () => {
  const nasty = `</script><script>alert(1)</script><!-- "quoted" & 'more'`;
  const html = renderToStaticMarkup(<StructuredData data={productData({ ...product, name: nasty })} />);

  expect(html.match(/<\/?script/g)).toEqual(["<script", "</script"]);
  expect(html).not.toContain("<!--");
  const inside = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
  expect(JSON.parse(inside).name).toBe(nasty);
});
