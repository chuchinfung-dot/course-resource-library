export const SUBJECTS = ["資訊科技", "數學", "科學", "其他"];
export const RESOURCE_TYPES = ["課程", "教學網站", "影片", "筆記"];

export function buildApiUrl(baseUrl, path) {
  return `${String(baseUrl).replace(/\/+$/, "")}/${String(path).replace(/^\/+/, "")}`;
}

export function createApiClient({ baseUrl, tokenProvider = () => "", fetchImpl = fetch }) {
  return {
    async request(path, { method = "GET", body } = {}) {
      const headers = { Accept: "application/json" };
      const token = tokenProvider();
      if (token) headers.Authorization = `Bearer ${token}`;

      const options = { method, headers };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
      }

      const response = await fetchImpl(buildApiUrl(baseUrl, path), options);
      let payload;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const error = new Error(
          payload?.error?.message || `API request failed (${response.status || "unknown status"}).`,
        );
        error.status = response.status;
        throw error;
      }
      if (!payload || !Object.hasOwn(payload, "data")) {
        throw new Error("伺服器回應格式無效，請稍後再試。");
      }
      return payload.data;
    },
  };
}

export function isSafeExternalUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;

  try {
    const url = new URL(value.trim());
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function validateResource(fields) {
  const errors = {};
  const title = typeof fields?.title === "string" ? fields.title.trim() : "";
  const description =
    typeof fields?.description === "string" ? fields.description.trim() : "";
  const url = typeof fields?.url === "string" ? fields.url.trim() : "";

  if (!title) errors.title = "請輸入資源標題。";
  else if (Array.from(title).length > 200)
    errors.title = "標題不可超過 200 個字。";
  if (!SUBJECTS.includes(fields?.subject)) errors.subject = "請選擇有效科目。";
  if (!RESOURCE_TYPES.includes(fields?.type)) errors.type = "請選擇有效類型。";
  if (!description) errors.description = "請輸入資源簡介。";
  else if (Array.from(description).length > 5000)
    errors.description = "簡介不可超過 5000 個字。";
  if (!isSafeExternalUrl(url))
    errors.url = "請輸入以 http:// 或 https:// 開頭的有效網址。";

  return errors;
}

export function validateCredentials(fields) {
  const errors = {};
  const username = typeof fields?.username === "string" ? fields.username : "";
  const password = typeof fields?.password === "string" ? fields.password : "";
  const passwordBytes = new TextEncoder().encode(password).length;

  if (!username) errors.username = "請輸入使用者名稱。";
  else if (!/^[A-Za-z0-9_]{3,32}$/.test(username))
    errors.username = "使用者名稱須為 3 至 32 個 ASCII 英文字母、數字或底線。";
  if (!password) errors.password = "請輸入密碼。";
  else if (passwordBytes < 8)
    errors.password = "密碼至少需要 8 個 UTF-8 位元組。";
  else if (passwordBytes > 72)
    errors.password = "密碼不可超過 72 個 UTF-8 位元組。";

  return errors;
}
