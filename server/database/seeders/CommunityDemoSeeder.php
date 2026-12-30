<?php

namespace Database\Seeders;

use App\Services\Assessment\WeightedScoringService;
use App\Services\Learning\MasteryService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

class CommunityDemoSeeder extends Seeder
{
    private const DOMAIN = '@demo.skillpath.invalid';

    private array $placements = [];

    private array $checkpoints = [];

    private array $questions = [];

    private array $lessons = [];

    private array $curricula = [];

    private array $names = [];

    private array $scores = [];

    private array $ideas = [];

    private string $password;

    private CarbonImmutable $now;

    public function run(): void
    {
        if (! app()->environment('local') || ! config('billing.test_mode')
            || DB::connection()->getDatabaseName() !== 'skill_path') {
            throw new RuntimeException('Only for the local SkillPath demo with billing in test mode.');
        }
        $this->now = CarbonImmutable::now();
        DB::transaction(function () {
            $paths = DB::table('paths')->where('is_active', true)->orderBy('id')->lockForUpdate()->get()->all();
            if (DB::table('users')->where('email', 'like', '%'.self::DOMAIN)->exists()) {
                $this->command?->info('Demo accounts already present. Skipped.');

                return;
            }
            $this->loadContent($paths);
            $this->password = Hash::make(Str::random(64));
            $this->instructors($paths);
            foreach (collect(range(1, 1200))->shuffle() as $i) {
                $this->student($i, $paths);
            }
        });
    }

    private function loadContent(array $paths): void
    {
        $this->lessons = DB::table('lessons')->where('video_url', 'like', 'practice:%')
            ->where('status', 'published')->get()->keyBy('skill_id')->all();
        foreach (DB::table('path_skills')->where('is_required', true)->orderBy('sequence')->get() as $link) {
            if (isset($this->lessons[$link->skill_id])) {
                $this->curricula[$link->path_id][] = $link->skill_id;
            }
        }
        foreach (DB::table('quizzes')->where('status', 'published')->orderBy('id')->get() as $quiz) {
            if ($quiz->path_id) {
                $this->placements[$quiz->path_id][] = $quiz->id;
            } elseif (isset($this->lessons[$quiz->skill_id]) && $quiz->source_lesson_id === $this->lessons[$quiz->skill_id]->id) {
                $this->checkpoints[$quiz->skill_id] = $quiz->id;
            }
        }
        $options = DB::table('question_options')->orderBy('position')->get()->groupBy('question_id');
        foreach (DB::table('quiz_questions')->orderBy('position')->get() as $question) {
            $this->questions[$question->quiz_id][] = [
                'id' => $question->id, 'skill_id' => $question->skill_id, 'text' => $question->text,
                'points' => $question->points, 'options' => $options[$question->id]->map(fn ($o) => [
                    'id' => $o->id, 'text' => $o->text, 'is_correct' => (bool) $o->is_correct,
                ])->all(),
            ];
        }
        foreach ($paths as $path) {
            if (empty($this->placements[$path->id]) || count($this->curricula[$path->id] ?? []) < 20) {
                throw new RuntimeException('Run PracticeSeeder before the community demo.');
            }
        }
    }

    private function account(int $i, string $role, CarbonImmutable $created, array $extra = []): int
    {
        $first = explode(' ', 'عمر أحمد يحيى يوسف سليم كريم محمود مروان زياد حسن مصطفى خالد طارق أنس علي عمرو فارس مالك هيثم شريف إياد مازن ياسين سامح هاني آدم معاذ نديم رامي وليد سارة مريم سلمى منة ندى ياسمين دينا إسراء نادين هاجر فاطمة ليلى آية شروق هنا شهد ملك نور بسمة منار رنا أمل جنا ريم فرح روان حبيبة دعاء ميار جنى');
        $middle = array_slice($first, 0, 30);
        $last = explode(' ', 'الشاذلي منصور البنا الجندي حجازي زكي سالم عمران فؤاد توفيق مراد درويش نصار صبري غانم عطية شوقي علام عبدالعزيز كمال عادل رجب شاهين نجيب لطفي بدوي عزت السعيد رضوان مصطفى إبراهيم شلبي خطاب حسني عوض حمدي خليل فريد مسعود رمضان');
        do {
            $name = $first[array_rand($first)].' '.$middle[array_rand($middle)].' '.$last[array_rand($last)];
        } while (isset($this->names[$name]));
        $this->names[$name] = true;

        return DB::table('users')->insertGetId($extra + [
            'name' => $name, 'role' => $role, 'email' => sprintf('%s.%04d', $role, $i).self::DOMAIN,
            'password_hash' => $this->password, 'created_at' => $created, 'updated_at' => $created->addMinutes(5),
            'email_verified_at' => $created->addMinutes(5), 'is_active' => true,
        ]);
    }

    private function instructors(array $paths): void
    {
        $topics = ['ورشة مراجعة الكود', 'تطبيق من الصفر', 'معمل اكتشاف الأخطاء', 'اختبار حالات الحدود'];
        foreach ($paths as $path) {
            $skills = $this->curricula[$path->id];
            foreach ($topics as $j => $topic) {
                $date = $this->now->subDays(random_int(100, 180));
                $id = $this->account(count($this->names) + 1, 'instructor', $date);
                DB::table('path_instructors')->insert(['path_id' => $path->id, 'user_id' => $id]);
                $skill = $skills[(int) floor(count($skills) * (0.4 + $j * 0.15))];
                $lesson = $this->lessons[$skill];
                $draft = $this->now->subDays(random_int(1, 24));
                DB::table('lessons')->insert([
                    'instructor_id' => $id, 'skill_id' => $skill, 'title' => $topic.' · '.explode(' · ', $lesson->title)[0],
                    'description' => $lesson->description.' سجّل النتيجة المتوقعة والفعلية واشرح سبب أي اختلاف.',
                    'status' => 'draft', 'review_required' => true, 'created_at' => $draft, 'updated_at' => $draft,
                ]);
            }
        }
    }

    private function student(int $i, array $paths): void
    {
        $this->scores = [];
        $bucket = $i % 100;
        $status = match (true) {
            $bucket < 55 => 'active', $bucket < 62 => 'canceled', $bucket < 67 => 'past_due',
            $bucket < 70 => 'unpaid', $bucket < 72 => 'incomplete', default => null,
        };
        $trial = $bucket >= 72 && $bucket < 82;
        $new = $bucket >= 94;
        $age = $trial ? random_int(0, 5) : ($new ? random_int(0, 10) : random_int(12, 119));
        $date = $this->now->subDays($age)->subMinutes(random_int(180, 1250));
        $start = $new ? null : $date->addMinutes(10);
        $end = $start?->addDays(config('billing.trial.days'));
        $uid = $this->account($i, 'student', $date, [
            'trial_started_at' => $start, 'trial_ends_at' => $end, 'billing_eligible_at' => $date->addMinutes(6),
            'is_active' => ! in_array($bucket, [57, 69, 87]), 'email_verified_at' => $bucket === 99 ? null : $date->addMinutes(5),
        ]);
        if ($new) {
            return;
        }
        $paidStart = $end;
        $until = $this->now->subMinutes(5);
        if ($status) {
            $expired = in_array($status, ['canceled', 'unpaid', 'past_due']);
            $until = $expired ? $until->subDays(random_int(1, 3)) : $until;
            $this->subscription($uid, $status, $paidStart, $expired ? $until : null);
        }
        $basic = ! $status || $status === 'incomplete';
        if ($basic && ! $trial) {
            $until = $end->subMinutes(5);
        }
        $pathIndex = array_rand($paths);
        $path = $paths[$pathIndex];
        $enrolled = $date->addMinutes(random_int(12, 60));
        if (! $basic && $age > 35 && random_int(1, 100) <= 39) {
            $other = $paths[($pathIndex + random_int(1, count($paths) - 1)) % count($paths)];
            $switch = $enrolled->addDays(random_int(9, 19));
            $this->enroll($uid, $other, $enrolled, $switch->subDay(), true, false);
            $enrolled = $switch;
        }
        $paused = in_array($bucket, [57, 69, 87]) || random_int(1, 100) <= 7;
        $eid = $this->enroll($uid, $path, $enrolled, $until, $paused, $basic);
        if (! $basic && random_int(1, 100) <= 83) {
            $this->project($eid, $path, $enrolled->max($paidStart), $until);
        }
        $rows = [];
        foreach ($this->scores as $skill => $score) {
            $rows[] = ['user_id' => $uid, 'skill_id' => $skill, 'mastery_score' => $score, 'updated_at' => $until];
        }
        if ($rows) {
            DB::table('user_skills')->insert($rows);
        }
    }

    private function subscription(int $uid, string $status, CarbonImmutable $start, ?CarbonImmutable $stop): void
    {
        $dates = ['created_at' => $start, 'updated_at' => $stop ?? $start, 'quantity' => 1, 'stripe_price' => 'price_demo_skillpath_monthly'];
        $id = DB::table('subscriptions')->insertGetId($dates + [
            'user_id' => $uid, 'type' => 'default', 'stripe_id' => "sub_demo_skillpath_$uid",
            'stripe_status' => $status, 'ends_at' => $status === 'canceled' ? $stop : null,
        ]);
        DB::table('subscription_items')->insert($dates + [
            'subscription_id' => $id, 'stripe_id' => "si_demo_skillpath_$uid", 'stripe_product' => 'prod_demo_skillpath',
        ]);
    }

    private function enroll(int $uid, object $path, CarbonImmutable $from, CarbonImmutable $to, bool $paused, bool $basic): int
    {
        $eid = DB::table('enrollments')->insertGetId([
            'user_id' => $uid, 'path_id' => $path->id, 'enrolled_at' => $from, 'status' => $paused ? 'paused' : 'active',
        ]);
        if ($basic && random_int(1, 5) === 1) {
            return $eid;
        }
        $pool = $this->placements[$path->id];
        $this->attempt($eid, $pool[array_rand($pool)], $from->addMinutes(3), random_int(32, 84));
        $skills = array_values(array_filter($this->curricula[$path->id], fn ($s) => ($this->scores[$s] ?? 0) < 0.7));
        $count = min(count($skills), $basic ? config('billing.trial.lesson_limit') : random_int(12, 32));
        $done = random_int($basic ? 0 : 3, $count);
        $minutes = (int) $from->diffInMinutes($to);
        $items = [];
        foreach (array_slice($skills, 0, $count) as $j => $skill) {
            $lesson = $this->lessons[$skill];
            $complete = $j < $done;
            $visited = $j <= $done;
            $at = $from->addMinutes(30 + (int) (($minutes - 50) * ($j + 1) / ($done + 2)));
            $items[] = [
                'enrollment_id' => $eid, 'lesson_id' => $lesson->id, 'sequence' => $j + 1, 'source' => 'placement',
                'reason' => isset($this->scores[$skill]) ? 'مراجعة مهارة تحتاج إلى تدريب بعد اختبار المستوى.' : 'تطبيق عملي ضمن خطة التعلّم.',
                'last_position_seconds' => $complete ? $lesson->duration_seconds : ($visited ? random_int(3, 30) : 0),
                'last_accessed_at' => $visited ? $at : null, 'completed_at' => $complete ? $at->addMinute() : null,
            ];
            if (! $visited) {
                continue;
            }
            if ($basic) {
                DB::table('trial_lesson_access')->insert(['user_id' => $uid, 'lesson_id' => $lesson->id, 'created_at' => $at]);
            }
            if ($complete && isset($this->checkpoints[$skill]) && random_int(1, 100) <= 36) {
                $this->attempt($eid, $this->checkpoints[$skill], $at->addMinutes(2), random_int(60, 98));
            }
            if (random_int(1, 100) <= 18) {
                $name = explode(' · ', $lesson->title)[0];
                $question = ["ممكن تشرح لي مثال $name بخطوات بسيطة؟", "إزاي أختبر المثال في درس {$name}؟", "ما النتيجة المتوقعة في تمرين {$name}؟"][random_int(0, 2)];
                DB::table('tutor_messages')->insert([
                    ['user_id' => $uid, 'lesson_id' => $lesson->id, 'role' => 'user', 'content' => $question, 'created_at' => $at],
                    ['user_id' => $uid, 'lesson_id' => $lesson->id, 'role' => 'assistant', 'content' => $lesson->description, 'created_at' => $at->addSeconds(8)],
                ]);
            }
        }
        if ($items) {
            DB::table('path_items')->insert($items);
        }

        return $eid;
    }

    private function attempt(int $eid, int $quiz, CarbonImmutable $at, int $accuracy): void
    {
        $snapshot = $this->questions[$quiz];
        $answers = [];
        foreach ($snapshot as $q) {
            $right = random_int(1, 100) <= $accuracy;
            $choices = array_filter($q['options'], fn ($o) => $o['is_correct'] === $right);
            $answers[$q['id']] = $choices[array_rand($choices)]['id'];
        }
        $score = app(WeightedScoringService::class)->score($snapshot, $answers);
        $submission = DB::table('quiz_submissions')->insertGetId([
            'enrollment_id' => $eid, 'quiz_id' => $quiz, 'started_at' => $at,
            'submitted_at' => $at->addSeconds(count($snapshot) * random_int(16, 30)),
            'question_snapshot' => json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'score_result' => json_encode($score, JSON_THROW_ON_ERROR),
        ]);
        $rows = [];
        foreach ($answers as $qid => $option) {
            $rows[] = ['submission_id' => $submission, 'question_id' => $qid, 'option_id' => $option];
        }
        DB::table('quiz_answers')->insert($rows);
        foreach ($score['skills'] as $skill => $value) {
            $this->scores[$skill] = app(MasteryService::class)->update($this->scores[$skill] ?? null, $value);
        }
    }

    private function project(int $eid, object $path, CarbonImmutable $from, CarbonImmutable $until): void
    {
        $domains = [
            'عيادة أسنان' => 'حجز المواعيد ومنع تداخل الفترات',
            'مكتبة جامعية' => 'إعارة الكتب وتذكير القراء بمواعيد الإرجاع',
            'متجر إلكترونيات' => 'متابعة المخزون وطلبات استبدال المنتجات',
            'أكاديمية لغات' => 'توزيع المتعلمين على المجموعات حسب مستواهم',
            'مساحة عمل مشتركة' => 'حجز المكاتب حسب السعة وساعات العمل',
            'شركة شحن' => 'تتبع الطرود من الاستلام حتى التسليم',
            'مركز صيانة' => 'تسجيل الأعطال وتقدير تكلفة قطع الغيار',
            'جمعية تطوعية' => 'تنظيم الورديات واحتساب ساعات التطوع',
            'مطعم محلي' => 'متابعة طلبات المطبخ حسب أولوية الاستلام',
            'مزرعة عضوية' => 'تتبع دفعات المحاصيل وتواريخ التوريد',
            'دار نشر' => 'متابعة المخطوطات بين المحررين والمؤلفين',
            'معمل تحاليل' => 'جدولة الزيارات وإدارة صلاحيات عرض النتائج',
            'نادي رياضي' => 'حجز الحصص وإدارة قوائم الانتظار',
            'منصة توظيف' => 'فرز طلبات التقديم وجدولة المقابلات',
            'فندق ساحلي' => 'حساب الإتاحة والأسعار حسب الموسم',
            'معرض فني' => 'فهرسة الأعمال وتسجيل طلبات الاقتناء',
            'شركة مقاولات' => 'مقارنة ميزانية الموقع بالمصروفات الفعلية',
            'مركز تدريب' => 'إصدار شهادات الحضور والتحقق من أرقامها',
            'وكالة سفر' => 'تخطيط الرحلات وتوزيع المقاعد المتوفرة',
            'مخزن أدوية' => 'تتبع الصلاحية وترتيب صرف الدفعات',
        ];
        $features = [
            'تقارير الأداء' => 'إعداد تقرير أسبوعي قابل للتصدير مع مقارنة بالفترة السابقة',
            'البحث المتقدم' => 'الجمع بين البحث النصي والتصفية بالفترة والحالة',
            'مركز التنبيهات' => 'فرز الإشعارات حسب الأولوية وتسجيل وقت الاطلاع',
            'متابعة الطلبات' => 'حفظ سجل زمني لكل انتقال بين الحالات مع اسم المسؤول',
            'إدارة الفريق' => 'تقسيم صلاحيات المشاهدة والتعديل بين أعضاء الفريق',
            'لوحة العمليات' => 'عرض المعاملات المفتوحة وتحديث مؤشرات الإنجاز',
            'مراقبة الجودة' => 'رصد المدخلات الناقصة ومنع تسجيل العناصر المكررة',
            'مكتب الدعم' => 'توزيع التذاكر وقياس مدة الاستجابة',
        ];
        if (count($this->ideas[$path->id] ?? []) >= count($domains) * count($features)) {
            return;
        }
        do {
            $domain = array_rand($domains);
            $feature = array_rand($features);
            $title = "$feature · $domain";
        } while (isset($this->ideas[$path->id][$title]));
        $this->ideas[$path->id][$title] = true;
        $tech = match ($path->template_slug) {
            'backend-python' => 'Django', 'backend-laravel' => 'Laravel', 'backend-node' => 'Node.js',
            'backend-dotnet' => 'ASP.NET Core', 'frontend-angular' => 'Angular', 'frontend-react' => 'React',
            'full-stack-dotnet-react' => 'React + .NET', 'full-stack-dotnet-angular' => 'Angular + .NET',
            'full-stack-mern' => 'MERN', default => 'React + Laravel',
        };
        $description = "مشروع باستخدام $tech لدعم {$domains[$domain]}. يتيح النظام {$features[$feature]}. يشمل التسليم اختبارات لحالات النجاح والمدخلات غير الصالحة ومثالاً موثقاً للتشغيل.";
        $status = ['approved', 'approved', 'approved', 'needs_changes', 'proposed'][random_int(0, 4)];
        $time = $from->addMinutes((int) ($from->diffInMinutes($until) * random_int(27, 69) / 100));
        $review = $time->addHours(3);
        $id = DB::table('projects')->insertGetId([
            'enrollment_id' => $eid, 'title' => "$title ($tech)", 'description' => $description, 'status' => $status,
            'proposal_revision' => random_int(1, 3), 'created_at' => $time, 'updated_at' => $status === 'proposed' ? $time : $review,
        ]);
        if ($status !== 'approved' || random_int(1, 10) === 1) {
            return;
        }
        $runs = random_int(1, 3);
        for ($n = 1; $n <= $runs; $n++) {
            $at = $review->addMinutes((int) ($review->diffInMinutes($until) * $n / ($runs + 1)));
            $ok = $n === $runs && random_int(1, 10) > 1;
            DB::table('project_submissions')->insert([
                'project_id' => $id, 'repo_url' => "https://git.demo.skillpath.invalid/projects/$id",
                'commit_sha' => bin2hex(random_bytes(20)), 'status' => 'evaluated',
                'build_passed' => true, 'tests_passed' => $ok,
                'ai_summary' => $ok ? "تقييم تجريبي ناجح لوحدة $feature يشمل التحقق من البيانات." : "تقييم تجريبي لوحدة $feature يتطلب معالجة السجلات المكررة.",
                'submitted_at' => $at, 'finished_at' => $at->addSeconds(random_int(40,160)),
            ]);
        }
    }
}
