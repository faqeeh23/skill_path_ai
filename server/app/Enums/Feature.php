<?php

namespace App\Enums;

enum Feature: string
{
    case Placement = 'placement';
    case LearningPath = 'learning_path';
    case Lesson = 'lesson_playback';
    case Tutor = 'ai_tutor';
    case Checkpoint = 'checkpoint';
    case Project = 'project_proposal';
    case History = 'progress_history';
}
