DO $$
DECLARE
  entry record;
  translated_name text;
  suffix integer;
BEGIN
  PERFORM id FROM settings WHERE id = 1 FOR UPDATE;

  FOR entry IN
    SELECT category.id, category.kind, translation.english
    FROM categories AS category
    JOIN (VALUES
      ('income', 'Gaji', 'Salary'),
      ('income', 'Hadiah', 'Gifts'),
      ('income', 'Investasi', 'Investments'),
      ('income', 'Lainnya', 'Other'),
      ('expense', 'Makanan', 'Food'),
      ('expense', 'Transportasi', 'Transport'),
      ('expense', 'Belanja', 'Shopping'),
      ('expense', 'Tagihan', 'Bills'),
      ('expense', 'Hiburan', 'Entertainment'),
      ('expense', 'Kesehatan', 'Health'),
      ('expense', 'Pendidikan', 'Education'),
      ('expense', 'Lainnya', 'Other')
    ) AS translation(kind, original, english)
      ON category.kind::text = translation.kind
     AND category.name = translation.original
    WHERE category.builtin
    ORDER BY category.kind, category.name
    FOR UPDATE OF category
  LOOP
    translated_name := entry.english;
    suffix := 0;
    WHILE EXISTS (
      SELECT 1 FROM categories AS existing
      WHERE existing.kind = entry.kind AND existing.id <> entry.id
        AND lower(existing.name) = lower(translated_name)
    ) LOOP
      suffix := suffix + 1;
      translated_name := entry.english || CASE
        WHEN suffix = 1 THEN ' (Default)'
        ELSE ' (Default ' || suffix || ')'
      END;
    END LOOP;

    UPDATE categories
    SET name = translated_name, version = version + 1, updated_at = now()
    WHERE id = entry.id;
  END LOOP;
END $$;
