CREATE TYPE "public"."category_kind" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TYPE "public"."transaction_kind" AS ENUM('income', 'expense', 'transfer');--> statement-breakpoint
CREATE TYPE "public"."wallet_kind" AS ENUM('cash', 'bank', 'ewallet', 'savings', 'other');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" "category_kind" NOT NULL,
	"builtin" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "category_name_length" CHECK (length(trim("categories"."name")) BETWEEN 1 AND 80)
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	CONSTRAINT "settings_singleton" CHECK ("settings"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sequence" bigint GENERATED ALWAYS AS IDENTITY (sequence name "transactions_sequence_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"kind" "transaction_kind" NOT NULL,
	"amount" numeric(20, 0) NOT NULL,
	"source_id" uuid,
	"destination_id" uuid,
	"category_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_positive" CHECK ("transactions"."amount" > 0),
	CONSTRAINT "transaction_note_length" CHECK (length("transactions"."note") <= 1000),
	CONSTRAINT "transaction_shape" CHECK ((
    ("transactions"."kind" = 'income' AND "transactions"."source_id" IS NULL AND "transactions"."destination_id" IS NOT NULL AND "transactions"."category_id" IS NOT NULL) OR
    ("transactions"."kind" = 'expense' AND "transactions"."source_id" IS NOT NULL AND "transactions"."destination_id" IS NULL AND "transactions"."category_id" IS NOT NULL) OR
    ("transactions"."kind" = 'transfer' AND "transactions"."source_id" IS NOT NULL AND "transactions"."destination_id" IS NOT NULL AND "transactions"."source_id" <> "transactions"."destination_id" AND "transactions"."category_id" IS NULL)
  ))
);
--> statement-breakpoint
CREATE TABLE "wallets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" "wallet_kind" NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"opening_balance" numeric(20, 0) DEFAULT '0' NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"archived_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_opening_nonnegative" CHECK ("wallets"."opening_balance" >= 0),
	CONSTRAINT "wallet_name_length" CHECK (length(trim("wallets"."name")) BETWEEN 1 AND 80)
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_source_id_wallets_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."wallets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_destination_id_wallets_id_fk" FOREIGN KEY ("destination_id") REFERENCES "public"."wallets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "category_name_kind_unique" ON "categories" USING btree ("kind",lower("name"));--> statement-breakpoint
CREATE INDEX "transaction_date_idx" ON "transactions" USING btree ("occurred_at","sequence") WHERE "transactions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "transaction_source_date_idx" ON "transactions" USING btree ("source_id","occurred_at") WHERE "transactions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "transaction_destination_date_idx" ON "transactions" USING btree ("destination_id","occurred_at") WHERE "transactions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "transaction_category_date_idx" ON "transactions" USING btree ("category_id","occurred_at") WHERE "transactions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "transaction_kind_date_idx" ON "transactions" USING btree ("kind","occurred_at") WHERE "transactions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_name_unique" ON "wallets" USING btree (lower("name"));