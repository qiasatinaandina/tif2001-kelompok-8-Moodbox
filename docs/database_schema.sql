CREATE TABLE IF NOT EXISTS rooms (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  max_pax     INT NOT NULL CHECK (max_pax > 0),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bookings (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(30) UNIQUE NOT NULL,
  user_id        INT REFERENCES users(id) ON DELETE SET NULL,
  package_id     INT NOT NULL REFERENCES packages(id) ON DELETE RESTRICT,
  room_id        INT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  customer_name  VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  customer_email VARCHAR(150),
  notes          TEXT,
  start_at       TIMESTAMPTZ NOT NULL,
  end_at         TIMESTAMPTZ NOT NULL,
  total          INT NOT NULL CHECK (total >= 0),
  status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'completed', 'cancelled')),
  source         VARCHAR(20) NOT NULL DEFAULT 'online'
                 CHECK (source IN ('online', 'walkin')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Satu ruangan tidak boleh punya dua booking aktif di jam yang sama
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_slot
  ON bookings (room_id, start_at) WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_bookings_start ON bookings (start_at);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);

INSERT INTO rooms (name, description, max_pax) VALUES
  ('Room A: Warm Amber', 'Pencahayaan hangat terracotta dan kayu natural', 4),
  ('Room B: Cloud White', 'Latar putih high-key modern, cocok untuk grup', 8)
ON CONFLICT (name) DO NOTHING;

-- Urutan tampil paket (ORDER BY created_at DESC)
CREATE INDEX IF NOT EXISTS idx_packages_created_at ON packages (created_at DESC);

-- Riwayat booking milik pengguna (GET /bookings/me)
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id, start_at DESC);

-- Foreign key tidak otomatis diindeks di PostgreSQL
CREATE INDEX IF NOT EXISTS idx_bookings_package ON bookings (package_id);

-- Pelepasan booking pending
CREATE INDEX IF NOT EXISTS idx_bookings_pending_created ON bookings (created_at) WHERE status = 'pending';