<?php
declare(strict_types=1);
// Only HTTP Basic authentication, never admin or tablet cookies.
define('OWNTRACKS_RECEIVER', true);
require __DIR__.'/api.php';
