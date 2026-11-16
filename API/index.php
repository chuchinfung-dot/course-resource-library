<?php
declare(strict_types=1);

ini_set('display_errors', '0');
// Some Apache/PHP builds cannot allocate PCRE JIT memory and emit a warning
// that Flight converts into a 500 response. Flight's router does not need JIT.
ini_set('pcre.jit', '0');

require __DIR__ . '/vendor/autoload.php';
require dirname(__DIR__) . '/PHP/api.php';

\Flight::start();
