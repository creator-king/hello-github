import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export type AlertCondition = {
  symbol?: string;
  threshold?: string;
  direction?: "above" | "below";
  metric?: "price" | "percent_change" | "allocation_drift" | "concentration";
};

export type NotificationChannels = {
  email?: boolean;
};

export const marketAlerts = pgTable(
  "market_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    // price_drop | volatility_spike | rebalance_drift | sector_concentration | news
    alertType: text("alert_type").notNull(),
    condition: jsonb("condition").$type<AlertCondition>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
    notificationChannels: jsonb("notification_channels")
      .$type<NotificationChannels>()
      .notNull()
      .default({ email: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("market_alerts_type_active_idx").on(t.alertType, t.isActive)],
);

export type AiRecommendationAction = {
  type: "rebalance" | "sell" | "buy" | "review";
  symbol?: string;
  suggestedAmount?: string;
  reasoning: string;
};

export const aiRecommendations = pgTable("ai_recommendations", {
  id: uuid("id").primaryKey().defaultRandom(),
  // rebalance | tax_loss_harvest | savings_optimization | general | anomaly
  type: text("type").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  // Snapshot of portfolio/budget state used to generate this recommendation
  contextSnapshot: jsonb("context_snapshot").$type<Record<string, unknown>>().notNull(),
  recommendation: text("recommendation").notNull(),
  actions: jsonb("actions").$type<AiRecommendationAction[]>(),
  dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
  actedOnAt: timestamp("acted_on_at", { withTimezone: true }),
});
