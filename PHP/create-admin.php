<?php
declare(strict_types=1);

require dirname(__DIR__) . '/API/vendor/autoload.php';
require __DIR__ . '/api.php';

if (PHP_SAPI !== 'cli' || !function_exists('stream_isatty') || !stream_isatty(STDIN)) {
    fwrite(STDERR, "Run this command interactively in a terminal; password input must not be piped.\n");
    exit(1);
}

fwrite(STDOUT, "Administrator username (3-32 letters, numbers, underscores): ");
$username = trim((string) fgets(STDIN));
if (!preg_match('/^[A-Za-z0-9_]{3,32}$/', $username)) {
    fwrite(STDERR, "Invalid administrator username.\n");
    exit(1);
}

fwrite(STDOUT, "Administrator password (8-72 bytes): ");
$status = 0;
exec('stty -echo', $output, $status);
if ($status !== 0) {
    fwrite(STDERR, "\nUnable to disable terminal echo; no account was created.\n");
    exit(1);
}
try {
    $password = rtrim((string) fgets(STDIN), "\r\n");
} finally {
    exec('stty echo');
    fwrite(STDOUT, "\n");
}
if (strlen($password) < 8 || strlen($password) > 72) {
    unset($password);
    fwrite(STDERR, "Password must be 8-72 bytes; no account was created.\n");
    exit(1);
}

try {
    $statement = api_database()->prepare(
        'INSERT INTO users (username, password_hash, role)
         VALUES (:username, :password_hash, :role)'
    );
    $statement->execute([
        'username' => $username,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'role' => 'admin',
    ]);
    unset($password);
    fwrite(STDOUT, "Administrator account created for {$username}.\n");
} catch (PDOException $exception) {
    unset($password);
    if ($exception->getCode() === '23000') {
        fwrite(STDERR, "That username already exists; no account was changed.\n");
        exit(1);
    }
    fwrite(STDERR, "Administrator account could not be created; check server configuration.\n");
    exit(1);
}
