import {
  buildApiUrl,
  createApiClient,
  isSafeExternalUrl,
  validateCredentials,
  validateResource,
} from "./core.mjs";
import { API_BASE_URL, STUDENT_ID_1, STUDENT_ID_2 } from "./config.mjs";

const byId = (id) => document.getElementById(id);
const sessionKey = "course-library-token";
const apiBase =
  API_BASE_URL.trim() ||
  `../API/${encodeURIComponent(STUDENT_ID_1)}/${encodeURIComponent(STUDENT_ID_2)}`;
const api = createApiClient({
  baseUrl: apiBase,
  tokenProvider: () => sessionStorage.getItem(sessionKey) || "",
});

const state = {
  user: null,
  authMode: "login",
  editingResourceId: null,
  requestNumber: 0,
  searchTimer: null,
};

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

function showMessage(message, kind = "success") {
  const region = byId("global-message");
  region.textContent = message;
  region.className = `global-message is-${kind}`;
  region.setAttribute("role", kind === "error" ? "alert" : "status");
  region.hidden = false;
}

function clearMessage() {
  const region = byId("global-message");
  region.hidden = true;
  region.textContent = "";
}

function setDialogError(id, message) {
  const region = byId(id);
  region.textContent = message || "";
  region.hidden = !message;
}

function dialogOpen(dialog) {
  if (!dialog.open) dialog.showModal();
}

function updateStudentIds() {
  for (const id of ["student-id-1", "footer-student-id-1"])
    byId(id).textContent = STUDENT_ID_1;
  for (const id of ["student-id-2", "footer-student-id-2"])
    byId(id).textContent = STUDENT_ID_2;
}

function updateAccountControls() {
  const loggedIn = Boolean(state.user);
  byId("account-name").hidden = !loggedIn;
  byId("account-name").textContent = loggedIn
    ? `${state.user.username}${state.user.role === "admin" ? "（管理員）" : ""}`
    : "";
  byId("login-open").hidden = loggedIn;
  byId("register-open").hidden = loggedIn;
  byId("logout-button").hidden = !loggedIn;
}

function clearSession() {
  sessionStorage.removeItem(sessionKey);
  state.user = null;
  updateAccountControls();
}

function authenticatedErrorMessage(error) {
  if (error?.status === 401 && state.user) {
    clearSession();
    return "登入已逾時，請重新登入。";
  }
  return error.message;
}

function canManage(resource) {
  return Boolean(
    state.user &&
      (state.user.role === "admin" ||
        String(state.user.id) === String(resource.owner_id)),
  );
}

function setResultsMessage(message, kind = "") {
  const region = byId("results-state");
  region.replaceChildren();
  region.className = `results-state${kind ? ` is-${kind}` : ""}`;
  region.setAttribute("role", "status");
  region.textContent = message;
}

function filtersPath() {
  const query = new URLSearchParams();
  const search = byId("search-input").value.trim();
  const subject = byId("subject-filter").value;
  const type = byId("type-filter").value;
  if (search) query.set("search", search);
  if (subject) query.set("subject", subject);
  if (type) query.set("type", type);
  const suffix = query.toString();
  return `resources${suffix ? `?${suffix}` : ""}`;
}

function addManageActions(actions, resource) {
  if (!canManage(resource)) return;

  const edit = element("button", "text-button", "編輯");
  edit.type = "button";
  edit.addEventListener("click", () => openResourceDialog(resource));

  const remove = element("button", "text-button text-button-danger", "刪除");
  remove.type = "button";
  remove.addEventListener("click", () => deleteResource(resource));
  actions.append(edit, remove);
}

function renderResource(resource) {
  const row = element("li", "resource-row");
  const categories = element("div", "resource-categories");
  categories.append(
    element("span", "subject-tag", resource.subject || "其他"),
    element("span", "type-tag", resource.type || "資源"),
  );

  const title = element("button", "resource-title", resource.title || "未命名資源");
  title.type = "button";
  title.addEventListener("click", () => openResourceDetails(resource.id));

  const summary = element(
    "p",
    "resource-description",
    resource.description || "分享者尚未提供簡介。",
  );
  const byline = element(
    "p",
    "resource-owner",
    `分享者：${resource.owner_name || "同學"}`,
  );
  const actions = element("div", "resource-actions");
  if (isSafeExternalUrl(resource.url)) {
    const link = element("a", "resource-link", "開啟資源");
    link.href = resource.url.trim();
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    actions.append(link);
  } else {
    actions.append(element("span", "invalid-link-note", "網址無效，暫不開啟"));
  }
  addManageActions(actions, resource);

  const content = element("div", "resource-content");
  content.append(categories, title, summary, byline);
  const marker = element("span", "resource-index");
  marker.setAttribute("aria-hidden", "true");
  row.append(marker, content, actions);
  return row;
}

function renderResources(resources) {
  const list = byId("resource-list");
  list.replaceChildren(...resources.map(renderResource));
  byId("resource-count").textContent = `共 ${resources.length} 項`;
  if (!resources.length) {
    setResultsMessage("沒有符合的資源。試試更換條件，或清除篩選。", "empty");
    const reset = element("button", "text-button empty-reset", "清除所有篩選");
    reset.type = "button";
    reset.addEventListener("click", clearFilters);
    byId("results-state").append(reset);
    return;
  }
  setResultsMessage(`找到 ${resources.length} 項學習資源。`);
}

function showResourceLoadError(error) {
  const list = byId("resource-list");
  list.replaceChildren();
  byId("resource-count").textContent = "";
  const region = byId("results-state");
  region.replaceChildren(
    element("p", "", `無法載入資源：${error.message}`),
  );
  const retry = element("button", "button button-secondary retry-button", "重新載入");
  retry.type = "button";
  retry.addEventListener("click", loadResources);
  region.append(retry);
  region.className = "results-state is-error";
  region.setAttribute("role", "alert");
}

async function loadResources() {
  const requestNumber = ++state.requestNumber;
  byId("resource-list").replaceChildren();
  byId("resource-count").textContent = "";
  setResultsMessage("正在載入資源…", "loading");
  try {
    const resources = await api.request(filtersPath());
    if (requestNumber !== state.requestNumber) return;
    if (!Array.isArray(resources))
      throw new Error("伺服器回應的資源清單格式無效。");
    renderResources(resources);
  } catch (error) {
    if (requestNumber === state.requestNumber)
      showResourceLoadError(new Error(authenticatedErrorMessage(error)));
  }
}

function clearFilters() {
  byId("filters-form").reset();
  clearMessage();
  loadResources();
}

function openAuthDialog(mode = "login") {
  setAuthMode(mode);
  setDialogError("auth-error", "");
  byId("auth-error").classList.remove("is-success");
  byId("auth-error").setAttribute("role", "alert");
  const form = byId("auth-form");
  form.reset();
  clearFieldErrors(form);
  dialogOpen(byId("auth-dialog"));
  byId("auth-username").focus();
}

function setAuthMode(mode) {
  state.authMode = mode;
  const registering = mode === "register";
  byId("auth-title").textContent = registering ? "建立你的帳戶" : "登入課伴庫";
  byId("auth-submit").textContent = registering ? "建立帳戶" : "登入";
  byId("auth-password").autocomplete = registering ? "new-password" : "current-password";
  byId("auth-password").minLength = registering ? 8 : 0;
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    const active = button.dataset.authMode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function clearFieldErrors(form) {
  form.querySelectorAll("[data-error-for]").forEach((message) => {
    message.textContent = "";
    message.hidden = true;
  });
  form.querySelectorAll("[aria-invalid=true]").forEach((input) => {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  });
}

function displayFieldErrors(form, errors) {
  clearFieldErrors(form);
  for (const [name, message] of Object.entries(errors)) {
    const input = form.elements.namedItem(name);
    const messageNode = form.querySelector(`[data-error-for="${name}"]`);
    if (!input || !messageNode) continue;
    messageNode.id = `${input.id}-error`;
    messageNode.textContent = message;
    messageNode.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", messageNode.id);
  }
  const firstInvalid = form.querySelector('[aria-invalid="true"]');
  if (firstInvalid) firstInvalid.focus();
}

async function submitAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const credentials = {
    username: form.elements.username.value,
    password: form.elements.password.value,
  };
  const errors = validateCredentials(credentials);
  displayFieldErrors(form, errors);
  setDialogError("auth-error", "");
  byId("auth-error").classList.remove("is-success");
  byId("auth-error").setAttribute("role", "alert");
  if (Object.keys(errors).length) return;

  const submit = byId("auth-submit");
  submit.disabled = true;
  try {
    if (state.authMode === "register") {
      const result = await api.request("auth/register", {
        method: "POST",
        body: credentials,
      });
      const user = result?.user || result;
      if (!user?.id || !user?.username || !user?.role)
        throw new Error("註冊回應缺少帳戶資料，請稍後再試。");
      byId("auth-username").value = user.username;
      byId("auth-password").value = "";
      setAuthMode("login");
      setDialogError("auth-error", "帳戶已建立，請使用新帳戶登入。");
      byId("auth-error").classList.add("is-success");
      byId("auth-error").setAttribute("role", "status");
      return;
    }

    const result = await api.request("auth/login", {
      method: "POST",
      body: credentials,
    });
    if (
      !result?.token ||
      !result?.user?.id ||
      !result?.user?.username ||
      !result?.user?.role
    )
      throw new Error("登入回應缺少帳戶資料，請稍後再試。");
    sessionStorage.setItem(sessionKey, result.token);
    state.user = result.user;
    updateAccountControls();
    byId("auth-dialog").close();
    clearMessage();
    showMessage(`已登入：${state.user.username}`);
    await loadResources();
  } catch (error) {
    setDialogError("auth-error", error.message);
    byId("auth-error").classList.remove("is-success");
    byId("auth-error").setAttribute("role", "alert");
  } finally {
    submit.disabled = false;
  }
}

async function restoreSession() {
  if (!sessionStorage.getItem(sessionKey)) return;
  try {
    const user = await api.request("auth/me");
    state.user = user?.user || user;
    if (!state.user?.id || !state.user?.username || !state.user?.role) {
      sessionStorage.removeItem(sessionKey);
      state.user = null;
      throw new Error("伺服器回應的帳戶資料格式無效。");
    }
    updateAccountControls();
  } catch (error) {
    sessionStorage.removeItem(sessionKey);
    state.user = null;
    updateAccountControls();
    showMessage("登入狀態已失效，請重新登入。", "error");
  }
}

async function logout() {
  const button = byId("logout-button");
  button.disabled = true;
  let logoutError;
  try {
    await api.request("auth/logout", { method: "POST" });
  } catch (error) {
    logoutError = error;
  } finally {
    sessionStorage.removeItem(sessionKey);
    state.user = null;
    updateAccountControls();
    button.disabled = false;
    await loadResources();
  }
  if (logoutError) {
    showMessage(`本機已登出，但伺服器未確認登出：${logoutError.message}`, "error");
  } else {
    showMessage("已登出。");
  }
}

function resourceFormValues(form) {
  return {
    title: form.elements.title.value.trim(),
    subject: form.elements.subject.value,
    type: form.elements.type.value,
    description: form.elements.description.value.trim(),
    url: form.elements.url.value.trim(),
  };
}

function openResourceDialog(resource = null) {
  if (!state.user) {
    showMessage("請先登入，再分享或編輯資源。", "error");
    openAuthDialog("login");
    return;
  }
  state.editingResourceId = resource?.id ?? null;
  const form = byId("resource-form");
  form.reset();
  clearFieldErrors(form);
  setDialogError("resource-form-error", "");
  byId("resource-dialog-title").textContent = resource ? "編輯資源" : "新增資源";
  byId("resource-submit").textContent = resource ? "儲存修改" : "發布資源";
  if (resource) {
    for (const key of ["title", "subject", "type", "description", "url"])
      form.elements[key].value = resource[key] || "";
  }
  dialogOpen(byId("resource-dialog"));
  byId("resource-title").focus();
}

async function submitResource(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = resourceFormValues(form);
  const errors = validateResource(values);
  displayFieldErrors(form, errors);
  setDialogError("resource-form-error", "");
  if (Object.keys(errors).length) return;

  const submit = byId("resource-submit");
  submit.disabled = true;
  const editing = state.editingResourceId !== null;
  const path = editing
    ? `resources/${encodeURIComponent(String(state.editingResourceId))}`
    : "resources";
  try {
    await api.request(path, { method: editing ? "PUT" : "POST", body: values });
    byId("resource-dialog").close();
    clearMessage();
    showMessage(editing ? "資源修改已儲存。" : "資源已發布。");
    state.editingResourceId = null;
    await loadResources();
  } catch (error) {
    setDialogError("resource-form-error", authenticatedErrorMessage(error));
  } finally {
    submit.disabled = false;
  }
}

async function deleteResource(resource) {
  if (!canManage(resource)) return;
  const confirmed = window.confirm(`確定刪除「${resource.title}」？此操作無法復原。`);
  if (!confirmed) return;
  try {
    const result = await api.request(
      `resources/${encodeURIComponent(String(resource.id))}`,
      { method: "DELETE" },
    );
    if (result?.deleted !== true) throw new Error("伺服器未確認資源已刪除。");
    clearMessage();
    showMessage("資源已刪除。");
    await loadResources();
  } catch (error) {
    showMessage(`無法刪除資源：${authenticatedErrorMessage(error)}`, "error");
  }
}

function renderDetails(resource) {
  const body = byId("detail-body");
  body.replaceChildren();
  byId("detail-title").textContent = resource.title || "未命名資源";

  const categories = element("div", "resource-categories detail-categories");
  categories.append(
    element("span", "subject-tag", resource.subject || "其他"),
    element("span", "type-tag", resource.type || "資源"),
  );
  const description = element(
    "p",
    "detail-description",
    resource.description || "分享者尚未提供簡介。",
  );
  const owner = element(
    "p",
    "resource-owner",
    `分享者：${resource.owner_name || "同學"}`,
  );
  body.append(categories, description, owner);
  const actions = element("div", "dialog-actions detail-actions");
  if (isSafeExternalUrl(resource.url)) {
    const link = element("a", "button button-primary", "開啟資源");
    link.href = resource.url.trim();
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    actions.append(link);
  } else {
    actions.append(element("span", "invalid-link-note", "網址無效，暫不開啟"));
  }
  if (canManage(resource)) {
    const edit = element("button", "button button-secondary", "編輯資源");
    edit.type = "button";
    edit.addEventListener("click", () => {
      byId("detail-dialog").close();
      openResourceDialog(resource);
    });
    actions.append(edit);
    const remove = element("button", "text-button text-button-danger", "刪除");
    remove.type = "button";
    remove.addEventListener("click", () => {
      byId("detail-dialog").close();
      deleteResource(resource);
    });
    actions.append(remove);
  }
  body.append(actions);
}

async function openResourceDetails(id) {
  const body = byId("detail-body");
  byId("detail-title").textContent = "資源內容";
  const loading = element("p", "results-state is-loading", "正在載入資源…");
  loading.setAttribute("role", "status");
  body.replaceChildren(loading);
  dialogOpen(byId("detail-dialog"));
  try {
    const resource = await api.request(`resources/${encodeURIComponent(String(id))}`);
    if (!resource || typeof resource !== "object")
      throw new Error("伺服器回應的資源資料格式無效。");
    renderDetails(resource);
  } catch (error) {
    const errorMessage = element(
      "p",
      "form-error",
      `無法載入資源：${authenticatedErrorMessage(error)}`,
    );
    errorMessage.setAttribute("role", "alert");
    byId("detail-title").textContent = "資源內容";
    body.replaceChildren(errorMessage);
    const retry = element("button", "button button-secondary", "重新載入");
    retry.type = "button";
    retry.addEventListener("click", () => openResourceDetails(id));
    body.append(retry);
  }
}

function wireInteractions() {
  document.querySelectorAll("[data-auth-open]").forEach((button) => {
    button.addEventListener("click", () => openAuthDialog(button.dataset.authOpen));
  });
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      setDialogError("auth-error", "");
      byId("auth-error").classList.remove("is-success");
      byId("auth-error").setAttribute("role", "alert");
      setAuthMode(button.dataset.authMode);
      clearFieldErrors(byId("auth-form"));
    });
  });
  document.querySelectorAll("[data-dialog-close]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });

  byId("auth-form").addEventListener("submit", submitAuth);
  byId("resource-form").addEventListener("submit", submitResource);
  for (const form of [byId("auth-form"), byId("resource-form")]) {
    form.addEventListener("input", (event) => {
      const input = event.target;
      if (!input.name) return;
      const error = form.querySelector(`[data-error-for="${input.name}"]`);
      if (error) {
        error.hidden = true;
        error.textContent = "";
      }
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    });
  }
  byId("logout-button").addEventListener("click", logout);
  byId("share-button").addEventListener("click", () => openResourceDialog());
  byId("clear-filters").addEventListener("click", clearFilters);
  byId("filters-form").addEventListener("submit", (event) => {
    event.preventDefault();
    clearTimeout(state.searchTimer);
    loadResources();
  });
  byId("search-input").addEventListener("input", () => {
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(loadResources, 300);
  });
  byId("subject-filter").addEventListener("change", loadResources);
  byId("type-filter").addEventListener("change", loadResources);
}

updateStudentIds();
updateAccountControls();
wireInteractions();
await restoreSession();
await loadResources();
