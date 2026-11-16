# 課伴庫

課程學習資源分享平台。訪客可以瀏覽及搜尋資源，普通用戶可以管理自己分享的資源，管理員可以管理所有資源。

組員學號：**250195835 ／ 250266838**

## 目前進度

已完成並在 Ubuntu Server VM 驗證：

- 響應式 HTML／CSS／JavaScript 前端、表單驗證和清楚的錯誤提示。
- Flight PHP REST API、MariaDB CRUD、搜尋和篩選。
- 密碼雜湊、隨機 Bearer token、12 小時到期、登出撤銷。
- 普通用戶／管理員角色和資源擁有者權限。
- 前端 11 個測試和 API 11 個整合測試通過；過期 token 另外手動驗證。
- 9 項示範資源、3 個示範帳戶和 19 張功能截圖。
- 項目報告草稿和資料庫匯出。

提交前仍需處理：

- 補上組員姓名、班別和講師提供的正式報告範本。
- 錄製不超過 3 分鐘的示範影片，放入提交資料夾的 `Demo Video/`。
- 按講師要求最後檢查 ZIP 結構和檔名。

## 項目內容

- `frontend/`：網頁介面和前端測試，詳見 [前端說明](frontend/README.md)。
- `API/`：Flight PHP 前端控制器、Composer 設定和部署說明，詳見 [API 說明](API/README.md)。
- `PHP/`：API 實作、資料表結構、示範資料和建立管理員的程式。
- `tests/`：連接實際伺服器的 API 整合測試，詳見 [測試說明](tests/README.md)。
- `Report/`：[項目報告](Report/項目報告.md)和 Word 版本。
- `Demo/`：3 分鐘示範影片流程建議。
- `images/`：功能示範截圖。
- `docker-compose.yml`、`docker/`：本機 Docker 開發環境（可選）。
- `deploy/`：Ubuntu Server 的 Apache 設定範例和部署筆記。

## 已部署的 VM

- 前端：<http://192.168.50.29:8081/>（根路徑會轉到 `/frontend/`）
- API：<http://192.168.50.29:8081/API/250195835/250266838/>
- 專案位置：`/var/www/course-library`
- Apache 網站設定：`/etc/apache2/sites-available/course-library.conf`
- 防火牆已允許 `8081/tcp`

> VM 使用 DHCP，IP 可能隨網絡改變。示範前在 VM 執行 `hostname -I` 確認；下面的指令也要用當時的 IP。

VM 使用 Ubuntu 26.04.1 LTS、Apache 2.4.66、PHP 8.5.11、MariaDB 11.8.6、Composer 2.9.5。`API/index.php` 已設定 `pcre.jit=0`，避免部分 Apache／PHP 版本因 PCRE JIT 記憶體限制而回傳 500。

## 本機 Docker（可選）

需要 Docker Desktop。複製 `.env.example` 為 `.env`，填入學號和本機密碼，然後：

```sh
set -a; . ./.env; set +a
docker compose up -d
docker compose exec web composer install --no-dev --optimize-autoloader --working-dir=/var/www/html/API
docker compose exec -T db sh -c 'exec mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" "$MARIADB_DATABASE"' < PHP/schema.sql
docker compose exec -T -e SEED_USER_PASSWORD="$SEED_USER_PASSWORD" \
  -e SEED_ADMIN_PASSWORD="$SEED_ADMIN_PASSWORD" web php PHP/seed.php
```

前端：<http://localhost:8080/frontend/>。`.env` 已被 `.gitignore` 忽略，不要提交。

## 在 Ubuntu Server 部署

1. 安裝 Apache、PHP 8.1+、`pdo_mysql`、Composer、MariaDB，啟用 `mod_rewrite`。
2. 把 `API/`、`PHP/`、`frontend/` 放到網站根目錄，例如 `/var/www/course-library`。
3. 在 `API/` 執行 `composer install --no-dev --optimize-autoloader`。
4. 建立資料庫和只有 CRUD 權限的應用用戶，匯入 `PHP/schema.sql`。
5. 在 Apache 虛擬主機設定 `STUDENT_ID_1`、`STUDENT_ID_2`、`DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER`、`DB_PASSWORD`，設定 `AllowOverride All`，並拒絕直接存取 `PHP/`。
6. 設定 `SEED_USER_PASSWORD`、`SEED_ADMIN_PASSWORD` 後執行 `php PHP/seed.php`；正式管理員用 `php PHP/create-admin.php` 互動式建立。
7. 用瀏覽器開啟 `/frontend/`，再執行 API 整合測試。

詳細說明見 [API 說明](API/README.md)。

## 示範帳戶

| 使用者名稱 | 角色 | 用途 |
| --- | --- | --- |
| `demo_teacher` | user | 分享資訊科技、數學、科學和筆記資源 |
| `demo_student` | user | 分享其他資源，示範擁有者權限 |
| `demo_admin` | admin | 示範管理所有資源 |

密碼只放在本機 `.env` 或 VM 的 Apache 設定，不寫入版本控制或報告。

## 測試

```sh
node --test frontend/tests/*.test.mjs

API_ORIGIN='http://192.168.50.29:8081' \
STUDENT_ID_1='250195835' STUDENT_ID_2='250266838' \
node --test tests/api.integration.test.mjs
```

API 測試需要已啟動的後端和測試資料庫；測試會建立兩個隨機帳戶，並在結束時刪除自己建立的資源。測試後可用資料庫管理員清理餘下的 `apitest...` 用戶。

## 資料庫

- 結構：`PHP/schema.sql`
- 完整匯出（結構 + 示範資料，不含 token）：`database.sql`
- 匯出已在獨立資料庫還原驗證（3 個用戶、9 項資源）。
