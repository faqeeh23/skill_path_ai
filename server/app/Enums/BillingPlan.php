<?php

namespace App\Enums;

enum BillingPlan: string
{
    case Trial = 'free_trial';
    case Pro = 'pro';
    case Expired = 'expired';
    case Eligible = 'trial_available';
    case Open = 'billing_disabled';
}
