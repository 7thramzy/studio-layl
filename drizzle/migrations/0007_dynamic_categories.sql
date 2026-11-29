CREATE TABLE IF NOT EXISTS "categories" (
"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
"name" text NOT NULL,
"slug" text NOT NULL,
"subtitle" text DEFAULT '' NOT NULL,
"cover_image_url" text DEFAULT '' NOT NULL,
"sort_order" integer DEFAULT 0 NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamptz DEFAULT now() NOT NULL,
"updated_at" timestamptz DEFAULT now() NOT NULL,
CONSTRAINT "categories_name_unique" UNIQUE("name"),
CONSTRAINT "categories_slug_unique" UNIQUE("slug"),
CONSTRAINT "categories_name_length" CHECK(char_length(btrim("name")) BETWEEN 1 AND 80),
CONSTRAINT "categories_slug_format" CHECK("slug" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length("slug")<=100),
CONSTRAINT "categories_subtitle_length" CHECK(char_length("subtitle")<=180),
CONSTRAINT "categories_cover_length" CHECK(char_length("cover_image_url")<=1000),
CONSTRAINT "categories_sort_order" CHECK("sort_order" BETWEEN 0 AND 9999));
CREATE INDEX IF NOT EXISTS "categories_public_order_idx" ON "categories"("is_active","sort_order","name");
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read active categories" ON "categories";
CREATE POLICY "Public can read active categories" ON "categories" FOR SELECT TO anon,authenticated USING("is_active"=true);
GRANT SELECT ON "categories" TO anon,authenticated;
INSERT INTO "categories"("name","slug","subtitle","sort_order") VALUES
('زفات عرايس','zafat-arayes','لحظات الدخول والكوشة والملكة',10),
('زفات مسار','zafat-masar','إيقاع يرافق خطوات الفرح',20),
('شيلات','sheilat','صوت الفخر والاحتفال',30)
ON CONFLICT("slug") DO UPDATE SET "name"=EXCLUDED."name","subtitle"=EXCLUDED."subtitle","sort_order"=EXCLUDED."sort_order";
