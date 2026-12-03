<?php

return ['connection' => [
    'driver' => 'database', 'connection' => env('DB_QUEUE_CONNECTION'),
    'table' => 'jobs', 'queue' => 'lesson-indexing', 'retry_after' => 360, 'after_commit' => true,
]];
