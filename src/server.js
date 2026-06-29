require("dotenv").config();

const path = require("path");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const { query } = require("./db");
const { requireAuth, requireRole, signToken } = require("./auth");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

function cleanUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
  };
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.get("/api/health", asyncRoute(async (_req, res) => {
  await query("SELECT 1");
  res.json({ ok: true });
}));

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const { name, email, phone, password, role, profession, location } = req.body;

  if (!name || !email || !password || !["client", "provider"].includes(role)) {
    return res.status(400).json({ error: "Informe nome, e-mail, senha e perfil valido." });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres." });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const result = await query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, LOWER($2), $3, $4, $5)
     RETURNING id, name, email, phone, role`,
    [name.trim(), email.trim(), phone || "", passwordHash, role]
  ).catch((error) => {
    if (error.code === "23505") {
      error.statusCode = 409;
      error.publicMessage = "Este e-mail ja esta cadastrado.";
    }
    throw error;
  });

  const user = result.rows[0];

  if (role === "provider") {
    await query(
      `INSERT INTO provider_profiles (user_id, profession, location, bio, availability)
       VALUES ($1, $2, $3, '', 'A combinar')`,
      [user.id, profession || "Profissional", location || "Brasil"]
    );
  }

  res.status(201).json({ user: cleanUser(user), token: signToken(user) });
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const { email, password } = req.body;

  const result = await query("SELECT * FROM users WHERE email = LOWER($1)", [email || ""]);
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(password || "", user.password_hash))) {
    return res.status(401).json({ error: "E-mail ou senha invalidos." });
  }

  res.json({ user: cleanUser(user), token: signToken(user) });
}));

app.get("/api/me", requireAuth, asyncRoute(async (req, res) => {
  const result = await query("SELECT id, name, email, phone, role FROM users WHERE id = $1", [req.user.id]);
  const user = result.rows[0];

  if (!user) {
    return res.status(404).json({ error: "Usuario nao encontrado." });
  }

  let profile = null;
  if (user.role === "provider") {
    const profileResult = await query("SELECT * FROM provider_profiles WHERE user_id = $1", [user.id]);
    profile = profileResult.rows[0] || null;
  }

  res.json({ user: cleanUser(user), profile });
}));

app.put("/api/me/provider-profile", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const { profession, bio, location, availability, isOnline } = req.body;

  const result = await query(
    `UPDATE provider_profiles
     SET profession = COALESCE($2, profession),
         bio = COALESCE($3, bio),
         location = COALESCE($4, location),
         availability = COALESCE($5, availability),
         is_online = COALESCE($6, is_online),
         updated_at = NOW()
     WHERE user_id = $1
     RETURNING *`,
    [req.user.id, profession, bio, location, availability, isOnline]
  );

  res.json({ profile: result.rows[0] });
}));

app.get("/api/services", asyncRoute(async (req, res) => {
  const search = `%${(req.query.q || "").toString().trim()}%`;
  const category = req.query.category || null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const online = req.query.online === "true" ? true : null;

  const result = await query(
    `SELECT
       s.id, s.title, s.description, s.category, s.price, s.availability,
       u.id AS provider_id, u.name AS provider_name,
       p.profession, p.location, p.is_online,
       COALESCE(ROUND(AVG(r.stars)::numeric, 1), 0) AS rating,
       COUNT(r.id)::int AS rating_count
     FROM services s
     JOIN users u ON u.id = s.provider_id
     JOIN provider_profiles p ON p.user_id = u.id
     LEFT JOIN ratings r ON r.provider_id = u.id
     WHERE s.is_active = TRUE
       AND ($1 = '%%' OR s.title ILIKE $1 OR s.description ILIKE $1 OR s.category ILIKE $1 OR u.name ILIKE $1)
       AND ($2::text IS NULL OR s.category = $2)
       AND ($3::numeric IS NULL OR s.price <= $3)
       AND ($4::boolean IS NULL OR p.is_online = $4)
     GROUP BY s.id, u.id, p.id
     ORDER BY rating DESC, s.created_at DESC`,
    [search, category, maxPrice, online]
  );

  res.json({ services: result.rows });
}));

app.get("/api/services/mine", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const result = await query(
    "SELECT * FROM services WHERE provider_id = $1 ORDER BY created_at DESC",
    [req.user.id]
  );
  res.json({ services: result.rows });
}));

app.post("/api/services", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const { title, description, category, price, availability } = req.body;

  if (!title || !description || !category || price === undefined) {
    return res.status(400).json({ error: "Informe nome, descricao, categoria e preco." });
  }

  const result = await query(
    `INSERT INTO services (provider_id, title, description, category, price, availability)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [req.user.id, title, description, category, Number(price), availability || "A combinar"]
  );

  res.status(201).json({ service: result.rows[0] });
}));

app.put("/api/services/:id", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const { title, description, category, price, availability, isActive } = req.body;

  const result = await query(
    `UPDATE services
     SET title = COALESCE($3, title),
         description = COALESCE($4, description),
         category = COALESCE($5, category),
         price = COALESCE($6, price),
         availability = COALESCE($7, availability),
         is_active = COALESCE($8, is_active),
         updated_at = NOW()
     WHERE id = $1 AND provider_id = $2
     RETURNING *`,
    [req.params.id, req.user.id, title, description, category, price === undefined ? null : Number(price), availability, isActive]
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Servico nao encontrado." });
  }

  res.json({ service: result.rows[0] });
}));

app.delete("/api/services/:id", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const result = await query(
    "UPDATE services SET is_active = FALSE, updated_at = NOW() WHERE id = $1 AND provider_id = $2 RETURNING id",
    [req.params.id, req.user.id]
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Servico nao encontrado." });
  }

  res.status(204).send();
}));

app.post("/api/requests", requireAuth, requireRole("client"), asyncRoute(async (req, res) => {
  const { serviceId, message, preferredDate, urgency } = req.body;

  const serviceResult = await query("SELECT * FROM services WHERE id = $1 AND is_active = TRUE", [serviceId]);
  const service = serviceResult.rows[0];

  if (!service) {
    return res.status(404).json({ error: "Servico nao encontrado." });
  }

  const result = await query(
    `INSERT INTO service_requests (service_id, client_id, provider_id, message, preferred_date, urgency)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [service.id, req.user.id, service.provider_id, message || "", preferredDate || null, urgency || "flexivel"]
  );

  res.status(201).json({ request: result.rows[0] });
}));

app.get("/api/requests/mine", requireAuth, asyncRoute(async (req, res) => {
  const idColumn = req.user.role === "provider" ? "sr.provider_id" : "sr.client_id";
  const result = await query(
    `SELECT
       sr.*, s.title AS service_title, s.price, s.category,
       client.name AS client_name, provider.name AS provider_name
     FROM service_requests sr
     JOIN services s ON s.id = sr.service_id
     JOIN users client ON client.id = sr.client_id
     JOIN users provider ON provider.id = sr.provider_id
     WHERE ${idColumn} = $1
     ORDER BY sr.created_at DESC`,
    [req.user.id]
  );

  res.json({ requests: result.rows });
}));

app.patch("/api/requests/:id/status", requireAuth, requireRole("provider"), asyncRoute(async (req, res) => {
  const { status } = req.body;
  const allowed = ["aceito", "recusado", "concluido"];

  if (!allowed.includes(status)) {
    return res.status(400).json({ error: "Status invalido." });
  }

  const result = await query(
    `UPDATE service_requests
     SET status = $3, updated_at = NOW()
     WHERE id = $1 AND provider_id = $2
     RETURNING *`,
    [req.params.id, req.user.id, status]
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Solicitacao nao encontrada." });
  }

  res.json({ request: result.rows[0] });
}));

app.post("/api/ratings", requireAuth, requireRole("client"), asyncRoute(async (req, res) => {
  const { requestId, stars, comment } = req.body;
  const parsedStars = Number(stars);

  if (!Number.isInteger(parsedStars) || parsedStars < 1 || parsedStars > 5) {
    return res.status(400).json({ error: "A avaliacao deve ser de 1 a 5 estrelas." });
  }

  const requestResult = await query(
    "SELECT * FROM service_requests WHERE id = $1 AND client_id = $2 AND status = 'concluido'",
    [requestId, req.user.id]
  );
  const request = requestResult.rows[0];

  if (!request) {
    return res.status(400).json({ error: "Apenas servicos concluidos podem ser avaliados." });
  }

  const result = await query(
    `INSERT INTO ratings (request_id, client_id, provider_id, stars, comment)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [request.id, req.user.id, request.provider_id, parsedStars, comment || ""]
  );

  res.status(201).json({ rating: result.rows[0] });
}));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.statusCode || 500).json({
    error: error.publicMessage || "Erro interno no servidor.",
  });
});

app.listen(PORT, () => {
  console.log(`WorkMatch rodando em http://localhost:${PORT}`);
});
