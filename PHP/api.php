<?php
declare(strict_types=1);

const API_SUBJECTS = ['資訊科技', '數學', '科學', '其他'];
const API_RESOURCE_TYPES = ['課程', '教學網站', '影片', '筆記'];

function api_json(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function api_success($data, int $status = 200): void
{
    api_json($status, ['data' => $data]);
}

function api_error(int $status, string $message): void
{
    api_json($status, ['error' => ['message' => $message]]);
}

function api_database(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST');
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME');
    $username = getenv('DB_USER');
    $password = getenv('DB_PASSWORD');
    if (!$host || !$name || !$username || $password === false) {
        throw new RuntimeException('Database environment is not configured.');
    }

    $pdo = new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}

function api_student_ids(): array
{
    $first = getenv('STUDENT_ID_1');
    $second = getenv('STUDENT_ID_2');
    if ($first === false || $second === false) {
        throw new RuntimeException('Student ID environment is not configured.');
    }
    $first = trim($first);
    $second = trim($second);
    if ($first === '' || $second === '' || $first === $second
        || str_starts_with($first, 'REPLACE_')
        || str_starts_with($second, 'REPLACE_')) {
        throw new RuntimeException('Student ID environment is not configured.');
    }
    return [$first, $second];
}

function api_check_student_ids(string $first, string $second): void
{
    [$expectedFirst, $expectedSecond] = api_student_ids();
    if (!hash_equals($expectedFirst, $first) || !hash_equals($expectedSecond, $second)) {
        api_error(404, '找不到這個 API 路徑。');
    }
}

function api_request_data(): array
{
    $body = file_get_contents('php://input');
    if ($body === false || strlen($body) > 65536) {
        api_error(422, '請求內容無效或過大。');
    }
    try {
        $value = json_decode($body, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        api_error(422, '請求內容必須是有效的 JSON。');
    }
    if (!is_object($value)) {
        api_error(422, '請求內容必須是 JSON 物件。');
    }
    return get_object_vars($value);
}

function api_required_string(array $data, string $key, int $maxLength, bool $allowEmpty = false): string
{
    if (!array_key_exists($key, $data) || !is_string($data[$key])) {
        api_error(422, "欄位「{$key}」必須是文字。");
    }
    $value = trim($data[$key]);
    if ((!$allowEmpty && $value === '') || api_string_length($value) > $maxLength) {
        api_error(422, "欄位「{$key}」不可留空或過長。");
    }
    return $value;
}

function api_required_password(array $data): string
{
    if (!isset($data['password']) || !is_string($data['password'])
        || strlen($data['password']) < 8 || strlen($data['password']) > 72) {
        api_error(422, '密碼必須為 8 至 72 個位元組。');
    }
    return $data['password'];
}

function api_string_length(string $value): int
{
    $count = preg_match_all('/./us', $value);
    return $count === false ? PHP_INT_MAX : $count;
}

function api_user_public(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'username' => $row['username'],
        'role' => $row['role'],
    ];
}

function api_bearer_token(): string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (!preg_match('/^Bearer ([a-f0-9]{64})$/i', $header, $matches)) {
        api_error(401, '需要有效的 Bearer token。');
    }
    return strtolower($matches[1]);
}

function api_authenticated_user(PDO $pdo): array
{
    $token = api_bearer_token();
    $hash = hash('sha256', $token);
    $statement = $pdo->prepare(
        'SELECT u.id, u.username, u.role, t.token_hash
         FROM api_tokens t
         INNER JOIN users u ON u.id = t.user_id
         WHERE t.token_hash = :token_hash AND t.expires_at > UTC_TIMESTAMP()
         LIMIT 1'
    );
    $statement->execute(['token_hash' => $hash]);
    $user = $statement->fetch();
    if (!$user) {
        api_error(401, 'Bearer token 無效或已過期。');
    }
    $user['id'] = (int) $user['id'];
    return $user;
}

function api_new_token(PDO $pdo, int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $statement = $pdo->prepare(
        'INSERT INTO api_tokens (token_hash, user_id, expires_at)
         VALUES (:token_hash, :user_id, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))'
    );
    $statement->execute([
        'token_hash' => hash('sha256', $token),
        'user_id' => $userId,
    ]);
    return $token;
}

function api_validate_resource(array $data): array
{
    $title = api_required_string($data, 'title', 200);
    $subject = api_required_string($data, 'subject', 30);
    $type = api_required_string($data, 'type', 30);
    $description = api_required_string($data, 'description', 5000, true);
    $url = api_required_string($data, 'url', 2048);
    if (!in_array($subject, API_SUBJECTS, true)) {
        api_error(422, '不支援這個科目。');
    }
    if (!in_array($type, API_RESOURCE_TYPES, true)) {
        api_error(422, '不支援這個資源類型。');
    }
    if (!filter_var($url, FILTER_VALIDATE_URL)
        || !in_array(strtolower((string) parse_url($url, PHP_URL_SCHEME)), ['http', 'https'], true)) {
        api_error(422, '網址必須是有效的 HTTP 或 HTTPS 網址。');
    }
    return [
        'title' => $title,
        'subject' => $subject,
        'type' => $type,
        'description' => $description,
        'url' => $url,
    ];
}

function api_resource_id(string $value): int
{
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        api_error(422, '資源 ID 必須是正整數。');
    }
    return $id;
}

function api_resource(PDO $pdo, int $id): ?array
{
    $statement = $pdo->prepare(
        'SELECT r.id, r.title, r.subject, r.type, r.description, r.url,
                r.owner_id, u.username AS owner_name
         FROM resources r
         INNER JOIN users u ON u.id = r.owner_id
         WHERE r.id = :id
         LIMIT 1'
    );
    $statement->execute(['id' => $id]);
    $row = $statement->fetch();
    if (!$row) {
        return null;
    }
    $row['id'] = (int) $row['id'];
    $row['owner_id'] = (int) $row['owner_id'];
    return $row;
}

function api_require_resource_manager(array $user, array $resource): void
{
    if ($user['role'] !== 'admin' && $user['id'] !== $resource['owner_id']) {
        api_error(403, '你只可以管理自己分享的資源。');
    }
}

function api_route(string $method, string $suffix, callable $handler): void
{
    Flight::route(
        $method . ' /@studentId1/@studentId2' . $suffix,
        function ($studentId1, $studentId2, ...$parameters) use ($handler): void {
            api_check_student_ids((string) $studentId1, (string) $studentId2);
            $handler(...$parameters);
        }
    );
}

Flight::map('notFound', static function (): void {
    api_error(404, 'API path not found.');
});
Flight::map('error', static function (Throwable $exception): void {
    error_log(sprintf(
        '[course-resource-api] Unhandled %s at %s:%d',
        get_class($exception),
        basename($exception->getFile()),
        $exception->getLine()
    ));
    api_error(500, '伺服器發生未預期的錯誤。');
});

api_route('POST', '/auth/register', static function (): void {
    $data = api_request_data();
    $username = api_required_string($data, 'username', 32);
    $password = api_required_password($data);
    if (!preg_match('/^[A-Za-z0-9_]{3,32}$/', $username)) {
        api_error(422, '使用者名稱必須為 3 至 32 個英文字母、數字或底線。');
    }

    $pdo = api_database();
    try {
        $statement = $pdo->prepare(
            'INSERT INTO users (username, password_hash, role)
             VALUES (:username, :password_hash, :role)'
        );
        $statement->execute([
            'username' => $username,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'role' => 'user',
        ]);
    } catch (PDOException $exception) {
        if ($exception->getCode() === '23000') {
            api_error(409, '使用者名稱已被使用。');
        }
        throw $exception;
    }
    $user = [
        'id' => (int) $pdo->lastInsertId(),
        'username' => $username,
        'role' => 'user',
    ];
    api_success($user, 201);
});

api_route('POST', '/auth/login', static function (): void {
    $data = api_request_data();
    $username = api_required_string($data, 'username', 32);
    $password = api_required_password($data);

    $pdo = api_database();
    $statement = $pdo->prepare(
        'SELECT id, username, role, password_hash FROM users WHERE username = :username LIMIT 1'
    );
    $statement->execute(['username' => $username]);
    $row = $statement->fetch();
    if (!$row || !password_verify($password, $row['password_hash'])) {
        api_error(401, '使用者名稱或密碼不正確。');
    }
    $user = api_user_public($row);
    api_success([
        'token' => api_new_token($pdo, $user['id']),
        'user' => $user,
    ]);
});

api_route('GET', '/auth/me', static function (): void {
    $user = api_authenticated_user(api_database());
    api_success(api_user_public($user));
});

api_route('POST', '/auth/logout', static function (): void {
    $pdo = api_database();
    $user = api_authenticated_user($pdo);
    $statement = $pdo->prepare('DELETE FROM api_tokens WHERE token_hash = :token_hash');
    $statement->execute(['token_hash' => $user['token_hash']]);
    api_success(['logged_out' => true]);
});

api_route('GET', '/resources', static function (): void {
    $filters = [];
    $parameters = [];
    $search = $_GET['search'] ?? null;
    if ($search !== null) {
        if (!is_string($search) || api_string_length($search) > 200) {
            api_error(422, '搜尋字串不可超過 200 個字。');
        }
        if (trim($search) !== '') {
            $escaped = strtr(trim($search), ['!' => '!!', '%' => '!%', '_' => '!_']);
            $filters[] = "(r.title LIKE :search_title ESCAPE '!' OR r.description LIKE :search_description ESCAPE '!')";
            $parameters['search_title'] = '%' . $escaped . '%';
            $parameters['search_description'] = '%' . $escaped . '%';
        }
    }
    foreach (['subject' => API_SUBJECTS, 'type' => API_RESOURCE_TYPES] as $field => $allowed) {
        $value = $_GET[$field] ?? null;
        if ($value !== null) {
            if (!is_string($value) || !in_array($value, $allowed, true)) {
                api_error(422, '不支援這個' . ($field === 'subject' ? '科目' : '資源類型') . '篩選。');
            }
            $filters[] = "r.{$field} = :{$field}";
            $parameters[$field] = $value;
        }
    }

    $sql = 'SELECT r.id, r.title, r.subject, r.type, r.description, r.url,
                   r.owner_id, u.username AS owner_name
            FROM resources r
            INNER JOIN users u ON u.id = r.owner_id';
    if ($filters !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $filters);
    }
    $sql .= ' ORDER BY r.created_at DESC, r.id DESC';
    $statement = api_database()->prepare($sql);
    $statement->execute($parameters);
    $resources = array_map(static function (array $row): array {
        $row['id'] = (int) $row['id'];
        $row['owner_id'] = (int) $row['owner_id'];
        return $row;
    }, $statement->fetchAll());
    api_success($resources);
});

api_route('GET', '/resources/@id', static function ($id): void {
    $resource = api_resource(api_database(), api_resource_id((string) $id));
    if ($resource === null) {
        api_error(404, '找不到資源。');
    }
    api_success($resource);
});

api_route('POST', '/resources', static function (): void {
    $pdo = api_database();
    $user = api_authenticated_user($pdo);
    $resource = api_validate_resource(api_request_data());
    $statement = $pdo->prepare(
        'INSERT INTO resources (title, subject, type, description, url, owner_id)
         VALUES (:title, :subject, :type, :description, :url, :owner_id)'
    );
    $statement->execute($resource + ['owner_id' => $user['id']]);
    $created = api_resource($pdo, (int) $pdo->lastInsertId());
    api_success($created, 201);
});

api_route('PUT', '/resources/@id', static function ($id): void {
    $pdo = api_database();
    $user = api_authenticated_user($pdo);
    $resourceId = api_resource_id((string) $id);
    $existing = api_resource($pdo, $resourceId);
    if ($existing === null) {
        api_error(404, 'Resource not found.');
    }
    api_require_resource_manager($user, $existing);
    $resource = api_validate_resource(api_request_data());
    $statement = $pdo->prepare(
        'UPDATE resources
         SET title = :title, subject = :subject, type = :type,
             description = :description, url = :url
         WHERE id = :id'
    );
    $statement->execute($resource + ['id' => $resourceId]);
    $updated = api_resource($pdo, $resourceId);
    if ($updated === null) {
        api_error(404, 'Resource not found.');
    }
    api_success($updated);
});

api_route('DELETE', '/resources/@id', static function ($id): void {
    $pdo = api_database();
    $user = api_authenticated_user($pdo);
    $resourceId = api_resource_id((string) $id);
    $resource = api_resource($pdo, $resourceId);
    if ($resource === null) {
        api_error(404, 'Resource not found.');
    }
    api_require_resource_manager($user, $resource);
    $statement = $pdo->prepare('DELETE FROM resources WHERE id = :id');
    $statement->execute(['id' => $resourceId]);
    if ($statement->rowCount() === 0) {
        api_error(404, 'Resource not found.');
    }
    api_success(['deleted' => true]);
});
