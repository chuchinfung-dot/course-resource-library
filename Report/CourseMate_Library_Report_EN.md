# EME4172 Server Installation and Programming

## EA Mini Project Report

# CourseMate Library: A Course Learning Resource Sharing Platform

**Group Members:** So Long Yin (250195835) / Chan Long Yan (250266838)

**Class:** 2A

**Subject:** EME4172 Server Installation and Programming

**Date:** November 2026

---

## Abstract

CourseMate Library is a sharing platform for course learning resources. Visitors can browse, search and filter resources; registered users can create, edit and delete the resources they share; administrators can manage every user's resources. The system uses native HTML, CSS and JavaScript for the frontend, a Flight PHP REST API for the backend, and MariaDB to store users, resources and login tokens. The backend protects authenticated operations with password hashing, random bearer tokens, role checks and owner checks.

This report documents the system design, database structure, API, feature demonstration, test results and the Ubuntu Server deployment. The complete source code, database export and screenshots are organised into a submission folder as required by the assignment.

---

## 1. Project Introduction and Objectives

### 1.1 Background

When preparing for tests and examinations, students often keep useful course notes, teaching websites and videos in their own bookmarks or chat records. These materials are hard to search and hard to share with classmates. CourseMate Library gathers these links in one place so that students can find learning materials by subject, resource type and keyword.

### 1.2 Project Objectives

1. Build a responsive interface that works in desktop and mobile browsers.
2. Let the frontend communicate with a REST API through HTTP requests and JSON responses.
3. Implement create, read, update and delete (CRUD) operations on resources.
4. Implement registration, login, logout, password hashing and bearer-token authentication.
5. Distinguish ordinary users from administrators, allowing only the owner or an administrator to modify a resource.
6. Validate input in appropriate places on both the backend and the frontend, and report success or failure with clear messages.
7. Run on Ubuntu Server with Apache, PHP and MariaDB.

### 1.3 Scope

The first version only shares external links. It does not provide file upload, payment, password reset, email verification or a complex subject-management feature. These features are listed under "Future Work" to keep the project scope manageable.

---

## 2. System Design

### 2.1 System Architecture

```text
User's browser
  │  HTML / CSS / JavaScript
  │  HTTP requests, JSON responses, bearer token
  ▼
Apache + PHP (Flight PHP REST API)
  │  PDO parameterised queries
  ▼
MariaDB (users, resources, api_tokens)
```

The frontend and the API are served by the same Apache site: the frontend is at `/frontend/` and the API is at `/API/{STUDENT_ID_1}/{STUDENT_ID_2}/`. Both student IDs appear in the page header, the page footer and every API path.

### 2.2 Directory Structure

```text
frontend/
  index.html          Interface structure
  styles.css          Responsive layout
  src/config.mjs      Student IDs and API path configuration
  src/core.mjs        API client, input validation, URL safety checks
  src/app.mjs         Interface interactions, login state, CRUD operations
API/
  index.php           Flight front controller
  .htaccess           URL rewriting, blocks Composer and sensitive files
PHP/
  api.php             API routes, authentication, validation and database access
  schema.sql          MariaDB tables
  seed.php            Demo users and resources
  create-admin.php    Interactive administrator creation
tests/
  api.integration.test.mjs    Live API integration tests
deploy/
  apache-course-library.conf.example  Apache virtual host example
  README.md                          Ubuntu Server deployment notes
```

### 2.3 Database Design

The database is named `course_library` and uses `utf8mb4` encoding. It has three tables.

**users**

| Column | Type | Description |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | User ID |
| username | VARCHAR(32) UNIQUE | Login name |
| password_hash | VARCHAR(255) | Hash produced by `password_hash()` |
| role | ENUM('user','admin') | User role |
| created_at | DATETIME | Creation time |

**resources**

| Column | Type | Description |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | Resource ID |
| title | VARCHAR(200) | Resource title |
| subject | VARCHAR(30) | Subject category |
| type | VARCHAR(30) | Resource type |
| description | VARCHAR(5000) | Description |
| url | VARCHAR(2048) | HTTP/HTTPS link |
| owner_id | BIGINT UNSIGNED FK | Sharer, references users.id |
| created_at / updated_at | DATETIME | Creation and update time |

**api_tokens**

| Column | Type | Description |
| --- | --- | --- |
| token_hash | CHAR(64) PK | SHA-256 hash of the token; the raw token is not stored |
| user_id | BIGINT UNSIGNED FK | Owning user |
| expires_at | DATETIME | Expires after 12 hours |
| created_at | DATETIME | Creation time |

Relationships: a user can own many resources and many tokens; deleting a user deletes the related resources and tokens via `ON DELETE CASCADE`. The `resources` table also has indexes on `created_at, id` and `subject, type` to support list ordering and filtering.

### 2.4 REST API Design

Every API path begins with `/API/250195835/250266838/`. Invalid paths, including a wrong student-ID order, return `404` so that valid path combinations are not revealed.

| Method and path | Access | Function |
| --- | --- | --- |
| `POST .../auth/register` | Public | Create an ordinary user, returns `201` |
| `POST .../auth/login` | Public | Verify the password, returns a token and user data |
| `GET .../auth/me` | Bearer token | Return the current user |
| `POST .../auth/logout` | Bearer token | Revoke the current token |
| `GET .../resources?search=&subject=&type=` | Public | Resource list, search and filtering |
| `GET .../resources/{id}` | Public | A single resource |
| `POST .../resources` | Bearer token | Create a resource, returns `201` |
| `PUT .../resources/{id}` | Owner or administrator | Update a resource |
| `DELETE .../resources/{id}` | Owner or administrator | Delete a resource |

Successful responses use the format `{"data": ...}`; error responses use `{"error":{"message":"..."}}`. Common status codes: `201` created, `401` not logged in or invalid token, `403` insufficient permission, `404` not found, `409` duplicate username, `422` invalid input, `500` unexpected server error.

Subjects are fixed to "Information Technology, Mathematics, Science, Other"; resource types are fixed to "Course, Teaching Website, Video, Notes". Titles are at most 200 characters, descriptions at most 5000 characters, and URLs must be HTTP or HTTPS.

### 2.5 Authentication and Authorization

1. On registration, the password is stored with `password_hash($password, PASSWORD_DEFAULT)`; the API never returns the password or its hash.
2. On login, the password is checked with `password_verify()`. On success a token of 32 random bytes (256 bits) is generated.
3. The database stores only the SHA-256 hash of the token, with a 12-hour expiry.
4. Routes that require login read the token from `Authorization: Bearer ...` and look up the unexpired token and its user.
5. Before modifying or deleting a resource, the API checks `role === 'admin'` or `user.id === resource.owner_id`; an ordinary user modifying someone else's resource gets `403`.
6. Logout deletes the current token; reusing the same token afterwards returns `401`.

### 2.6 Frontend Design

- A single-page interface using native `<dialog>` elements for login, registration, create/edit and resource details.
- Both student IDs appear in the header and the footer; the header shows the logged-in name and role.
- The resource list renders card-like rows with subject and type tags, title, description, sharer and action buttons.
- Keyword input has a 300 ms debounce; subject and type changes reload immediately.
- The frontend validates username, password byte length, title, description, subject, type and URL before sending data to the API; the backend still validates independently.
- Resource links accept only absolute HTTP/HTTPS URLs and open in a new tab with `rel="noopener noreferrer"`, avoiding unsafe links such as `javascript:`.
- All server text is written with `textContent`, so user input is never executed as HTML.
- The login token is kept only in the current tab's `sessionStorage`, never in the URL or cookies.
- On `401`, the client clears the local token, returns to the guest state and prompts the user to log in again.

---

## 3. Feature Demonstration

The following screenshots are ordered by demonstration sequence. The student IDs in the screenshots are 250195835 and 250266838.

### Figure 1: Guest home page

![Guest home page](../images/01-home-guest.png)

A guest who is not logged in can see all resources. The header and footer clearly show both members' full student IDs; the left side has keyword, subject and type filters, and the right side shows the resource count and list. When not logged in, only "Open resource" is shown; edit and delete are not displayed.

### Figure 2: Search and filtering

![Search and filtering](../images/02-filter-search.png)

After entering the keyword `MDN`, subject "Information Technology" and type "Teaching Website" together, the list shows only the matching MDN resource and displays "Found 1 learning resource". This demonstrates the frontend turning the filter conditions into API query parameters, which the backend handles with parameterised queries.

### Figure 3: Registration form

![Registration form](../images/03-register-form.png)

Entering a username and password in registration mode. The form hints that the username accepts only 3 to 32 ASCII letters, numbers or underscores, and that the password is 8 to 72 UTF-8 bytes. The password is hidden with `type="password"`.

### Figure 4: Registration success

![Registration success](../images/04-register-success.png)

After a successful registration, the API returns `201` and the new user data; the interface shows "Account created, please log in with the new account." and switches to login mode. A new account is always a `user`; users cannot register themselves as administrators.

### Figure 5: Login failure

![Login failure](../images/05-login-error.png)

When the password is wrong, the API returns `401` and the interface shows "Incorrect username or password." inside the form without revealing which field is wrong. This follows the security practice of avoiding account enumeration.

### Figure 6: Managing your own resource after login

![Managing your own resource](../images/06-my-resource.png)

After logging in as `demo_student`, search for `OpenStax`. This resource is shared by `demo_student`, so the list shows "Edit" and "Delete"; for resources shared by other users these two buttons do not appear. The actual permission is still checked by the API on every request.

### Figure 7: Create resource form

![Create resource form](../images/07-create-form.png)

A logged-in user presses "＋ Share resource" and fills in title, subject, type, description and URL. The form validates in the browser first, then `POST`s JSON to `.../resources`.

### Figure 8: Create success

![Create success](../images/08-created-resource.png)

The API returns `201` and the new resource record; the interface shows "Resource published." and the list reloads immediately to show the new resource. The new resource's `owner_id` is taken by the API from the token; the frontend cannot specify the owner.

### Figure 9: Resource details

![Resource details](../images/09-resource-detail.png)

Pressing the resource title opens a dialog with the full description, subject, type, sharer and an "Open resource" link. The owner or an administrator additionally sees "Edit resource" and "Delete" buttons.

### Figure 10: Edit resource

![Edit resource](../images/10-edit-form.png)

The edit form is pre-filled with the existing data. Here the title is changed to "Docker + MariaDB learning notes (updated)" and the description is modified; submitting uses `PUT .../resources/{id}`.

### Figure 11: Update success

![Update success](../images/11-resource-updated.png)

After a successful update, the list shows the new title and "Resource changes saved.". The API allows only the owner or an administrator to update; other users receive `403`.

### Figure 12: Frontend input validation

![Frontend input validation](../images/12-validation-errors.png)

Submitting with no data shows a specific error under each field, including title, subject, type, description and URL. This reduces invalid operations before a request is sent; the backend still validates independently, so the frontend cannot be the only check.

### Figure 13: Delete success

![Delete success](../images/13-resource-deleted.png)

After pressing "Delete" and confirming, the API returns `{"deleted":true}`, the list reloads, the resource disappears and the interface shows "Resource deleted.". Deletion is permanent, so the frontend asks for confirmation first.

### Figure 14: Expired login state

![Expired login state](../images/14-expired-session.png)

After placing an invalid token into `sessionStorage` and reloading, `GET .../auth/me` returns `401`. The frontend clears the local token, restores the guest view and shows "Login expired, please log in again.". This demonstrates the handling of expired or invalid tokens.

### Figure 15: Administrator view

![Administrator view](../images/15-admin-view.png)

After logging in as `demo_admin`, the header shows "(Administrator)". An administrator can see "Edit" and "Delete" on a resource shared by `demo_teacher` without owning it, demonstrating role permissions. An ordinary user only sees these two buttons on their own resources; the API also rejects unauthorised requests.

### Figure 16: Logout

![Logout](../images/16-logged-out.png)

Logout calls `POST .../auth/logout` to revoke the current token, the frontend clears `sessionStorage`, and the interface returns to the guest state. Reusing the same token afterwards returns `401`.

### Figure 17: Mobile layout

![Mobile layout](../images/17-mobile-home.png)

In a 390 × 844 mobile viewport, the header, student IDs, introduction, filters and resource list reflow into a single column, buttons keep a tappable size, and there is no horizontal scrolling.

### Figure 18: Mobile login dialog

![Mobile login dialog](../images/18-mobile-login.png)

The mobile login dialog uses the available width; the fields and buttons remain clearly visible. Pressing "Share resource" while logged out prompts for login first.

### Figure 19: API JSON response

![API JSON response](../images/19-api-json.png)

Opening `.../API/250195835/250266838/resources?subject=資訊科技` directly returns `{"data":[...]}`. This demonstrates that the REST API responds with JSON and that the URL contains both members' full student IDs. The screenshot shows public data only; no password or token hash appears.

---

## 4. Testing

### 4.1 Test Environment

| Item | Version |
| --- | --- |
| Ubuntu Server | 26.04.1 LTS |
| Apache | 2.4.66 |
| PHP | 8.5.11 (`pdo_mysql`, `mbstring`, `openssl`) |
| MariaDB | 11.8.6 |
| Composer | 2.9.5 |
| Node.js (test tooling) | 24.21.0 |

The deployment location is `/var/www/course-library`, the Apache site listens on `8081`, and the database is `course_library`. The same tests were also run locally with Docker (PHP 8.3 + MariaDB 11.4 + Apache 2.4).

### 4.2 Frontend Tests

Run from the project root:

```sh
node --test frontend/tests/*.test.mjs
```

Result: 11 tests pass. The tests cover:

- Allowing only absolute HTTP/HTTPS resource links and rejecting `javascript:`, `data:`, protocol-relative URLs and URLs with embedded credentials.
- Frontend validation of resource title, description, subject, type and URL.
- Username format and password UTF-8 byte length.
- API URLs preserving both student-ID path segments.
- The API client attaching the Bearer token and JSON Content-Type correctly and unwrapping `{data:...}`.
- API errors surfacing the server message and preserving the HTTP status code.
- Accessibility markup: error messages linked to fields, the detail-dialog heading, and the `hidden` rule.

### 4.3 API Integration Tests

Run on the VM against the live API:

```sh
API_ORIGIN='http://192.168.50.29:8081' \
STUDENT_ID_1='250195835' STUDENT_ID_2='250266838' \
node --test tests/api.integration.test.mjs
```

Result: 11 tests pass, 1 skipped. The skipped case is the automatic "expired token" test, because the test script needs a genuinely expired token; an expired token was instead inserted into the database and `GET .../auth/me` was manually verified to return `401` with `{"error":{"message":"Bearer token is invalid or expired."}}`.

Verified API behaviours include:

- Invalid registration and login return `400`/`401`/`422`.
- Registration returns `201`; login returns a token and user data.
- `auth/me` correctly identifies the logged-in user.
- Missing or invalid bearer tokens are rejected (`401`/`403`).
- All four subjects and four resource types can be created.
- List, single resource, keyword, subject, type and combined filters are correct.
- Invalid title, subject, type and URL are rejected (`422`).
- Another user cannot modify or delete someone else's resource (`403`).
- The owner can update and delete their resource; reading after deletion returns `404`.
- The same token cannot be used after logout.
- An administrator can update and delete another user's resource (verified separately with `demo_admin`).
- Error responses are always JSON, and successful responses contain only `data`.

### 4.4 Issues Found and Fixed During Deployment

Under Apache, the VM's PHP 8.5 could not allocate executable memory for PCRE JIT, and Flight's router emitted a `preg_replace_callback(): Allocation of JIT memory failed` warning. Flight converts the warning into an exception, making the API return `500`. Because Flight's router regular expressions do not need JIT, `API/index.php` sets `ini_set('pcre.jit', '0')` at startup. After the fix the API returned `200` on the VM and the full integration suite passed.

---

## 5. Deployment

### 5.1 Deployment Results on the VM

- Project location: `/var/www/course-library`
- Site: `http://192.168.50.29:8081/frontend/`
- API root: `http://192.168.50.29:8081/API/250195835/250266838/`
- Apache virtual host: `/etc/apache2/sites-available/course-library.conf`
- Firewall: UFW allows `8081/tcp`
- The VM's IP is assigned by DHCP; check `hostname -I` before the demonstration. If the IP changes, the frontend and API URLs must be updated accordingly.
- The `PHP/` directory is denied direct HTTP access by both `.htaccess` and the Apache `<Directory>` rule; it was verified to return `403`.
- A wrong student-ID combination (for example `/API/1/2/`) returns `404` and does not reveal a valid path.

### 5.2 Environment Variables

The Apache virtual host provides the following variables with `SetEnv`; credentials are not written into the code or version control:

```text
STUDENT_ID_1=250195835
STUDENT_ID_2=250266838
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=course_library
DB_USER=course_app
DB_PASSWORD=（kept only in the VM's Apache configuration）
```

The database application user has only `SELECT`, `INSERT`, `UPDATE`, `DELETE` permissions; it does not need permissions to create tables or manage users.

### 5.3 Reproduction Steps

1. On the VM, install Apache, PHP, `pdo_mysql`, Composer and MariaDB, and enable `mod_rewrite`.
2. Place `API/`, `PHP/` and `frontend/` in `/var/www/course-library`, and set ownership and read permissions.
3. In `API/`, run `composer install --no-dev --optimize-autoloader`.
4. Create the `course_library` database and a CRUD-only application user, and import `PHP/schema.sql`.
5. Configure the Apache virtual host's `SetEnv` and `AllowOverride All`, then reload Apache.
6. Set `SEED_USER_PASSWORD` and `SEED_ADMIN_PASSWORD` and run `php PHP/seed.php` to create the demo data; a production administrator can be created interactively with `php PHP/create-admin.php`. The CLI also needs the same database environment variables as Apache.
7. Open `/frontend/` in a browser, confirm the home page loads resources, and run the API integration tests.

### 5.4 Local Docker (Optional)

The project also provides `docker-compose.yml` and `docker/php.Dockerfile` to reproduce a PHP 8.3 + MariaDB 11.4 environment quickly on a machine without a VM. Copy `.env.example` to `.env`, set the student IDs and passwords, run `docker compose up -d`, then install the Composer dependencies, import the schema and run `PHP/seed.php`. Docker is used only for local development and screenshots; the formal demonstration uses the VM.

---

## 6. Security Considerations

1. **Passwords**: Uses PHP `password_hash()` and `password_verify()` and never stores plaintext; login and registration limit passwords to 8–72 bytes to avoid bcrypt's length problem.
2. **Tokens**: 256-bit random tokens, the database stores only the SHA-256 hash, 12-hour expiry, revoked on logout. Tokens are kept only in `sessionStorage`, never in the URL.
3. **Authorization**: Every modify and delete request is checked on the server for role and ownership; the visibility of frontend buttons is not the security boundary.
4. **SQL**: Uses PDO prepared statements throughout; the search string escapes `%`, `_` and `!` so a user cannot change the LIKE pattern.
5. **Output**: The frontend displays resource text with `textContent` to avoid XSS; the API never returns `password_hash` or token hashes.
6. **Input**: The backend validates subject, type, URL scheme, length and JSON format; error messages do not include SQL or stack traces.
7. **Deployment**: `PHP/` source, the schema and Composer files cannot be downloaded directly; `API/vendor` and sensitive files are blocked by `.htaccess`.
8. **Error logging**: Only the exception class and source file/line are logged; passwords, tokens and request content are not logged.
9. **HTTPS**: The VM demonstration uses HTTP on an isolated network; for real public use, HTTPS should be configured to prevent passwords and tokens from being intercepted in transit.

---

## 7. Limitations and Future Work

- Currently only external links are shared; there is no file upload. File storage and licence checks could be added later.
- No password reset, email verification, two-step verification or login rate limiting is provided.
- The resource list has no pagination; pagination or infinite scrolling is needed when the number of resources becomes large.
- The administrator has no separate user-management interface; currently it can only manage all resources.
- Demo resources depend on external websites, whose links may expire over time; they need periodic checking.
- The lecturer's report template still needs to be applied before submission; the demo account names in the screenshots can be replaced before the formal submission.
- The VM currently demonstrates on port `8081`; port 80/443 and a proper domain can be used for the formal submission.

---

## 8. Conclusion

CourseMate Library has completed the main assignment requirements: a responsive frontend, form validation, a Flight PHP REST API, MariaDB CRUD, password hashing, bearer tokens, role and ownership permissions, HTTP status codes and JSON error responses. The system runs on Ubuntu Server with Apache, PHP and MariaDB, and the frontend and API integration tests pass; the header, footer and every API path contain both members' full student IDs.

What remains is mainly pre-submission administrative work: applying the lecturer's report template, recording a demonstration video no longer than three minutes, and finalising the ZIP and database export. The code and demo data are already usable for these steps.

---

## Appendix A: Demo Accounts

| Username | Role | Purpose |
| --- | --- | --- |
| demo_teacher | user | Shares information technology, mathematics, science and notes resources |
| demo_student | user | Shares other resources, demonstrating owner permissions |
| demo_admin | admin | Demonstrates managing all resources |

Passwords are not written into this report or version control; they are provided in the local `.env` or the VM's deployment configuration. The demo accounts are for classroom demonstration only; before real use, a separate administrator should be created and the demo data removed.

## Appendix B: API Request Examples

```http
POST /API/250195835/250266838/auth/login
Content-Type: application/json

{"username":"demo_student","password":"********"}
```

```http
GET /API/250195835/250266838/resources?subject=資訊科技&type=教學網站
Authorization: Bearer <token>
```

```http
POST /API/250195835/250266838/resources
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Docker + MariaDB learning notes",
  "subject": "資訊科技",
  "type": "筆記",
  "description": "Deployment checklist",
  "url": "https://docs.docker.com/get-started/"
}
```

## Appendix C: Database Export

The submission folder includes a `database.sql` produced by `mysqldump`, containing the structure of `users`, `resources` and `api_tokens` and the demo data. The export contains no real password; demo account passwords are stored in hashed form.
