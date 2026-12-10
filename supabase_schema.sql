-- =========================================================================
-- VENEFLOW - ESQUEMA DE BASE DE DATOS (SUPABASE / POSTGRESQL)
-- =========================================================================

-- 1. Configuración de la tienda
CREATE TABLE IF NOT EXISTS store_settings (
  id INT PRIMARY KEY DEFAULT 1,
  store_name TEXT NOT NULL DEFAULT 'TechZone Caracas',
  whatsapp TEXT NOT NULL DEFAULT '584125559011',
  bcv_rate NUMERIC(10, 2) NOT NULL DEFAULT 64.50,
  pm_bank TEXT NOT NULL DEFAULT '0134 - Banesco',
  pm_phone TEXT NOT NULL DEFAULT '0412-5559011',
  pm_id TEXT NOT NULL DEFAULT 'J-501928310',
  binance_id TEXT NOT NULL DEFAULT 'pagos@techzoneccs.com',
  admin_pin TEXT NOT NULL DEFAULT '1234',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. Catálogo de productos
CREATE TABLE IF NOT EXISTS products (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  price_usd NUMERIC(10, 2) NOT NULL,
  stock INT NOT NULL DEFAULT 10,
  image TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Pedidos y comprobantes de pago
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer TEXT NOT NULL,
  phone TEXT NOT NULL,
  items JSONB NOT NULL,
  total_usd NUMERIC(10, 2) NOT NULL,
  total_bs NUMERIC(12, 2) NOT NULL,
  method TEXT NOT NULL,
  ref TEXT NOT NULL,
  receipt_image TEXT,
  status TEXT NOT NULL DEFAULT 'Pendiente',
  date_label TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Permisos para el rol anon y authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE store_settings, products, orders TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Habilitar RLS y políticas limpias (idempotente)
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura publica settings" ON store_settings;
DROP POLICY IF EXISTS "Permitir actualizacion settings" ON store_settings;
CREATE POLICY "Permitir lectura publica settings" ON store_settings FOR SELECT USING (true);
CREATE POLICY "Permitir actualizacion settings" ON store_settings FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Permitir lectura publica products" ON products;
DROP POLICY IF EXISTS "Permitir escritura products" ON products;
CREATE POLICY "Permitir lectura publica products" ON products FOR SELECT USING (true);
CREATE POLICY "Permitir escritura products" ON products FOR ALL USING (true);

DROP POLICY IF EXISTS "Permitir lectura publica orders" ON orders;
DROP POLICY IF EXISTS "Permitir creacion y edicion orders" ON orders;
CREATE POLICY "Permitir lectura publica orders" ON orders FOR SELECT USING (true);
CREATE POLICY "Permitir creacion y edicion orders" ON orders FOR ALL USING (true);
