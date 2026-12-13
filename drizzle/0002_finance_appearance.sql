ALTER TABLE "categories" ADD COLUMN "icon" text;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "wallets" ADD COLUMN "target_balance" numeric(20, 0);--> statement-breakpoint
ALTER TABLE "wallets" ADD COLUMN "icon" text;--> statement-breakpoint
ALTER TABLE "wallets" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_target_positive" CHECK ("wallets"."target_balance" > 0);