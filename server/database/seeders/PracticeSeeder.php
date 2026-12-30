<?php

namespace Database\Seeders;

use App\Services\CurriculumCatalog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class PracticeSeeder extends Seeder
{
    private array $examples = [];

    public function run(CurriculumCatalog $catalog): void
    {
        $rows = json_decode(file_get_contents(database_path('practice.json')), true, flags: JSON_THROW_ON_ERROR);
        $skills = DB::table('skills')->pluck('id', 'catalog_key');
        $metadata = collect(json_decode(file_get_contents(database_path('skill-catalog.json')), true, flags: JSON_THROW_ON_ERROR)['skills'])->keyBy('slug');
        foreach ($rows as $slug => $example) {
            if (!isset($skills[$slug]) || !preg_match('/^[a-z0-9-]+$/D', $slug)
                || !is_file(storage_path("app/private/labs/$slug.mp4"))) {
                throw new RuntimeException("Missing skill or video for $slug");
            }
            $this->examples[$skills[$slug]] = $example + $metadata[$slug];
        }

        DB::transaction(function () use ($catalog) {
            $owner = DB::table('users')->where('role', 'instructor')->where('is_active', true)
                ->where('email', 'not like', '%@demo.skillpath.invalid')->lockForUpdate()->sole();
            foreach ($catalog->templates() as $template) {
                if (!$template['available']) {
                    throw new RuntimeException('Import the skill catalog first.');
                }
                $path = DB::table('paths')->where('template_slug', $template['id'])->first();
                if (!$path) {
                    $id = DB::table('paths')->insertGetId([
                        'title' => $template['title'], 'slug' => Str::slug($template['title']),
                        'description' => $template['description'], 'career_goal_id' => $template['career_goal_id'],
                        'template_slug' => $template['id'], 'template_version' => $template['version'], 'is_active' => true,
                    ]);
                    foreach ($template['skills'] as $i => $entry) {
                        $skill = $entry['id'];
                        unset($entry['id']);
                        DB::table('path_skills')->insert($entry + ['path_id' => $id, 'skill_id' => $skill, 'sequence' => $i + 1]);
                    }
                } else {
                    $id = $path->id;
                }

                $required = DB::table('path_skills')->where('path_id', $id)->where('is_required', true)
                    ->orderBy('sequence')->pluck('skill_id')->all();
                $covered = DB::table('quiz_questions as q')->join('quizzes as z', 'z.id', '=', 'q.quiz_id')
                    ->where('z.path_id', $id)->where('z.status', 'published')->pluck('q.skill_id')->all();
                $missing = array_intersect(array_diff($required, $covered), array_keys($this->examples));
                foreach (array_chunk($missing, 25) as $part => $batch) {
                    $this->quiz(['path_id' => $id], $template['title'].' · تحديد المستوى '.($part + 1), $batch);
                }
            }

            foreach ($this->examples as $skill => $row) {
                $media = 'practice:'.$row['slug'];
                $lesson = DB::table('lessons')->where('video_url', $media)->value('id');
                if (!$lesson) {
                    $lesson = DB::table('lessons')->insertGetId([
                        'title' => $row['name'].' · تطبيق عملي', 'instructor_id' => $owner->id,
                        'description' => $row['ar'], 'skill_id' => $skill, 'video_url' => $media,
                        'duration_seconds' => 36, 'summary' => $row['outcome']."\n".$row['ar'],
                        'transcript' => $row['name']."\n".$row['outcome']."\n".$row['code']."\n".$row['ar'],
                        'difficulty_level' => $row['level'] === 'foundation' ? 'beginner' : $row['level'],
                        'processing_status' => 'ready', 'status' => 'published', 'content_version' => 1,
                    ]);
                }
                if (!DB::table('quizzes')->where('source_lesson_id', $lesson)->where('skill_id', $skill)->exists()) {
                    $this->quiz(['skill_id' => $skill, 'source_lesson_id' => $lesson], $row['name'].' · مراجعة تطبيقية', [$skill, $skill]);
                }
            }
        });
    }

    private function quiz(array $target, string $title, array $skills): void
    {
        $quiz = DB::table('quizzes')->insertGetId($target + ['title' => $title, 'status' => 'published', 'source' => 'manual']);
        foreach ($skills as $i => $skill) {
            $row = $this->examples[$skill];
            $description = explode('. ', $row['ar'], 2)[0];
            $field = isset($target['path_id']) ? 'name' : ($i ? 'code' : 'ar');
            $prompt = match ($field) {
                'name' => "ما المهارة الأقرب لهذا الهدف؟\n".$row['outcome'],
                'code' => "أي مثال يطابق الوصف التالي؟\n".$description,
                'ar' => "ما التفسير الأدق لهذا المثال؟\n".$row['code'],
            };
            $question = DB::table('quiz_questions')->insertGetId([
                'quiz_id' => $quiz, 'skill_id' => $skill, 'position' => $i + 1, 'text' => $prompt,
                'explanation' => $row['code']."\n".$row['ar'], 'points' => 1,
            ]);
            $others = collect($this->examples)->except([$skill])->shuffle()
                ->sortByDesc(fn ($candidate) => $candidate['parent_slug'] === $row['parent_slug'])->take(3);
            $options = $others->push($row)->shuffle()->values();
            foreach ($options as $index => $option) {
                DB::table('question_options')->insert([
                    'question_id' => $question, 'position' => $index + 1,
                    'text' => $field === 'ar' ? explode('. ', $option['ar'], 2)[0] : $option[$field],
                    'is_correct' => $option['slug'] === $row['slug'],
                ]);
            }
        }
    }
}
