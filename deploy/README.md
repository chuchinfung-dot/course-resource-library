# Ubuntu Server 部署筆記

以下指令以 Ubuntu 24.04／26.04、Apache 2.4、PHP 8.1+、MariaDB 11 為例。請把 `REPLACE_...` 換成實際值，不要把真實密碼提交到版本控制。

## 1. 套件

```sh
sudo apt update
sudo apt install -y apache2 mariadb-server php php-cli php-mysql php-mbstring composer unzip
sudo a2enmod rewrite
sudo systemctl enable --now apache2 mariadb
```

## 2. 放置專案

```sh
sudo install -d -o "$USER" -g www-data -m 755 /var/www/course-library
rsync -a --exclude '.git' --exclude '.env' --exclude '.tools' \
  ./ /var/www/course-library/
cd /var/www/course-library/API
composer install --no-dev --optimize-autoloader
```

## 3. 資料庫

以 MariaDB 管理員建立資料庫和只有 CRUD 權限的應用用戶：

```sql
CREATE DATABASE course_library CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'course_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_APP_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON course_library.* TO 'course_app'@'localhost';
FLUSH PRIVILEGES;
```

匯入結構並建立示範資料：

```sh
sudo mariadb course_library < PHP/schema.sql
cd /var/www/course-library
STUDENT_ID_1=REPLACE_WITH_FIRST_STUDENT_ID \
STUDENT_ID_2=REPLACE_WITH_SECOND_STUDENT_ID \
DB_HOST=127.0.0.1 DB_PORT=3306 DB_NAME=course_library \
DB_USER=course_app DB_PASSWORD='REPLACE_WITH_APP_PASSWORD' \
SEED_USER_PASSWORD='REPLACE_WITH_DEMO_USER_PASSWORD' \
SEED_ADMIN_PASSWORD='REPLACE_WITH_DEMO_ADMIN_PASSWORD' \
php PHP/seed.php
```

正式管理員用互動式工具建立（CLI 也要有相同的 DB 環境變數）：

```sh
sudo -u www-data env \
  STUDENT_ID_1=REPLACE_WITH_FIRST_STUDENT_ID \
  STUDENT_ID_2=REPLACE_WITH_SECOND_STUDENT_ID \
  DB_HOST=127.0.0.1 DB_PORT=3306 DB_NAME=course_library \
  DB_USER=course_app DB_PASSWORD='REPLACE_WITH_APP_PASSWORD' \
  php PHP/create-admin.php
```

如果 `www-data` 沒有終端，改用有權讀取設定檔的部署用戶，從 SSH 終端執行。

## 4. Apache

把 `deploy/apache-course-library.conf.example` 複製到 `/etc/apache2/sites-available/course-library.conf`，填入學號、資料庫密碼和 ServerName，然後：

```sh
sudo chown root:www-data /etc/apache2/sites-available/course-library.conf
sudo chmod 640 /etc/apache2/sites-available/course-library.conf
sudo a2ensite course-library
sudo apache2ctl configtest
sudo systemctl reload apache2
```

如使用 UFW：

```sh
sudo ufw allow 8081/tcp
```

前端：`http://SERVER:8081/frontend/`
API：`http://SERVER:8081/API/{STUDENT_ID_1}/{STUDENT_ID_2}/`

## 5. 驗證

```sh
curl -i http://SERVER:8081/API/ID1/ID2/resources
curl -o /dev/null -w '%{http_code}\n' http://SERVER:8081/PHP/api.php   # 應為 403
curl -o /dev/null -w '%{http_code}\n' http://SERVER:8081/API/1/2/resources  # 應為 404
```

API 整合測試：

```sh
API_ORIGIN='http://SERVER:8081' \
STUDENT_ID_1='ID1' STUDENT_ID_2='ID2' \
node --test tests/api.integration.test.mjs
```

## 6. 注意

- `API/index.php` 已設定 `pcre.jit=0`，避免部分 Apache／PHP 版本因 PCRE JIT 記憶體限制回傳 500。
- `PHP/` 同時由 `.htaccess` 和 Apache `<Directory>` 拒絕，必須保持 `AllowOverride All`。
- 正式對外使用時應設定 HTTPS；不要把資料庫密碼放在版本控制、截圖或報告。
- 示範帳戶只供課堂使用，正式環境應建立獨立管理員並移除示範資料。
