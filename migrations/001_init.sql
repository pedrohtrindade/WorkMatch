CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30),
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('client', 'provider')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS provider_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  profession VARCHAR(120) NOT NULL DEFAULT 'Profissional',
  bio TEXT NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT 'Brasil',
  availability VARCHAR(120) NOT NULL DEFAULT 'Segunda a sexta',
  is_online BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(140) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  availability VARCHAR(120) NOT NULL DEFAULT 'A combinar',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  preferred_date DATE,
  urgency VARCHAR(20) NOT NULL DEFAULT 'flexivel' CHECK (urgency IN ('flexivel', 'urgente')),
  status VARCHAR(20) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aceito', 'recusado', 'concluido')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES service_requests(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_search ON services (category, is_active, price);
CREATE INDEX IF NOT EXISTS idx_requests_client ON service_requests (client_id, status);
CREATE INDEX IF NOT EXISTS idx_requests_provider ON service_requests (provider_id, status);

INSERT INTO users (id, name, email, phone, password_hash, role)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Marina Souza', 'cliente@workmatch.com', '(11) 99999-1111', crypt('123456', gen_salt('bf')), 'client'),
  ('00000000-0000-0000-0000-000000000002', 'Rafael Lima', 'prestador@workmatch.com', '(11) 98888-2222', crypt('123456', gen_salt('bf')), 'provider'),
  ('00000000-0000-0000-0000-000000000003', 'Bianca Alves', 'bianca@workmatch.com', '(21) 97777-3333', crypt('123456', gen_salt('bf')), 'provider'),
  ('00000000-0000-0000-0000-000000000004', 'Carlos Mendes', 'carlos@workmatch.com', '(31) 96666-4444', crypt('123456', gen_salt('bf')), 'provider')
ON CONFLICT (email) DO NOTHING;

INSERT INTO provider_profiles (user_id, profession, bio, location, availability, is_online)
VALUES
  ('00000000-0000-0000-0000-000000000002', 'Eletricista', 'Instalacao, manutencao e pequenos reparos eletricos residenciais.', 'Sao Paulo', 'Segunda a sabado', TRUE),
  ('00000000-0000-0000-0000-000000000003', 'Diarista', 'Limpeza residencial com capricho e organizacao.', 'Rio de Janeiro', 'Dias uteis', TRUE),
  ('00000000-0000-0000-0000-000000000004', 'Designer', 'Artes para redes sociais, logos simples e identidade visual inicial.', 'Belo Horizonte', 'A combinar', FALSE)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO services (id, provider_id, title, description, category, price, availability)
VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Instalacao de tomadas', 'Instalacao de tomadas, troca de interruptores e revisao basica de circuito.', 'Eletrica', 80, 'Segunda a sabado'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'Limpeza residencial', 'Limpeza completa para apartamentos e casas pequenas.', 'Limpeza', 95, 'Dias uteis'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'Criacao de arte digital', 'Criacao de posts, banners e materiais visuais para pequenos negocios.', 'Design', 120, 'A combinar')
ON CONFLICT (id) DO NOTHING;
