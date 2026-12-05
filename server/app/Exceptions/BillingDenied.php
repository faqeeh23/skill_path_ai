<?php

namespace App\Exceptions;

use RuntimeException;

class BillingDenied extends RuntimeException
{
    public function __construct(public string $reason, string $message, public int $status = 403)
    {
        parent::__construct($message);
    }

    public function render()
    {
        return response()->json(['message' => $this->getMessage(), 'reason' => $this->reason, 'billing_url' => '/dashboard/billing'], $this->status);
    }
}
