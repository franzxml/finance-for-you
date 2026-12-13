INSERT INTO settings (id, timezone) VALUES (1, 'Asia/Jakarta') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO categories (name, kind, builtin) VALUES
  ('Gaji', 'income', true), ('Hadiah', 'income', true),
  ('Investasi', 'income', true), ('Lainnya', 'income', true),
  ('Makanan', 'expense', true), ('Transportasi', 'expense', true),
  ('Belanja', 'expense', true), ('Tagihan', 'expense', true),
  ('Hiburan', 'expense', true), ('Kesehatan', 'expense', true),
  ('Pendidikan', 'expense', true), ('Lainnya', 'expense', true)
ON CONFLICT DO NOTHING;
