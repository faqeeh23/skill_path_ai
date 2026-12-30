<?php
// Create a private disposable database; never run RefreshDatabase against application data.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$config = config('database.connections.mysql');
$database = 'skillpath_test_'.bin2hex(random_bytes(6));
if (! preg_match('/\Askillpath_test_[a-f0-9]{12}\z/', $database)) {
    throw new RuntimeException('Invalid test database name.');
}
$pdo = new PDO("mysql:host={$config['host']};port={$config['port']};charset=utf8mb4", $config['username'], $config['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$xmlPath = storage_path('framework/testing/phpunit-mariadb.xml');
if (! is_dir(dirname($xmlPath))) { mkdir(dirname($xmlPath), 0775, true); }
$created = false;
try {
    $pdo->exec('CREATE DATABASE `'.$database.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $created = true;
    $xml = new DOMDocument;
    $xml->load(base_path('phpunit.xml'));
    $xml->documentElement->setAttribute('bootstrap', base_path('vendor/autoload.php'));
    foreach ($xml->getElementsByTagName('directory') as $directory) {
        $directory->nodeValue = base_path($directory->nodeValue);
    }
    foreach ($xml->getElementsByTagName('file') as $file) { $file->nodeValue = base_path($file->nodeValue); }
    $testEnvironment = [];
    foreach ($xml->getElementsByTagName('env') as $env) {
        if ($env->getAttribute('name') === 'DB_CONNECTION') { $env->setAttribute('value', 'mysql'); }
        if ($env->getAttribute('name') === 'DB_DATABASE') { $env->setAttribute('value', $database); }
        // Symfony inherits the bootstrapped application's environment, including
        // billing and mail settings. Start the child with the PHPUnit values.
        $testEnvironment[$env->getAttribute('name')] = $env->getAttribute('value');
    }
    $xml->save($xmlPath);
    $process = new Symfony\Component\Process\Process([PHP_BINARY, base_path('vendor/phpunit/phpunit/phpunit'), '--configuration', $xmlPath, '--no-progress', '--stop-on-error'], base_path(), [
        ...$testEnvironment,
        'DB_DATABASE' => $database, 'DB_CONNECTION' => 'mysql', 'SKILLPATH_ISOLATED_MARIADB' => $database, 'APP_ENV' => 'testing', 'DB_URL' => false, 'DB_HOST' => $config['host'], 'DB_PORT' => (string) $config['port'],
        'DB_USERNAME' => $config['username'], 'DB_PASSWORD' => $config['password'],
    ]);
    $process->setTimeout(180);
    $exit = $process->run(fn ($type, $buffer) => print($buffer));
} finally {
    if ($created) { $pdo->exec('DROP DATABASE `'.$database.'`'); }
    if (is_file($xmlPath)) { unlink($xmlPath); }
}
exit($exit);
