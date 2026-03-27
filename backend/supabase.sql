-- Run this in your Supabase SQL Editor to create the necessary tables and relationships

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users table
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255),
  google_id VARCHAR(255) UNIQUE,
  phone VARCHAR(15),
  role VARCHAR(10) DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  avatar TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  favorites UUID[] DEFAULT '{}'
);

-- 2. Turfs table
CREATE TABLE IF NOT EXISTS public.turfs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  sport_types TEXT[] NOT NULL,
  surface_type VARCHAR(50) NOT NULL,
  address JSONB NOT NULL,
  images TEXT[] DEFAULT '{}',
  price_per_hour NUMERIC NOT NULL CHECK (price_per_hour >= 0),
  amenities TEXT[] DEFAULT '{}',
  dimensions JSONB,
  operating_hours JSONB DEFAULT '{"open": "06:00", "close": "23:00"}'::jsonb,
  rating_avg NUMERIC DEFAULT 0 CHECK (rating_avg >= 0 AND rating_avg <= 5),
  rating_count INTEGER DEFAULT 0,
  owner_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  owner_phone VARCHAR(15),
  owner_email VARCHAR(255),
  razorpay_key_id VARCHAR(255),
  razorpay_key_secret VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Bookings table
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  turf_id UUID REFERENCES public.turfs(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  time_slots JSONB NOT NULL,
  player_count INTEGER DEFAULT 1,
  total_amount NUMERIC NOT NULL CHECK (total_amount >= 0),
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Payments table
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  razorpay_order_id VARCHAR(255),
  razorpay_payment_id VARCHAR(255),
  razorpay_signature VARCHAR(255),
  amount NUMERIC NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.bookings ADD COLUMN payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL;

-- 6. Reviews table
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  turf_id UUID REFERENCES public.turfs(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, turf_id)
);

CREATE INDEX IF NOT EXISTS turf_search_idx ON public.turfs USING GIN (to_tsvector('english', name || ' ' || description || ' ' || (address->>'city')));

CREATE OR REPLACE FUNCTION update_turf_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE turfs
  SET rating_avg = (SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE turf_id = NEW.turf_id OR turf_id = OLD.turf_id),
      rating_count = (SELECT COUNT(*) FROM reviews WHERE turf_id = NEW.turf_id OR turf_id = OLD.turf_id)
  WHERE id = COALESCE(NEW.turf_id, OLD.turf_id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER after_review_change
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION update_turf_rating();
