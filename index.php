<?php
declare(strict_types=1);

// Friendly entry point: the application itself is served from /frontend/.
header('Location: frontend/', true, 302);
exit;
