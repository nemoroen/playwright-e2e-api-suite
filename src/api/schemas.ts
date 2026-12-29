import { z } from "zod";

export const ArticleItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(["hardware", "ai", "cybersecurity", "space"]),
  summary: z.string().min(1),
  source_name: z.string().min(1).optional(),
  source_url: z.string().url().optional(),
  published_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }).optional(),
});

export const ArticlesResponseSchema = z.object({
  items: z.array(ArticleItemSchema).min(1),
});

export const WebManifestSchema = z.object({
  name: z.string().min(1),
  short_name: z.string().min(1),
  start_url: z.string().min(1),
  display: z.string().min(1),
  icons: z.array(
    z.object({
      src: z.string().min(1),
      sizes: z.string().min(1),
      type: z.string().min(1),
    })
  ).min(1),
});

export const FixtureHealthSchema = z.object({
  status: z.literal("ok"),
  uptimeSeconds: z.number().nonnegative(),
  version: z.string().min(1),
});

export const FixtureLoginSchema = z.object({
  token: z.string().min(10),
  user: z.object({
    email: z.string().email(),
    role: z.string().min(1),
  }),
});

export const FixtureOrderSchema = z.object({
  orderId: z.string().regex(/^ord_[a-f0-9]{8}$/),
  status: z.literal("confirmed"),
  customerName: z.string().min(1),
  email: z.string().email(),
  plan: z.enum(["starter", "pro", "team"]),
  quantity: z.number().int().min(1).max(10),
  totalEur: z.number().positive(),
  idempotentReplay: z.boolean(),
  createdAt: z.string().datetime({ offset: true }),
});
