<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuizGenerationRequest extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'user_id', 'skill_id', 'path_id', 'status', 'quiz_id', 'error', 'question_count'];
}
