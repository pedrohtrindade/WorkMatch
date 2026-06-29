const app = document.querySelector("#app");

const state = {
  token: localStorage.getItem("workmatch_token"),
  user: JSON.parse(localStorage.getItem("workmatch_user") || "null"),
  services: [],
  requests: [],
  view: "home",
  selectedService: null,
  editingService: null,
};

const api = {
  async request(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    const response = await fetch(path, { ...options, headers });
    if (response.status === 204) return null;
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Nao foi possivel concluir a acao.");
    }

    return data;
  },
  get(path) {
    return this.request(path);
  },
  post(path, body) {
    return this.request(path, { method: "POST", body: JSON.stringify(body) });
  },
  put(path, body) {
    return this.request(path, { method: "PUT", body: JSON.stringify(body) });
  },
  patch(path, body) {
    return this.request(path, { method: "PATCH", body: JSON.stringify(body) });
  },
  delete(path) {
    return this.request(path, { method: "DELETE" });
  },
};

function saveSession(data) {
  state.token = data.token;
  state.user = data.user;
  localStorage.setItem("workmatch_token", data.token);
  localStorage.setItem("workmatch_user", JSON.stringify(data.user));
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("workmatch_token");
  localStorage.removeItem("workmatch_user");
  renderAuth();
}

function money(value) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function stars(value) {
  const count = Math.max(1, Math.round(Number(value) || 4));
  return "★★★★★".slice(0, count);
}

function roleLabel(role) {
  return role === "provider" ? "prestador" : "cliente";
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function topbar(role = state.user?.role) {
  const isProvider = role === "provider";
  return `
    <header class="topbar">
      <div class="brand">Work<span>Match</span></div>
      ${state.user ? `
        <div class="nav-actions">
          <button class="pill-outline" data-action="${isProvider ? "provider-services" : "client-orders"}">
            ${isProvider ? "Meus servicos" : "Meus pedidos"}
          </button>
          <button class="pill-outline" data-action="${isProvider ? "provider-home" : "client-home"}">
            Inicio
          </button>
          <button class="pill-outline" data-action="logout">Sair</button>
          <span class="avatar" title="${escapeHtml(state.user.name)}"></span>
        </div>
      ` : ""}
    </header>
    <div class="role-strip ${isProvider ? "provider" : ""}">
      Voce esta na visao do ${isProvider ? "prestador - gerencie seu negocio de servicos" : "cliente - encontre e contrate profissionais"}
    </div>
  `;
}

function bindGlobalActions() {
  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", async () => {
      const action = button.dataset.action;
      if (action === "logout") logout();
      if (action === "client-home") await renderClientHome();
      if (action === "provider-home") await renderProviderHome();
      if (action === "client-orders") await renderClientOrders();
      if (action === "provider-services") await renderProviderServices();
      if (action === "auth") renderAuth();
    });
  });
}

function showNotice(message) {
  const el = document.querySelector("[data-notice]");
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden");
}

function renderAuth() {
  app.innerHTML = `
    <main class="auth-bg">
      <section class="welcome">
        <h1><small>Bem-vindo(a) ao</small>Work<span class="accent">Match</span></h1>
        <h2>Venha para uma das maiores redes de servicos do <span class="accent">Brasil!</span></h2>
        <div class="stats">
          <div class="stat"><strong>12.400+</strong><small>Profissionais ativos</small></div>
          <div class="stat"><strong>47.000+</strong><small>Servicos realizados</small></div>
          <div class="stat"><strong>98%</strong><small>Taxa de satisfacao</small></div>
        </div>
        <div class="split">
          <form class="form-grid" id="registerForm">
            <div class="field">
              <label>Nome</label>
              <input name="name" required placeholder="Seu nome" />
            </div>
            <div class="field">
              <label>E-mail</label>
              <input name="email" type="email" required placeholder="voce@email.com" />
            </div>
            <div class="field">
              <label>Telefone</label>
              <input name="phone" placeholder="(00) 00000-0000" />
            </div>
            <div class="field">
              <label>Senha</label>
              <input name="password" type="password" required minlength="6" placeholder="minimo 6 caracteres" />
            </div>
            <div class="field">
              <label>Perfil</label>
              <select name="role">
                <option value="client">Estou aqui para contratar servicos</option>
                <option value="provider">Estou aqui para oferecer servicos</option>
              </select>
            </div>
            <button class="btn teal" type="submit">Cadastre-se ja</button>
          </form>
          <form class="form-grid" id="loginForm">
            <div class="field">
              <label>E-mail</label>
              <input name="email" type="email" required value="cliente@workmatch.com" />
            </div>
            <div class="field">
              <label>Senha</label>
              <input name="password" type="password" required value="123456" />
            </div>
            <button class="btn" type="submit">Ja tenho conta</button>
            <p class="notice">Contas de teste: cliente@workmatch.com ou prestador@workmatch.com, senha 123456.</p>
          </form>
        </div>
        <p class="notice hidden" data-notice></p>
      </section>
      <section class="auth-columns">
        <div>
          <h2>Para clientes</h2>
          <h3>Busque seu servico</h3>
          <p>Pesquise por categoria, localizacao ou nome do profissional que voce precisa.</p>
          <h3>Compare e escolha</h3>
          <p>Veja avaliacoes reais, precos e disponibilidade antes de tomar sua decisao.</p>
          <h3>Contrate com seguranca</h3>
          <p>Acompanhe o pedido do inicio ao fim do servico.</p>
        </div>
        <div>
          <h2>Para prestadores</h2>
          <h3>Crie seu perfil</h3>
          <p>Cadastre suas especialidades e area de atuacao em poucos minutos.</p>
          <h3>Receba solicitacoes</h3>
          <p>Clientes proximos entram em contato conforme sua disponibilidade e expertise.</p>
          <h3>Gerencie seu negocio</h3>
          <p>Controle servicos, precos, pedidos e avaliacoes em uma interface simples.</p>
        </div>
      </section>
    </main>
  `;

  document.querySelector("#registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const data = await api.post("/api/auth/register", Object.fromEntries(form.entries()));
      saveSession(data);
      await routeByRole();
    } catch (error) {
      showNotice(error.message);
    }
  });

  document.querySelector("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const data = await api.post("/api/auth/login", Object.fromEntries(form.entries()));
      saveSession(data);
      await routeByRole();
    } catch (error) {
      showNotice(error.message);
    }
  });
}

async function fetchServices(params = {}) {
  const search = new URLSearchParams(params);
  const data = await api.get(`/api/services?${search.toString()}`);
  state.services = data.services;
}

function serviceCard(service) {
  return `
    <article class="service-card">
      <div class="service-cover">
        <span class="dot"></span>
        <span class="status">${service.is_online ? "On-line" : "Off-line"}</span>
      </div>
      <div class="service-body">
        <h3>${escapeHtml(service.provider_name)}</h3>
        <div class="profession">${escapeHtml(service.profession || service.category)}</div>
        <div class="stars" title="${service.rating || 0} estrelas">${stars(service.rating)}</div>
        <span class="tag">${escapeHtml(service.category)}</span>
        <div class="divider"></div>
        <div class="card-footer">
          <div class="price">${money(service.price)}/h</div>
          <button class="btn" data-contract="${service.id}">Contratar</button>
        </div>
      </div>
    </article>
  `;
}

async function renderClientHome() {
  await fetchServices();
  app.innerHTML = `
    ${topbar("client")}
    <section class="hero">
      <h1>Encontre o <span class="accent">profissional ideal</span><br />para qualquer servico</h1>
      <p>Conectamos voce a especialistas verificados. Rapido, seguro e sem complicacao.</p>
      <form class="searchbar" id="searchForm">
        <input name="q" placeholder="Busque eletricista, limpeza, design..." />
        <button class="btn" type="submit">Buscar</button>
      </form>
    </section>
    <section class="page-section">
      <h2 class="section-title">Profissionais</h2>
      <p class="section-subtitle">Mais bem avaliados na sua regiao</p>
      <div class="grid" id="servicesGrid">${state.services.map(serviceCard).join("")}</div>
    </section>
  `;
  bindGlobalActions();
  bindClientHome();
}

function bindClientHome() {
  document.querySelector("#searchForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await fetchServices({ q: form.get("q") });
    document.querySelector("#servicesGrid").innerHTML = state.services.map(serviceCard).join("");
    bindClientHome();
  });

  document.querySelectorAll("[data-contract]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedService = state.services.find((service) => service.id === button.dataset.contract);
      renderContractModal();
    });
  });
}

function renderContractModal() {
  const service = state.selectedService;
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <section class="modal">
      <div class="modal-head">
        <h2>Contratando</h2>
        <p><strong>${escapeHtml(service.title)}</strong> por ${escapeHtml(service.provider_name)} <span class="accent">${money(service.price)}/h</span></p>
      </div>
      <form class="modal-body" id="contractForm">
        <h3>Descricao</h3>
        <p>${escapeHtml(service.description)}</p>
        <div class="field">
          <label>Mensagem para o prestador</label>
          <textarea name="message" required placeholder="Explique o que voce precisa"></textarea>
        </div>
        <div class="split">
          <div class="field">
            <label>Data preferida</label>
            <input name="preferredDate" type="date" />
          </div>
          <div class="field">
            <label>Urgencia</label>
            <select name="urgency">
              <option value="flexivel">Flexivel</option>
              <option value="urgente">Urgente</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn" type="submit">Contratar</button>
          <button class="btn gray" type="button" data-close> sair </button>
        </div>
      </form>
    </section>
  `;
  document.body.appendChild(modal);

  modal.querySelector("[data-close]").addEventListener("click", () => modal.remove());
  modal.querySelector("#contractForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api.post("/api/requests", {
        serviceId: service.id,
        ...Object.fromEntries(form.entries()),
      });
      modal.remove();
      await renderClientOrders("Solicitacao enviada com sucesso.");
    } catch (error) {
      alert(error.message);
    }
  });
}

async function renderClientOrders(message = "") {
  const data = await api.get("/api/requests/mine");
  state.requests = data.requests;
  app.innerHTML = `
    ${topbar("client")}
    <section class="page-section">
      <h1 class="section-title">Meus pedidos</h1>
      ${message ? `<p class="notice">${message}</p>` : ""}
      <div class="request-list">
        ${state.requests.map(requestCard).join("") || "<p>Nenhum pedido ainda.</p>"}
      </div>
    </section>
  `;
  bindGlobalActions();
  bindRatingActions();
}

function requestCard(request) {
  const name = state.user.role === "provider" ? request.client_name : request.provider_name;
  const providerActions = {
    pendente: `
      <button class="btn teal" data-status-id="${request.id}" data-status="aceito">Aceitar</button>
      <button class="btn gray" data-status-id="${request.id}" data-status="recusado">Recusar</button>
    `,
    aceito: `
      <button class="btn gold" data-status-id="${request.id}" data-status="concluido">Concluir</button>
    `,
    recusado: `<span class="tag">Recusado</span>`,
    concluido: `<span class="tag">Concluido</span>`,
  };

  return `
    <article class="request-card">
      <div class="card-info-group">
        <span class="dot"></span>
        <div>
          <h3>
            ${escapeHtml(request.service_title)} 
            <span class="badge ${request.urgency === "urgente" ? "" : "gray"}">${escapeHtml(request.urgency)}</span>
          </h3>
          <strong>Solicitado por ${escapeHtml(request.client_name)}</strong>
          <p>${escapeHtml(request.message || "Sem mensagem adicional.")}</p>
        </div>
      </div>
      
      <div class="request-actions">
        ${state.user.role === "provider" ? (providerActions[request.status] || providerActions.pendente) : `
          ${request.status === "concluido" ? `<button class="btn gold" data-rate="${request.id}">Avaliar</button>` : `<span class="tag">${escapeHtml(name)}</span>`}
        `}
      </div>
    </article>
  `;
}

async function renderProviderHome(message = "") {
  const [profileData, requestData] = await Promise.all([
    api.get("/api/me"),
    api.get("/api/requests/mine"),
  ]);
  state.requests = requestData.requests;
  const profile = profileData.profile || {};

  app.innerHTML = `
    ${topbar("provider")}
    <section class="hero compact">
      <h1>Crie servicos <span class="accent">personalizados</span> e conquiste clientes</h1>
      <p>Comece a explorar e criar!</p>
      <button class="btn teal" data-provider-new>Criar Servico</button>
    </section>
    <section class="page-section">
      <h2 class="section-title">Solicitacoes</h2>
      ${message ? `<p class="notice">${message}</p>` : ""}
      <div class="request-list">
        ${state.requests.map(requestCard).join("") || "<p>Nenhuma solicitacao ainda.</p>"}
      </div>
    </section>
  `;
  bindGlobalActions();
  bindProviderActions();
}

async function renderProviderServices() {
  const [profileData, servicesData] = await Promise.all([
    api.get("/api/me"),
    api.get("/api/services/mine"),
  ]);
  const profile = profileData.profile || {};
  state.services = servicesData.services;

  app.innerHTML = `
    ${topbar("provider")}
    <section class="profile-hero">
      <div class="profile-cover">
        <span class="avatar"></span>
        <h1>${escapeHtml(state.user.name)}<span>${escapeHtml(profile.profession || "Profissional")}</span></h1>
        <span class="status">${profile.is_online ? "On-line" : "Off-line"}</span>
      </div>
      <div class="profile-content">
        <button class="btn teal" data-provider-new>Novo Servico</button>
        <h2 class="section-title">Meus servicos</h2>
        <div class="service-list">
          ${state.services.map(providerServiceCard).join("") || "<p>Nenhum servico cadastrado ainda.</p>"}
        </div>
      </div>
    </section>
  `;
  bindGlobalActions();
  bindProviderActions();
}

function providerServiceCard(service) {
  return `
    <article class="mini-service">
      <div class="mini-head">
        <h3>${escapeHtml(service.title)}</h3>
        <strong class="price">${money(service.price)}/h</strong>
      </div>
      <div class="divider"></div>
      <p><strong>Descricao</strong></p>
      <p>${escapeHtml(service.description)}</p>
      <p><span class="tag">${escapeHtml(service.category)}</span> <span class="tag">${service.is_active ? "Ativo" : "Arquivado"}</span></p>
      <div class="modal-actions">
        <button class="btn" data-edit-service="${service.id}">Editar</button>
        <button class="btn gold" data-archive-service="${service.id}">Arquivar</button>
      </div>
    </article>
  `;
}

function bindProviderActions() {
  const newButton = document.querySelector("[data-provider-new]");
  if (newButton) {
    newButton.addEventListener("click", () => {
      state.editingService = null;
      renderServiceModal();
    });
  }

  document.querySelectorAll("[data-edit-service]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingService = state.services.find((service) => service.id === button.dataset.editService);
      renderServiceModal();
    });
  });

  document.querySelectorAll("[data-archive-service]").forEach((button) => {
    button.addEventListener("click", async () => {
      await api.delete(`/api/services/${button.dataset.archiveService}`);
      await renderProviderServices();
    });
  });

  document.querySelectorAll("[data-status-id]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        button.disabled = true;
        await api.patch(`/api/requests/${button.dataset.statusId}/status`, { status: button.dataset.status });
        const labels = {
          aceito: "Solicitacao aceita.",
          recusado: "Solicitacao recusada.",
          concluido: "Servico marcado como concluido.",
        };
        await renderProviderHome(labels[button.dataset.status] || "Status atualizado.");
      } catch (error) {
        alert(error.message);
        button.disabled = false;
      }
    });
  });
}

function renderServiceModal() {
  const service = state.editingService || {};
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <section class="modal">
      <div class="modal-head">
        <h2>${service.id ? "Editar Servico" : "Novo Servico"}</h2>
      </div>
      <form class="modal-body" id="serviceForm">
        <div class="split">
          <div class="field">
            <label>Nome</label>
            <input name="title" required value="${escapeHtml(service.title || "")}" />
          </div>
          <div class="field">
            <label>Preco por hora</label>
            <input name="price" type="number" min="0" step="0.01" required value="${escapeHtml(service.price || "")}" />
          </div>
        </div>
        <div class="split">
          <div class="field">
            <label>Categoria</label>
            <input name="category" required value="${escapeHtml(service.category || "")}" />
          </div>
          <div class="field">
            <label>Disponibilidade</label>
            <input name="availability" value="${escapeHtml(service.availability || "A combinar")}" />
          </div>
        </div>
        <div class="field">
          <label>Descricao</label>
          <textarea name="description" required>${escapeHtml(service.description || "")}</textarea>
        </div>
        <div class="modal-actions">
          <button class="btn teal" type="submit">Salvar</button>
          <button class="btn gray" type="button" data-close>Sair</button>
        </div>
      </form>
    </section>
  `;
  document.body.appendChild(modal);
  modal.querySelector("[data-close]").addEventListener("click", () => modal.remove());
  modal.querySelector("#serviceForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    payload.price = Number(payload.price);
    if (service.id) {
      await api.put(`/api/services/${service.id}`, payload);
    } else {
      await api.post("/api/services", payload);
    }
    modal.remove();
    await renderProviderServices();
  });
}

function bindRatingActions() {
  document.querySelectorAll("[data-rate]").forEach((button) => {
    button.addEventListener("click", () => renderRatingModal(button.dataset.rate));
  });
}

function renderRatingModal(requestId) {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <section class="modal">
      <div class="modal-head"><h2>Avaliar servico</h2></div>
      <form class="modal-body" id="ratingForm">
        <div class="field">
          <label>Estrelas</label>
          <select name="stars">
            <option value="5">5 estrelas</option>
            <option value="4">4 estrelas</option>
            <option value="3">3 estrelas</option>
            <option value="2">2 estrelas</option>
            <option value="1">1 estrela</option>
          </select>
        </div>
        <div class="field">
          <label>Comentario</label>
          <textarea name="comment" placeholder="Conte como foi a experiencia"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn gold" type="submit">Avaliar</button>
          <button class="btn gray" type="button" data-close>Sair</button>
        </div>
      </form>
    </section>
  `;
  document.body.appendChild(modal);
  modal.querySelector("[data-close]").addEventListener("click", () => modal.remove());
  modal.querySelector("#ratingForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post("/api/ratings", { requestId, ...payload });
      modal.remove();
      await renderClientOrders("Avaliacao registrada.");
    } catch (error) {
      alert(error.message);
    }
  });
}

async function routeByRole() {
  if (!state.user) {
    renderAuth();
    return;
  }

  if (state.user.role === "provider") {
    await renderProviderHome();
  } else {
    await renderClientHome();
  }
}

routeByRole().catch(() => {
  logout();
});
