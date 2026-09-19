import { Schema } from "mongoose";

export interface INewsFeature {
  id: string;
  icon?: string;
  text: string;
}

export interface INewsItem {
  newsId: string;
  title: string;
  description: string;
  imageUrl?: string;
  badge?: string;
  deliveryMode: "popup_modal" | "notification_only";
  features?: INewsFeature[];
  gradientPreset?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  active: boolean;
  expiresAt?: Date;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface INewsView {
  userId: string;
  newsId: string;
  viewedAt: Date;
}

export const NewsItemSchema = new Schema<INewsItem>(
  {
    newsId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    imageUrl: { type: String, trim: true, maxlength: 1000 },
    badge: { type: String, trim: true, maxlength: 50 },
    deliveryMode: {
      type: String,
      enum: ["popup_modal", "notification_only"],
      default: "popup_modal",
      index: true,
    },
    features: [
      {
        id: { type: String, default: () => Math.random().toString(36).slice(2, 9) },
        icon: { type: String, default: "Sparkles" },
        text: { type: String, required: true },
      },
    ],
    gradientPreset: { type: String, trim: true, maxlength: 30 },
    ctaLabel: { type: String, trim: true, maxlength: 100 },
    ctaUrl: { type: String, trim: true, maxlength: 1000 },
    secondaryCtaLabel: { type: String, trim: true, maxlength: 100 },
    secondaryCtaUrl: { type: String, trim: true, maxlength: 1000 },
    active: { type: Boolean, default: true, index: true },
    expiresAt: { type: Date, index: true },
    viewCount: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now, index: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: "news_items" }
);

NewsItemSchema.index({ active: 1, createdAt: -1 });

export const NewsViewSchema = new Schema<INewsView>(
  {
    userId: { type: String, required: true, index: true },
    newsId: { type: String, required: true, index: true },
    viewedAt: { type: Date, default: Date.now },
  },
  { collection: "news_views" }
);

NewsViewSchema.index({ userId: 1, newsId: 1 }, { unique: true });
NewsViewSchema.index({ newsId: 1, viewedAt: -1 });
