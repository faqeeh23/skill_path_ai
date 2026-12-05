<?php

return [
    'enabled' => env('BILLING_ENABLED', false),
    'test_mode' => env('BILLING_TEST_MODE', true),
    'currency' => 'usd',
    'timezone' => 'Asia/Amman',
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
    'trial' => ['days' => (int) env('BILLING_TRIAL_DAYS', 7), 'lesson_limit' => (int) env('BILLING_TRIAL_LESSON_LIMIT', 3), 'tutor_limit' => (int) env('BILLING_TRIAL_TUTOR_LIMIT', 10)],
    'pro' => ['price_id' => env('STRIPE_PRO_MONTHLY_PRICE_ID'), 'amount' => 1999, 'interval' => 'month', 'tutor_limit' => (int) env('BILLING_PRO_TUTOR_LIMIT', 100)],
    'existing_accounts' => 'self_activate_once',
    'past_due_access' => false,
    'portal_configuration' => env('STRIPE_PORTAL_CONFIGURATION_ID'),
];
