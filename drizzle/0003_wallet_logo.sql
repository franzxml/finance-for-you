ALTER TABLE "wallets" ADD COLUMN "logo_webp" text;--> statement-breakpoint
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_logo_size" CHECK (octet_length("wallets"."logo_webp") BETWEEN 1 AND 87384);