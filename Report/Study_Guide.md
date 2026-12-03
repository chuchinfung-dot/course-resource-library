# 90 分鐘溫習指南 — 課伴庫 CourseMate Library

呢份係畀你上場之前睇嘅。目標唔係背，係**識得解釋**。每一個概念都配埋你 project 入面實際嘅嘢。

---

## 第一部分：6 個一定要識嘅概念（約 25 分鐘）

### 1. 點解個系統有三層？

**一句話**：唔同層做唔同嘢，改一邊唔使掂另一邊。

```
瀏覽器 (HTML/CSS/JS)  →  Apache + PHP (API)  →  MariaDB (資料庫)
   顯示同埋收資料          處理邏輯同守規矩         真正儲數據
```

**點同 tutor 講**：
> 「我哋分三層。前端只負責顯示同驗證，唔可以掂資料庫；後端負責判斷權限同埋所有規矩；資料庫淨係負責儲。所以改樣式唔會影響到資料庫，改資料庫結構都唔會影響到頁面。」

**你 project 嘅嘢**：`frontend/`（前端）、`PHP/api.php`（後端）、`database.sql`（資料庫）

---

### 2. HTTP 同 JSON 點樣行？

**一句話**：前端問一個問題（request），後端答一個答案（response），答案用 JSON 格式寫。

**例子 — 讀資源列表**：
```
前端問：GET /API/250195835/250266838/resources
後端答：200 OK
        {"data":[{"id":9,"title":"Cornell Notes", ...}]}
```

**格式一定要記住**：
| 情況 | 格式 |
|------|------|
| 成功 | `{"data": ...}` |
| 失敗 | `{"error":{"message":"..."}}` |

**狀態碼**（tutor 一定會問）：
| 碼 | 意思 | 你 project 幾時用 |
|----|------|------------------|
| 200 | 成功 | 讀到數據 |
| 201 | 已建立 | 註冊成功、新增資源成功 |
| 401 | 未登入／token 無效 | 冇帶 token、token 過期 |
| 403 | 有登入但冇權限 | 普通用戶改人哋嘅資源 |
| 404 | 唔存在 | 錯學號、資源冇咗 |
| 409 | 衝突 | 用戶名已被使用 |
| 422 | 資料唔合格 | 欄位留空、網址格式錯 |
| 500 | 伺服器錯誤 | 未預期嘅 exception |

**點同 tutor 講**：
> 「成功永遠返 `data`，失敗永遠返 `error.message`，前端唔使逐個 endpoint 自己諗格式。狀態碼我哋係分清楚嘅，例如 401 係冇登入、403 係有登入但冇權限。」

---

### 3. REST 同 CRUD

**一句話**：CRUD 就係資料嘅四種基本操作，REST 用四個 HTTP 方法對應佢。

| 操作 | HTTP 方法 | 你 project 嘅路由 | 權限 |
|------|-----------|------------------|------|
| **C**reate 新增 | POST | `/resources` | 要登入 |
| **R**ead 讀取 | GET | `/resources`、`/resources/{id}` | 公開 |
| **U**pdate 修改 | PUT | `/resources/{id}` | 係擁有者先得 |
| **D**elete 刪除 | DELETE | `/resources/{id}` | 係擁有者先得 |

**重要**：路徑一定有兩個學號 `/API/250195835/250266838/`。錯咗會返 404，唔會話畀你聽邊個先係啱。

**點同 tutor 講**：
> 「CRUD 全部用 REST 嘅四個方法對應。權限係喺伺服器度查嘅，唔係淨係前端唔顯示個掣——因為有人可以繞過前端直接打 API。」

---

### 4. 登入點樣運作？（最重要，一定會問）

**完整流程**，要識得由頭講到尾：

**註冊**：
1. 用戶打用戶名同密碼
2. 後端用 `password_hash($password, PASSWORD_DEFAULT)` 轉做 hash
3. 存入資料庫 — **資料庫入面冇明文密碼**

**登入**：
1. 用戶打用戶名同密碼
2. 後端用 `password_verify($密碼, $資料庫個hash)` 比對
3. 啱咗 → 生成 32 字節亂數 token
4. 資料庫只存 token 嘅 SHA-256 hash，12 小時後過期
5. 將原裝 token 返畀前端

**之後每次要求**：
1. 前端喺 `Authorization: Bearer <token>` header 度帶住個 token
2. 後端攞 token → 轉 hash → 去資料庫搵 → 檢查有冇過期
3. 搵到 → 知道你係邊個；搵唔到 → 返 401

**登出**：直接喺資料庫 `DELETE` 嗰個 token，即刻冇效。

**點同 tutor 講**：
> 「密碼淨係存 hash，伺服器都睇唔返轉頭。Token 本身有 256 bit，但資料庫淨係存佢嘅 SHA-256，就算資料庫俾人偷咗都用唔到。12 小時過期，登出即刻失效。」

---

### 5. 點解密碼要 hash，唔可以直接存？

| | 明文存 | hash 存 |
|---|--------|---------|
| 資料庫俾人偷咗 | 密碼即刻外洩 | 人哋攞到都用唔到 |
| 比對方法 | 直接比較 | `password_verify()` 自動處理 |

**要記住**：`password_hash()` 自動加 salt，所以兩個相同密碼出嚟嘅 hash 都唔同。呢個防彩虹表攻擊。

**仲有個位**：密碼限制 8-72 **byte**。要用 `strlen()`（計 byte）而唔係 `mb_strlen()`（計字），因為 bcrypt 密碼最長就係 72 byte。

---

### 6. 點解要用 prepared statement？（防 SQL injection）

**危險做法**（唔可以咁做）：
```php
$sql = "SELECT * FROM users WHERE username = '$username'";
```
如果用戶打 `' OR '1'='1`，個 SQL 會變：
```sql
SELECT * FROM users WHERE username = '' OR '1'='1'
```
→ 全部用戶嘅資料都畀人攞走。

**正確做法**（你 project 用緊）：
```php
$sql = "SELECT * FROM users WHERE username = :username";
$statement = $pdo->prepare($sql);
$statement->execute(['username' => $username]);
```
`:username` 係一個**佔位符**。用戶輸入永遠當係「一個值」，唔會被當成 SQL 程式碼。

**仲有一個位你 project 特別小心**：搜尋用 `LIKE '%關鍵字%'`，用戶輸入嘅 `%` `_` `!` 要轉義，唔係佢會變萬用字元。

**點同 tutor 講**：
> 「全部查詢都係用 parameter binding，用戶輸入永遠只係數據，唔會被當成 SQL。搜尋嘅 LIKE 萬用字元我哋都轉義咗。」

---

## 第二部分：報告逐節點講（約 25 分鐘）

你份報告用咗 lecturer 嘅 template。以下係每一節要講咩。

### 封面
- 課程代號、你哋兩個嘅名同學號、日期
- 講師最睇：**學號有冇寫啱**

### Project Summary（摘要）
呢度係成個 project 嘅「一頁精華」。講四樣嘢：
1. **呢個係咩**：課程資源分享平台，同學分享筆記、教學網站、影片連結
2. **邊個可以用**：訪客（瀏覽搜尋）／普通用戶（管理自己嘅）／管理員（管理全部）
3. **用咩技術**：前端原生 HTML/CSS/JS，後端 Flight PHP REST API，資料庫 MariaDB
4. **安全點做**：bcrypt 密碼 hash、12 小時 bearer token、每個 API 路徑兩個學號

**要背嘅數字**：9 個 API、6 個頁面、3 張資料表

### Basic Requirement 1 — 表單驗證
- **目的**：等訪客可以註冊，但要阻止唔合格嘅輸入
- **點做**：前端先驗證（畀用戶即時睇到），後端再驗證一次（先係真正嘅把關）
- **證據**：截圖顯示 422 狀態碼 + `{"error":{"message":...}}`
- **重點句**：「後端永遠唔信前端」

### Basic Requirement 2 — Token 狀態管理
- **目的**：證明你識管理登入狀態
- **點做**：登入成功後 token 存喺 `sessionStorage`（唔係 cookie），每次要求都帶 `Authorization: Bearer <token>`
- **幾時清除**：登出時、後端返 401 時
- **證據**：要交 DevTools → Application → Session Storage 嘅截圖
- **重點句**：「密碼從來唔會存喺前端，得 token 會存」

### Basic Requirement 3 — CRUD（最長嗰節）
分六格填：
1. **建資料庫**：講三張表 `users` / `resources` / `api_tokens` 同外鍵關係
2. **REST API**：Flight PHP，每個路徑有兩個學號
3. **Create**：新增資源，返 201
4. **Read**：讀列表同篩選
5. **Update**：修改，只有擁有者／管理員
6. **Delete**：刪除，同上

每格都要：**目的** + **截圖** + **相關 code**

### Basic Requirement 4 — 認證授權
- **目的**：證明密碼有 hash、token 有效、角色有權限
- **要示範四種情況**：
  1. 登入成功
  2. 缺／無效／過期 token → **401**
  3. 角色唔可以做嘅嘢 → **403**
  4. 登出
- **重點句**：「權限係伺服器查嘅，唔係前端話事」

### Additional Features（你有 6 個）
1. 響應式設計（880/640/390px 三個 breakpoint）
2. 300ms 搜尋防抖（debounce）
3. 角色權限管理
4. XSS 防護（只用 `textContent`，唔用 `innerHTML`）
5. 過期 session 自動處理
6. 自動化測試（11 前端 + 11 API）

### Workload Distribution（分工表）
- 每個人每一項嘅百分比
- **一定要記得**：底部嗰句「兩個人都要參與伺服器端程式」— 唔可以全部一個人做 API
- 總計要 50% / 50%

### Reference
6 條出處：Flight PHP、MariaDB、PHP Manual、MDN、OWASP SQL Injection、OWASP XSS

---

## 第三部分：講師常問嘅問題（約 25 分鐘）

### Q1. 點解用 Flight PHP，唔用 Laravel？
> 「呢個係 mini project，Flight 好輕，一個檔案就搞掂，冇多餘嘢。我哋想集中表現自己寫 REST API 同埋驗證、權限嘅邏輯，唔係表現識用框架。」

### Q2. 點解兩個學號都要喺 URL？
> 「brief 要求。我哋用一個 wrapper function `api_route()` 攞住所有路由，每條路徑都要過學號檢查，唔使逐條路徑自己寫。錯咗返 404，唔會畀人試到邊個係啱。」

### Q3. 前端驗證咗，點解後端都要再驗證？
> 「前端驗證只係畀用戶即時反饋。但有人可以繞過瀏覽器直接打 API，所以後端先係真正嘅把關。兩層驗證唔同規則會好難維護，所以我哋兩邊規則一致。」

### Q4. 點解 token 存喺 sessionStorage，唔係 cookie？
> 「Cookie 會自動附加喺每個請求度，容易畀 CSRF 攻擊。用 sessionStorage 同埋 Authorization header，瀏覽器唔會自動帶，要前端自己決定幾時帶，安全啲。」

### Q5. 如果資料庫洩露，損失幾多？
> 「密碼係 hash，用唔到。Token 都係 hash，用唔到。唯一風險係用戶名同埋資源內容外洩。所以真正要防嘅係 SQL injection 同埋權限漏洞。」

### Q6. 呢個 project 有咩不足？
誠實答，然後講你嘅計劃：
- 淨係分享連結，冇檔案上載
- 冇密碼重設、冇電郵驗證
- 資源列表冇分頁
- 管理員冇獨立嘅用戶管理介面
- 測試環境用 HTTP，公開要用 HTTPS

### Q7. 你點測試？
> 「前端用 Node 內建 test runner，11 個測試過晒，測 URL 安全、驗證規則、API 客戶端、無障礙標記。API 整合測試打真 server，11 過 1 略過（過期 token 要手動插入）。」

### Q8. SQL injection 你點防？
> 「全部 PDO parameter binding。另外搜尋用 `LIKE`，用戶輸入嘅 `%` `_` `!` 我哋轉義咗，唔畀佢變萬用字元。」

### Q9. XSS 你點防？
> 「前端 591 行全部用 `textContent`，一次 `innerHTML` 都冇。用戶輸入嘅標題就算有 `<script>` 都只會當文字顯示。」

### Q10. 點解要用 `hash_equals()` 比較學號？
> 「普通 `==` 比較字串會喺第一個唔同字元就返回，攻擊者可以靠時間差逐個字元估。`hash_equals()` 花固定時間比較，封呢個位。」

---

## 第四部分：30 秒開場白（背咗佢）

> 「我哋個 project 叫課伴庫，係一個課程資源分享平台。同學可以分享筆記、教學網站同影片連結，其他人可以按科目、類型同關鍵字去搜尋。
>
> 技術上係三層架構：前端用原生 HTML、CSS、JavaScript；後端係 Flight PHP 寫嘅 REST API；資料庫用 MariaDB，有三張表。
>
> 安全方面，密碼用 bcrypt hash，登入之後用 12 小時嘅 bearer token，權限係喺伺服器度查嘅——普通用戶只可以改自己嘅資源，管理員可以改全部。
>
> 前端有 11 個自動化測試，API 整合測試有 11 個過、1 個略過，全部喺 Ubuntu Server 上面跑通。」

---

## 第五部分：上場前 5 分鐘 checklist

- [ ] 記得兩個學號：250195835、250266838
- [ ] 記得三張表：users、resources、api_tokens
- [ ] 記得 9 個 API 端點
- [ ] 記得狀態碼：401 冇登入、403 冇權限、404 唔存在、422 資料錯
- [ ] 記得測試數字：11 + 11，1 個略過
- [ ] 記得三個角色：訪客、普通用戶、管理員
- [ ] 記得 3 個 breakpoint：880px、640px、390px
- [ ] 確認報告入面學號冇打錯
