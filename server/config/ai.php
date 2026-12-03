<?php

return [
    'url' => env('AI_SERVICE_URL', 'http://127.0.0.1:8001'),
    'token' => env('AI_SERVICE_TOKEN'),
    'timeout' => (int) env('AI_SERVICE_TIMEOUT', 45),
    'daily_tutor_limit' => (int) env('AI_TUTOR_DAILY_LIMIT', 100),
];
