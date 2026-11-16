# 課伴庫前端

以原生 HTML、CSS 和 JavaScript 製作的繁體中文學習資源分享介面；不需安裝前端套件。

## 設定組員學號與 API

編輯 `src/config.mjs`：

```js
export const STUDENT_ID_1 = "250195835";
export const STUDENT_ID_2 = "250266838";
export const API_BASE_URL = "";
```

目前設定為組員學號 250195835 和 250266838。學號會顯示在頁首和頁尾，亦會放入預設 API 路徑。預設值會呼叫：

```text
../API/{STUDENT_ID_1}/{STUDENT_ID_2}/...
```

請由 `frontend/` 目錄提供網站，並確認 API 目錄在它的上一層。若伺服器的 API 掛載位置不同，將 `API_BASE_URL` 設為完整 API 前綴（包含兩個學號路徑），例如：

```js
export const API_BASE_URL = "/API/STUDENT_ID_1/STUDENT_ID_2";
```

介面依照 `{data: ...}` 與 `{error: {message}}` 讀取 JSON；若前後端使用不同來源，伺服器亦須允許該前端來源的跨來源請求。登入 token 僅保存在此分頁的 `sessionStorage`，並以 Bearer token 傳送。權限按 API 回傳的用戶角色及資源擁有者顯示；API 仍須自行驗證每次修改和刪除。

## 執行與測試

將 `frontend/` 放在可提供靜態檔案的網站伺服器下，以瀏覽器開啟 `index.html`。不建議直接以 `file://` 開啟，因為瀏覽器會限制模組載入及 API 請求。

在專案根目錄執行內建 Node.js 測試：

```sh
node --test frontend/tests/*.test.mjs
```
