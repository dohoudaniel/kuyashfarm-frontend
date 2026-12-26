import type { BlogPost, BlogPostCard } from "@/lib/api/blog";

/** Only what a card shows, so a list does not download its articles (A4 FSEC-9). */
export function postCard(post: BlogPost): BlogPostCard {
  const card: Partial<BlogPost> = { ...post };
  delete card.body;
  delete card.content;
  return card as BlogPostCard;
}
