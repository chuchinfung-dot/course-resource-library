# Course resource API

Flight PHP 3 REST API backed by MariaDB. Requests and responses use JSON; every response is wrapped as `{"data": ...}` or `{"error":{"message":"..."}}`.

## Deploy on Apache

Requirements: PHP 8.1+, `pdo_mysql`, Composer, MariaDB, Apache `mod_rewrite`, and either `AllowOverride All` for both `API/` and `PHP/` or equivalent Apache virtual-host rules. The `PHP/` access denial is a security requirement: with overrides enabled, `PHP/.htaccess` denies direct HTTP access; alternatively, enforce it in Apache configuration:

```apache
<Directory "/absolute/path/to/project/PHP">
    Require all denied
</Directory>
```

Do not deploy with the `PHP/` directory publicly readable. From the project root:

1. Install the backend dependency: `cd API && composer install --no-dev --optimize-autoloader`.
2. Create a MariaDB database and an application user with only the permissions needed by the app. Select that database, then import `PHP/schema.sql` (the SQL creates tables in the selected database). Set `DB_NAME` to that database name.
3. Configure the environment variables in the Apache virtual host or a protected server environment file. Do not put credentials in the repository or web root. Copy the variable names from `.env.example`; set the real `STUDENT_ID_1` and `STUDENT_ID_2`, plus `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. Both student IDs are mandatory, distinct, and must replace the example values. The API rejects paths with a different pair/order. Make the same database environment available to the CLI process when provisioning the administrator.
4. Ensure Apache serves the project root (or maps `/API/` to this directory), honors the `API/.htaccess` rewrite rules, enforces the `PHP/` denial above, and forwards the `Authorization` header to PHP. Use HTTPS for deployed use.
5. From a terminal with the database environment configured, run `php PHP/create-admin.php` from the project root to create the administrator interactively. The password is entered with terminal echo disabled; it is not accepted as a command-line argument, printed, or logged. The username must not already exist. Public registration always creates a `user`.

The `.env.example` file is a reference only and is not loaded by PHP. `API/.htaccess` routes API paths to the Flight front controller and blocks direct web access to Composer files; `PHP/.htaccess` denies direct HTTP access to PHP source, the schema, and the admin utility when Apache overrides are enabled. The explicit Apache `<Directory>` denial above is an equivalent enforcement option.

## Routes

Public routes begin with `/API/{STUDENT_ID_1}/{STUDENT_ID_2}`. Flight's request base is `/API` when `API/index.php` is the front controller, so Flight strips that prefix before matching; route registration therefore uses `/{STUDENT_ID_1}/{STUDENT_ID_2}/...` internally without changing the public URLs. JSON request bodies use `Content-Type: application/json`.

| Method and path | Access | Result |
| --- | --- | --- |
| `POST .../auth/register` | Public | `201`, `{username,password}`; returns `{id,username,role}` |
| `POST .../auth/login` | Public | `{username,password}`; returns `{token,user}` |
| `GET .../auth/me` | Bearer token | Current `{id,username,role}` |
| `POST .../auth/logout` | Bearer token | `{logged_out:true}` and revokes that token |
| `GET .../resources?search=&subject=&type=` | Public | Resource array |
| `GET .../resources/{id}` | Public | Resource record |
| `POST .../resources` | Bearer token | Create a resource owned by the caller (`201`) |
| `PUT .../resources/{id}` | Owner or admin | Replace the resource fields |
| `DELETE .../resources/{id}` | Owner or admin | `{deleted:true}` |

Resource bodies contain `title`, `subject`, `type`, `description`, and `url`. Subjects are `資訊科技`, `數學`, `科學`, `其他`; types are `課程`, `教學網站`, `影片`, `筆記`. URLs must use HTTP or HTTPS. Resource records include `id`, `title`, `subject`, `type`, `description`, `url`, `owner_id`, and `owner_name`. Only `search`, `subject`, and `type` filters are supported.

Registration usernames are 3-32 ASCII letters, numbers, or underscores. Passwords are 8-72 bytes. Tokens contain 256 random bits; only their SHA-256 hashes are stored, and they expire after 12 hours. A missing, invalid, or expired token returns `401`; an unauthorized resource change returns `403`; missing resources/routes return `404`; invalid input returns `422`; duplicate usernames return `409`. Password hashes are never included in an API response.

## Validation status

The Flight base-path behavior was checked against `flight/net/Request.php`, and a source-level route-normalization check exposed and then verified the route-prefix fix. The implementation was not executable in the authoring environment because PHP, Composer, and MariaDB clients are unavailable. Install/configure them on the target host before running API smoke tests; no PHP/API test pass is claimed. Unhandled exceptions log only their class and source basename/line; exception messages, traces, request data, passwords, and tokens are not logged.
