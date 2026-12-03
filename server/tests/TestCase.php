<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        $config = $app->make('config');
        $connection = $config->get('database.default');

        $sqlite = $connection === 'sqlite' && $config->get('database.connections.sqlite.database') === ':memory:' && ! $config->get('database.connections.sqlite.url');
        $isolated = getenv('SKILLPATH_ISOLATED_MARIADB') ?: '';
        $mariadb = $connection === 'mysql' && $app->environment('testing')
            && preg_match('/\Askillpath_test_[a-f0-9]{12}\z/', $isolated)
            && $config->get('database.connections.mysql.database') === $isolated
            && ! $config->get('database.connections.mysql.url');
        if (! $sqlite && ! $mariadb) {
            throw new \RuntimeException('Isolated database required: '.json_encode(['driver' => $connection, 'testing' => $app->environment('testing'), 'marker_set' => (bool) $isolated, 'marker_valid' => (bool) preg_match('/\Askillpath_test_[a-f0-9]{12}\z/', $isolated), 'matches' => $config->get('database.connections.mysql.database') === $isolated, 'url_set' => (bool) $config->get('database.connections.mysql.url')]));
        }

        return $app;
    }
}
