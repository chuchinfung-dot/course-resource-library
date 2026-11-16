<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "Run this script from the command line.\n");
    exit(1);
}

$autoload = dirname(__DIR__) . '/API/vendor/autoload.php';
if (!is_file($autoload)) {
    fwrite(STDERR, "Missing API/vendor/autoload.php. Run: cd API && composer install\n");
    exit(1);
}
require $autoload;
require __DIR__ . '/api.php';

$userPassword = getenv('SEED_USER_PASSWORD');
$adminPassword = getenv('SEED_ADMIN_PASSWORD');
if ($userPassword === false || $adminPassword === false
    || strlen($userPassword) < 8 || strlen($userPassword) > 72
    || strlen($adminPassword) < 8 || strlen($adminPassword) > 72) {
    fwrite(STDERR, "Set SEED_USER_PASSWORD and SEED_ADMIN_PASSWORD to passwords of 8-72 bytes.\n");
    exit(1);
}

$demoUsers = [
    'demo_teacher' => ['role' => 'user', 'password' => $userPassword],
    'demo_student' => ['role' => 'user', 'password' => $userPassword],
    'demo_admin' => ['role' => 'admin', 'password' => $adminPassword],
];

$demoResources = [
    [
        'owner' => 'demo_teacher',
        'title' => 'MDN：Learn Web Development',
        'subject' => '資訊科技',
        'type' => '教學網站',
        'description' => 'Mozilla 的網頁開發學習路線，涵蓋 HTML、CSS、JavaScript 及無障礙設計，適合由基礎開始重溫。',
        'url' => 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    ],
    [
        'owner' => 'demo_teacher',
        'title' => 'PHP 官方入門文件',
        'subject' => '資訊科技',
        'type' => '教學網站',
        'description' => 'PHP 官方手冊的入門章節，說明語法、表單處理和資料庫連接的基本概念。',
        'url' => 'https://www.php.net/manual/en/getting-started.php',
    ],
    [
        'owner' => 'demo_student',
        'title' => 'CS50x：Introduction to Computer Science',
        'subject' => '資訊科技',
        'type' => '影片',
        'description' => 'Harvard 的計算機科學入門課程，包含課堂影片、問題集和程式作業，適合有興趣打好基礎的同學。',
        'url' => 'https://cs50.harvard.edu/x/',
    ],
    [
        'owner' => 'demo_student',
        'title' => 'SQLBolt 互動 SQL 教學',
        'subject' => '資訊科技',
        'type' => '課程',
        'description' => '以短課堂和即時練習介紹 SELECT、JOIN、GROUP BY 等 SQL 語法，適合溫習資料庫查詢。',
        'url' => 'https://sqlbolt.com/',
    ],
    [
        'owner' => 'demo_teacher',
        'title' => 'MIT 18.01SC Single Variable Calculus',
        'subject' => '數學',
        'type' => '課程',
        'description' => 'MIT OpenCourseWare 的單變量微積分課程，提供課堂影片、講義和練習題。',
        'url' => 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/',
    ],
    [
        'owner' => 'demo_student',
        'title' => 'Khan Academy：Statistics and Probability',
        'subject' => '數學',
        'type' => '影片',
        'description' => 'Khan Academy 的統計與概率單元，以短影片和練習題解釋平均數、分佈和假設檢定。',
        'url' => 'https://www.khanacademy.org/math/statistics-probability',
    ],
    [
        'owner' => 'demo_teacher',
        'title' => 'MIT 8.01SC Classical Mechanics',
        'subject' => '科學',
        'type' => '課程',
        'description' => 'MIT OpenCourseWare 的經典力學課程，包含影片、講義和例題，適合重溫物理基礎。',
        'url' => 'https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/',
    ],
    [
        'owner' => 'demo_student',
        'title' => 'OpenStax Chemistry 2e',
        'subject' => '科學',
        'type' => '筆記',
        'description' => 'OpenStax 的開放教科書，涵蓋化學基礎、計量、熱力學和有機化學入門，可免費閱讀。',
        'url' => 'https://openstax.org/details/books/chemistry-2e',
    ],
    [
        'owner' => 'demo_teacher',
        'title' => 'Cornell University：Note Taking Systems',
        'subject' => '其他',
        'type' => '筆記',
        'description' => 'Cornell 學習中心介紹的筆記方法，包括 Cornell Notes 的版面和使用步驟，適合整理課堂內容。',
        'url' => 'https://lsc.cornell.edu/how-to-study/taking-notes/cornell-note-taking-system/',
    ],
];

try {
    $pdo = api_database();
    $pdo->beginTransaction();

    $insertUser = $pdo->prepare(
        'INSERT INTO users (username, password_hash, role)
         VALUES (:username, :password_hash, :role)
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role)'
    );
    $findUser = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');

    foreach ($demoUsers as $username => $user) {
        $insertUser->execute([
            'username' => $username,
            'password_hash' => password_hash($user['password'], PASSWORD_DEFAULT),
            'role' => $user['role'],
        ]);
        $findUser->execute(['username' => $username]);
        $id = $findUser->fetchColumn();
        if ($id === false) {
            throw new RuntimeException("Could not create {$username}.");
        }
        $demoUsers[$username]['id'] = (int) $id;
    }

    $exists = $pdo->prepare(
        'SELECT id FROM resources WHERE url = :url AND owner_id = :owner_id LIMIT 1'
    );
    $insertResource = $pdo->prepare(
        'INSERT INTO resources (title, subject, type, description, url, owner_id)
         VALUES (:title, :subject, :type, :description, :url, :owner_id)'
    );

    $created = 0;
    foreach ($demoResources as $resource) {
        $ownerId = $demoUsers[$resource['owner']]['id'];
        $exists->execute(['url' => $resource['url'], 'owner_id' => $ownerId]);
        if ($exists->fetchColumn() !== false) {
            continue;
        }
        $insertResource->execute([
            'title' => $resource['title'],
            'subject' => $resource['subject'],
            'type' => $resource['type'],
            'description' => $resource['description'],
            'url' => $resource['url'],
            'owner_id' => $ownerId,
        ]);
        $created++;
    }

    $pdo->commit();
    fwrite(STDOUT, "Demo users ready: " . implode(', ', array_keys($demoUsers)) . "\n");
    fwrite(STDOUT, "Demo resources created: {$created} (existing resources were left unchanged).\n");
} catch (Throwable $exception) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Seed failed: " . $exception->getMessage() . "\n");
    exit(1);
}
