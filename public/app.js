const state = {
  token: sessionStorage.getItem("tradeflow-token"),
  instruments: [],
  orders: [],
  refreshTimer: null,
  pendingSubmission: null,
  submittingOrder: false,
  authMode: "login"
};

const elements = {
  authPanel: document.querySelector("#auth-panel"),
  landingPanel: document.querySelector("#landing-panel"),
  authForm: document.querySelector("#auth-form"),
  authError: document.querySelector("#auth-error"),
  authSubmit: document.querySelector("#auth-submit"),
  authHeading: document.querySelector("#auth-heading"),
  password: document.querySelector("#auth-password"),
  passwordHint: document.querySelector("#password-hint"),
  dashboard: document.querySelector("#dashboard"),
  pageTitle: document.querySelector("#page-title"),
  pageDescription: document.querySelector("#page-description"),
  appError: document.querySelector("#app-error"),
  appSuccess: document.querySelector("#app-success"),
  sessionControls: document.querySelector("#session-controls"),
  workspaceNav: document.querySelector("#workspace-nav"),
  sessionEmail: document.querySelector("#session-email"),
  instrumentRows: document.querySelector("#instrument-rows"),
  publicInstrumentRows: document.querySelector("#public-instrument-rows"),
  instrumentError: document.querySelector("#instrument-error"),
  instrumentSelect: document.querySelector("#instrument"),
  orderForm: document.querySelector("#order-form"),
  orderType: document.querySelector("#order-type"),
  sideInput: document.querySelector("#order-side"),
  quantity: document.querySelector("#quantity"),
  limitPrice: document.querySelector("#limit-price"),
  limitPriceField: document.querySelector("#limit-price-field"),
  submitOrder: document.querySelector("#submit-order"),
  orderRows: document.querySelector("#order-rows"),
  orderDetail: document.querySelector("#order-detail"),
  ordersEmpty: document.querySelector("#orders-empty"),
  positionRows: document.querySelector("#position-rows"),
  lastUpdated: document.querySelector("#last-updated")
};

function showNotice(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function clearNotice(element) {
  element.textContent = "";
  element.hidden = true;
}

function formatMoney(value) {
  const raw = String(value ?? "");
  const match = /^(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return "—";
  const integer = match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${integer}.${(match[2] ?? "").padEnd(2, "0").slice(0, 2)}`;
}

function formatQuantity(value) {
  const raw = String(value ?? "");
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return "—";
  return raw.includes(".") ? raw.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1") : raw;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function setTableMessage(tbody, columns, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columns;
  cell.className = "table-message";
  cell.textContent = message;
  row.append(cell);
  tbody.replaceChildren(row);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers ?? {});
  if (state.token) headers.set("Authorization", `Bearer ${state.token}`);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error("Could not reach the TradeFlow API. Check that the API server is running.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok) {
    const message = result?.error?.message;
    throw new Error(typeof message === "string" ? message : `The request failed (${response.status}).`);
  }
  return result;
}

function setAuthenticated(authenticated, email = "") {
  elements.landingPanel.hidden = authenticated;
  elements.authPanel.hidden = authenticated;
  elements.dashboard.hidden = !authenticated;
  elements.sessionControls.hidden = !authenticated;
  elements.workspaceNav.hidden = !authenticated;
  elements.sessionEmail.textContent = email;
  elements.pageTitle.textContent = authenticated ? "Your simulator desk" : "See every order step.";
  elements.pageDescription.textContent = authenticated
    ? "Manage simulated cash, positions, and orders from one clear workspace."
    : "Practice the workflow with fixed prices and simulated money—never a live market.";
}

function setAuthMode(mode) {
  state.authMode = mode;
  const registering = mode === "register";
  elements.authHeading.textContent = registering ? "Create your simulator account" : "Sign in to your simulator account";
  elements.authSubmit.textContent = registering ? "Create simulated account" : "Sign in";
  elements.password.autocomplete = registering ? "new-password" : "current-password";
  elements.passwordHint.textContent = registering
    ? "Use at least 12 characters. Passwords are stored as hashes."
    : "Use the password you registered with (12 characters minimum).";
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    const selected = button.dataset.authMode === mode;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  clearNotice(elements.authError);
}

function renderInstruments() {
  elements.instrumentRows.replaceChildren();
  elements.publicInstrumentRows.replaceChildren();
  elements.instrumentSelect.replaceChildren();

  if (state.instruments.length === 0) {
    setTableMessage(elements.instrumentRows, 4, "No seeded instruments are available.");
    setTableMessage(elements.publicInstrumentRows, 3, "No seeded instruments are available.");
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No instruments available";
    elements.instrumentSelect.append(option);
    elements.instrumentSelect.disabled = true;
    elements.submitOrder.disabled = true;
    return;
  }

  elements.instrumentSelect.disabled = false;
  elements.submitOrder.disabled = state.submittingOrder;
  for (const instrument of state.instruments) {
    const option = document.createElement("option");
    option.value = instrument.symbol;
    option.textContent = `${instrument.symbol} — ${instrument.name}`;
    elements.instrumentSelect.append(option);

    elements.instrumentRows.append(createInstrumentRow(instrument, true));
    elements.publicInstrumentRows.append(createInstrumentRow(instrument, false));
  }
}

function createInstrumentRow(instrument, includeAction) {
  const row = document.createElement("tr");
  const symbol = document.createElement("td");
  symbol.className = "symbol-cell";
  symbol.textContent = instrument.symbol;
  const name = document.createElement("td");
  name.className = "instrument-name";
  name.textContent = instrument.name;
  const price = document.createElement("td");
  price.className = "align-right";
  price.textContent = formatMoney(instrument.price);
  row.append(symbol, name, price);

  if (includeAction) {
    const action = document.createElement("td");
    const select = document.createElement("button");
    select.className = "use-instrument";
    select.type = "button";
    select.textContent = "Select";
    select.setAttribute("aria-label", `Select ${instrument.symbol} for an order`);
    select.addEventListener("click", () => {
      elements.instrumentSelect.value = instrument.symbol;
      elements.orderForm.scrollIntoView({ behavior: "smooth", block: "center" });
      elements.quantity.focus({ preventScroll: true });
    });
    action.append(select);
    row.append(action);
  }
  return row;
}

function renderPositions(positions) {
  elements.positionRows.replaceChildren();
  if (positions.length === 0) {
    setTableMessage(elements.positionRows, 4, "No simulated holdings yet.");
    return;
  }
  for (const position of positions) {
    const row = document.createElement("tr");
    for (const [value, className] of [
      [position.symbol, "symbol-cell"],
      [formatQuantity(position.quantity), "align-right"],
      [formatQuantity(position.reservedQuantity), "align-right"],
      [formatQuantity(position.availableQuantity), "align-right"]
    ]) {
      const cell = document.createElement("td");
      cell.className = className;
      cell.textContent = value;
      row.append(cell);
    }
    elements.positionRows.append(row);
  }
}

function safeStatusClass(status) {
  const known = new Set(["ACCEPTED", "PROCESSING", "FILLED", "REJECTED", "CANCELLED"]);
  return known.has(status) ? `status-${status.toLowerCase()}` : "";
}

function createStatus(status) {
  const badge = document.createElement("span");
  badge.className = `status ${safeStatusClass(status)}`;
  badge.textContent = status;
  return badge;
}

function addCell(row, value, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = value;
  row.append(cell);
  return cell;
}

function renderOrders(orders) {
  state.orders = orders;
  elements.orderRows.replaceChildren();
  elements.ordersEmpty.hidden = orders.length !== 0;
  if (orders.length === 0) {
    setTableMessage(elements.orderRows, 7, "Your simulated order history will appear here.");
    return;
  }

  for (const order of orders) {
    const row = document.createElement("tr");
    addCell(row, formatDate(order.createdAt));

    const instrument = document.createElement("td");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "order-link";
    open.textContent = order.symbol;
    open.setAttribute("aria-label", `Inspect order for ${order.symbol}`);
    open.addEventListener("click", () => void showOrderDetails(order.id));
    instrument.append(open);
    row.append(instrument);

    addCell(row, order.side);
    addCell(row, order.type);
    addCell(row, formatQuantity(order.quantity), "align-right");

    const statusCell = document.createElement("td");
    statusCell.append(createStatus(order.status));
    row.append(statusCell);

    const actionCell = document.createElement("td");
    if (order.status === "ACCEPTED") {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "cancel-button";
      cancel.textContent = "Cancel";
      cancel.setAttribute("aria-label", `Cancel ${order.symbol} order`);
      cancel.addEventListener("click", () => void cancelOrder(order.id));
      actionCell.append(cancel);
    } else {
      actionCell.textContent = "—";
    }
    row.append(actionCell);
    elements.orderRows.append(row);
  }
}

async function loadInstruments() {
  clearNotice(elements.instrumentError);
  try {
    const result = await request("/api/v1/instruments");
    state.instruments = result.instruments;
    renderInstruments();
  } catch (error) {
    showNotice(elements.instrumentError, error.message);
    setTableMessage(elements.instrumentRows, 4, "Instrument list could not be loaded.");
    setTableMessage(elements.publicInstrumentRows, 3, "Seeded prices could not be loaded.");
    if (state.instruments.length === 0) {
      elements.instrumentSelect.disabled = true;
      elements.submitOrder.disabled = true;
    }
  }
}

function schedulePendingRefresh() {
  if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
  const pending = state.orders.some((order) => order.status === "ACCEPTED" || order.status === "PROCESSING");
  if (pending && state.token) {
    state.refreshTimer = window.setTimeout(() => void refreshDashboard({ quiet: true }), 1800);
  }
}

async function refreshDashboard({ quiet = false } = {}) {
  if (!state.token) return;
  if (!quiet) clearNotice(elements.appError);
  try {
    const [account, orderPage] = await Promise.all([
      request("/api/v1/account"),
      request("/api/v1/orders?limit=50")
    ]);

    document.querySelector("#available-cash").textContent = formatMoney(account.availableCash);
    document.querySelector("#cash-balance").textContent = formatMoney(account.cashBalance);
    document.querySelector("#cash-reserved").textContent = formatMoney(account.cashReserved);
    renderPositions(account.positions);
    renderOrders(orderPage.orders);
    elements.lastUpdated.textContent = `Updated ${new Date().toLocaleTimeString()}`;
    const expandedOrderId = elements.orderDetail.dataset.orderId;
    if (!elements.orderDetail.hidden && expandedOrderId) {
      await showOrderDetails(expandedOrderId);
    }
    schedulePendingRefresh();
  } catch (error) {
    if (/unauthorized|token/i.test(error.message)) {
      signOut();
      showNotice(elements.authError, "Your session has expired. Sign in again to continue.");
      return;
    }
    if (!quiet) showNotice(elements.appError, error.message);
  }
}

async function showOrderDetails(orderId) {
  clearNotice(elements.appError);
  elements.orderDetail.dataset.orderId = orderId;
  elements.orderDetail.hidden = false;
  elements.orderDetail.textContent = "Loading order timeline…";
  try {
    const order = await request(`/api/v1/orders/${encodeURIComponent(orderId)}`);
    const wrapper = document.createElement("div");
    const header = document.createElement("div");
    header.className = "detail-heading";
    const title = document.createElement("div");
    const heading = document.createElement("h3");
    heading.textContent = `${order.symbol} ${order.side} · ${formatQuantity(order.quantity)}`;
    const subtitle = document.createElement("p");
    subtitle.textContent = `Order ${order.id}`;
    title.append(heading, subtitle);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "detail-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close order details");
    close.addEventListener("click", () => {
      elements.orderDetail.hidden = true;
      delete elements.orderDetail.dataset.orderId;
      elements.orderDetail.replaceChildren();
    });
    header.append(title, close);

    const list = document.createElement("ol");
    list.className = "timeline";
    for (const event of order.events) {
      const item = document.createElement("li");
      const eventType = String(event.type);
      const knownEvent = ["ACCEPTED", "PROCESSING", "FILLED", "REJECTED", "CANCELLED"].includes(eventType);
      item.classList.add(knownEvent ? `event-${eventType.toLowerCase()}` : "event-other");
      const eventTitle = document.createElement("strong");
      eventTitle.textContent = eventType;
      const time = document.createElement("time");
      time.dateTime = event.createdAt;
      time.textContent = formatDate(event.createdAt);
      item.append(eventTitle, time);
      if (event.details && Object.keys(event.details).length > 0) {
        const detail = document.createElement("span");
        detail.className = "event-detail";
        const entries = Object.entries(event.details).map(([key, value]) => `${key}: ${value}`);
        detail.textContent = entries.join(" · ");
        item.append(detail);
      }
      list.append(item);
    }

    wrapper.append(header, list);
    if (order.execution) {
      const execution = document.createElement("p");
      execution.className = "execution-note";
      execution.textContent = `Simulated execution: ${formatQuantity(order.execution.quantity)} at ${formatMoney(order.execution.price)}; fee ${formatMoney(order.execution.fee)}.`;
      wrapper.append(execution);
    }
    elements.orderDetail.replaceChildren(wrapper);
  } catch (error) {
    elements.orderDetail.textContent = "";
    elements.orderDetail.hidden = true;
    delete elements.orderDetail.dataset.orderId;
    showNotice(elements.appError, error.message);
  }
}

async function cancelOrder(orderId) {
  clearNotice(elements.appError);
  try {
    await request(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
    showNotice(elements.appSuccess, "Order cancelled. Its reservation has been released by the simulator.");
    await refreshDashboard({ quiet: true });
  } catch (error) {
    showNotice(elements.appError, error.message);
    await refreshDashboard({ quiet: true });
  }
}

function signOut() {
  if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
  state.token = null;
  state.orders = [];
  sessionStorage.removeItem("tradeflow-token");
  setAuthenticated(false);
  elements.orderDetail.hidden = true;
  elements.orderRows.replaceChildren();
  elements.positionRows.replaceChildren();
  clearNotice(elements.appSuccess);
  clearNotice(elements.appError);
}

document.querySelectorAll("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

elements.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice(elements.authError);
  elements.authSubmit.disabled = true;
  const form = new FormData(elements.authForm);
  const payload = {
    email: String(form.get("email")).trim(),
    password: String(form.get("password"))
  };
  try {
    const path = state.authMode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
    const result = await request(path, { method: "POST", body: JSON.stringify(payload) });
    state.token = result.token;
    sessionStorage.setItem("tradeflow-token", state.token);
    setAuthenticated(true, result.user.email);
    await refreshDashboard();
  } catch (error) {
    showNotice(elements.authError, error.message);
  } finally {
    elements.authSubmit.disabled = false;
  }
});

document.querySelector("#sign-out").addEventListener("click", signOut);
document.querySelector("#refresh").addEventListener("click", async () => {
  await loadInstruments();
  await refreshDashboard();
});

document.querySelectorAll("[data-side]").forEach((button) => {
  button.addEventListener("click", () => {
    const side = button.dataset.side;
    elements.sideInput.value = side;
    document.querySelectorAll("[data-side]").forEach((candidate) => {
      const selected = candidate.dataset.side === side;
      candidate.classList.toggle("is-selected", selected);
      candidate.setAttribute("aria-pressed", String(selected));
    });
    elements.submitOrder.textContent = `Submit simulated ${side.toLowerCase()}`;
  });
});

elements.orderType.addEventListener("change", () => {
  const isLimit = elements.orderType.value === "LIMIT";
  elements.limitPriceField.hidden = !isLimit;
  elements.limitPrice.required = isLimit;
  if (!isLimit) elements.limitPrice.value = "";
});

elements.orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice(elements.appError);
  clearNotice(elements.appSuccess);
  if (!elements.orderForm.reportValidity()) return;

  const payload = {
    symbol: elements.instrumentSelect.value,
    side: elements.sideInput.value,
    type: elements.orderType.value,
    quantity: elements.quantity.value.trim()
  };
  if (payload.type === "LIMIT") payload.limitPrice = elements.limitPrice.value.trim();

  const fingerprint = JSON.stringify(payload);
  if (!state.pendingSubmission || state.pendingSubmission.fingerprint !== fingerprint) {
    state.pendingSubmission = { fingerprint, key: crypto.randomUUID() };
  }

  state.submittingOrder = true;
  elements.submitOrder.disabled = true;
  try {
    const result = await request("/api/v1/orders", {
      method: "POST",
      headers: { "Idempotency-Key": state.pendingSubmission.key },
      body: JSON.stringify(payload)
    });
    state.pendingSubmission = null;
    elements.quantity.value = "";
    const order = result.order;
    showNotice(elements.appSuccess, `Order ${order.id.slice(0, 8)} accepted for simulation. Its status will update as the worker processes it.`);
    await refreshDashboard({ quiet: true });
    document.querySelector("#orders-heading").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showNotice(elements.appError, error.message);
  } finally {
    state.submittingOrder = false;
    elements.submitOrder.disabled = state.instruments.length === 0;
  }
});

async function initialize() {
  setAuthMode("login");
  await loadInstruments();
  if (!state.token) {
    setAuthenticated(false);
    return;
  }
  setAuthenticated(true);
  await refreshDashboard();
}

void initialize();
