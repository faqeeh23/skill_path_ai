use Carbon\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\DB;
use Illuminate\Bus\Queueable;
use Illuminate\Support\Facades\Route;
-- SkillPath AI demo cohort for MariaDB 10.11.
-- Run against a migrated local database containing the four standard learning paths.
-- Optional when more than one verified instructor exists:
-- SET @skillpath_demo_instructor_id = 48;
-- This batch inserts once. It preserves the existing catalog, video, and accounts.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

DELIMITER //
BEGIN NOT ATOMIC
    DECLARE instructor BIGINT UNSIGNED;
    DECLARE instructor_count INT;
    DECLARE intro_lesson BIGINT UNSIGNED;
    DECLARE intro_duration INT;
    DECLARE intro_available_at DATETIME;
    DECLARE semantics BIGINT UNSIGNED;
    DECLARE forms BIGINT UNSIGNED;
    DECLARE validation BIGINT UNSIGNED;
    DECLARE semantics_quiz BIGINT UNSIGNED;
    DECLARE forms_quiz BIGINT UNSIGNED;
    DECLARE validation_quiz BIGINT UNSIGNED;
    DECLARE imported_count INT;
    DECLARE baseline DATETIME DEFAULT NOW();
    -- The random password used to generate this bcrypt hash was discarded.
    DECLARE demo_hash VARCHAR(255) DEFAULT '$2y$12$n.xlxpY//FQAykCBqCToq.yzCP7dMpTjqs9mCBEe4MGJgtffcQZD2';
    DECLARE roster LONGTEXT DEFAULT JSON_ARRAY(
        JSON_ARRAY('nadine.haddad@skillpath-demo.test', 'Nadine Haddad', 'full-stack-web-development', 21, 100, 5),
        JSON_ARRAY('yazan.masri@skillpath-demo.test', 'Yazan Masri', 'full-stack-development-with-the-mern-stack', 17, 58, 2),
        JSON_ARRAY('lina.saleh@skillpath-demo.test', 'Lina Saleh', 'full-stack-development-with-angular-and-net', 14, 100, 4),
        JSON_ARRAY('omar.nasser@skillpath-demo.test', 'Omar Nasser', 'full-stack-web-development', 10, 100, 3),
        JSON_ARRAY('mariam.darwish@skillpath-demo.test', 'Mariam Darwish', 'full-stack-development-with-the-mern-stack', 7, 0, NULL),
        JSON_ARRAY('nour.hamdan@skillpath-demo.test', 'Nour Hamdan', 'full-stack-development-with-angular-and-net', 4, 32, 1)
    );
    DECLARE attempts LONGTEXT DEFAULT JSON_ARRAY(
        JSON_ARRAY('nadine.haddad@skillpath-demo.test', 'semantics', 4, 5, 2, 1, 3),
        JSON_ARRAY('nadine.haddad@skillpath-demo.test', 'forms', 2, 7, 1, 3, 1),
        JSON_ARRAY('yazan.masri@skillpath-demo.test', 'semantics', 1, 6, 2, 2, 2),
        JSON_ARRAY('lina.saleh@skillpath-demo.test', 'semantics', 3, 4, 2, 1, 3),
        JSON_ARRAY('omar.nasser@skillpath-demo.test', 'forms', 1, 8, 1, 3, 2)
    );
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT COUNT(*) INTO imported_count
    FROM users u JOIN JSON_TABLE(roster, '$[*]' COLUMNS(email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]')) r ON r.email = u.email;

    IF imported_count = 6 THEN
        COMMIT;
        SELECT 'Demo cohort already exists. No records were changed.' AS result;
    ELSE
        IF imported_count <> 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only part of the demo cohort exists. Import stopped before inserting records.';
        END IF;

        SELECT COUNT(*), MIN(id) INTO instructor_count, instructor
        FROM users
        WHERE role = 'instructor' AND is_active = 1 AND email_verified_at IS NOT NULL
          AND (@skillpath_demo_instructor_id IS NULL OR id = @skillpath_demo_instructor_id);

        IF instructor_count <> 1 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose one verified, active instructor using @skillpath_demo_instructor_id.';
        END IF;

        SELECT l.id, l.duration_seconds, COALESCE(l.updated_at, l.created_at, baseline)
        INTO intro_lesson, intro_duration, intro_available_at
        FROM lessons l JOIN skills s ON s.id = l.skill_id
        WHERE l.instructor_id = instructor AND s.slug = 'html' AND l.status = 'published'
          AND l.processing_status = 'ready' AND l.duration_seconds > 0
          AND (NULLIF(l.video_public_id, '') IS NOT NULL OR NULLIF(l.video_url, '') IS NOT NULL)
        ORDER BY l.id LIMIT 1;

        IF intro_lesson IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Publish a processed HTML lesson with a video and duration for the selected instructor first.';
        END IF;

        SELECT MAX(CASE WHEN slug = 'html-semantics' THEN id END),
               MAX(CASE WHEN slug = 'html-forms' THEN id END),
               MAX(CASE WHEN slug = 'laravel-validation' THEN id END)
        INTO semantics, forms, validation
        FROM skills;

        IF semantics IS NULL OR forms IS NULL OR validation IS NULL OR NOT EXISTS (
            SELECT 1 FROM skills WHERE slug = 'css-flexbox'
        ) OR 3 <> (
            SELECT COUNT(DISTINCT p.id)
            FROM paths p
            JOIN JSON_TABLE(roster, '$[*]' COLUMNS(path_slug VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[2]')) r ON r.path_slug = p.slug
            JOIN path_skills semantics_requirement ON semantics_requirement.path_id = p.id AND semantics_requirement.skill_id = semantics
            JOIN path_skills forms_requirement ON forms_requirement.path_id = p.id AND forms_requirement.skill_id = forms
            WHERE p.is_active = 1
        ) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The required active paths and leaf skills are missing. Load the curriculum catalog before importing.';
        END IF;

        INSERT INTO users (name, email, email_verified_at, password_hash, role, is_active, created_at, updated_at)
        SELECT r.full_name, r.email, baseline - INTERVAL r.join_days DAY, demo_hash, 'student', 1,
               baseline - INTERVAL r.join_days DAY, baseline - INTERVAL r.join_days DAY
        FROM JSON_TABLE(roster, '$[*]' COLUMNS(
            email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]', full_name VARCHAR(100) PATH '$[1]', join_days INT PATH '$[3]'
        )) r;

        INSERT INTO enrollments (user_id, path_id, status, enrolled_at)
        SELECT u.id, p.id, 'active', baseline - INTERVAL r.join_days DAY + INTERVAL 1 HOUR
        FROM JSON_TABLE(roster, '$[*]' COLUMNS(
            email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]', path_slug VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[2]', join_days INT PATH '$[3]'
        )) r
        JOIN users u ON u.email = r.email
        JOIN paths p ON p.slug = r.path_slug;

        -- Assign the existing video as an orientation resource for the cohort.
        INSERT INTO path_items (enrollment_id, lesson_id, sequence, source, reason, last_position_seconds, last_accessed_at, completed_at)
        SELECT e.id, intro_lesson, 1, 'placement', 'Assigned as the HTML orientation for this cohort.',
               FLOOR(intro_duration * r.progress_percent / 100),
               LEAST(baseline, GREATEST(intro_available_at, baseline - INTERVAL r.activity_days DAY)),
               IF(r.progress_percent = 100,
                   LEAST(baseline, GREATEST(intro_available_at, baseline - INTERVAL r.activity_days DAY)), NULL)
        FROM JSON_TABLE(roster, '$[*]' COLUMNS(
            email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]', progress_percent INT PATH '$[4]', activity_days INT PATH '$[5]'
        )) r
        JOIN users u ON u.email = r.email
        JOIN enrollments e ON e.user_id = u.id AND e.status = 'active';

        -- Draft teaching notes for future recording. No media IDs or AI processing state are fabricated.
        INSERT INTO lessons (skill_id, instructor_id, title, description, transcript, summary, difficulty_level,
                             status, processing_status, created_at, updated_at)
        SELECT s.id, instructor, draft.title, draft.description, draft.notes, draft.summary, draft.difficulty,
               'draft', 'uploaded', baseline - INTERVAL draft.days_ago DAY, baseline - INTERVAL draft.days_ago DAY
        FROM (
            SELECT 'html-semantics' AS skill_slug, 'Structure an accessible events page' AS title,
                'Use landmarks and a clear heading structure to organize a page of community events.' AS description,
                'Start with the page title and a main region. Put site links in nav. Give each event a heading and make its date readable with time. Navigate the page by headings and confirm that the order still makes sense without CSS.' AS notes,
                'Practice landmarks, headings, and descriptive link text.' AS summary, 'beginner' AS difficulty, 8 AS days_ago
            UNION ALL SELECT 'html-forms', 'Build a workshop registration form',
                'Collect a name, email, and session choice with native form controls.',
                'Use an explicit label for each control. Group session choices with fieldset and legend. Use type=email, required, and a readable error summary. Test the form from the keyboard and validate the same rules on the server.',
                'Build a form with persistent labels, useful errors, and keyboard support.', 'beginner', 6
            UNION ALL SELECT 'css-flexbox', 'Keep a card layout readable on small screens',
                'Build a workshop listing that wraps instead of overflowing.',
                'Start with a narrow layout. Add flexible basis and min-width rules before visual styling. Use flex-wrap and gap to let cards fit naturally. Test a long title and review the smallest viewport with browser zoom enabled.',
                'Use flex-wrap and flexible sizing to keep cards readable.', 'beginner', 4
            UNION ALL SELECT 'laravel-validation', 'Validate a booking request in Laravel',
                'Move booking rules into a Form Request and test both valid and invalid submissions.',
                'Define validation rules on the request class. Use validated input in the controller. Return field-specific errors for invalid dates and missing required fields. Add feature tests for success, validation failure, and authorization.',
                'Separate request validation from persistence, and cover error responses.', 'intermediate', 2
        ) draft JOIN skills s ON s.slug = draft.skill_slug;

        INSERT INTO quizzes (skill_id, title, passing_score, time_limit_minutes, max_attempts, source, status, created_by, created_at, updated_at)
        VALUES (semantics, 'Semantic HTML checkpoint', 70, 12, 3, 'manual', 'published', instructor, baseline - INTERVAL 12 DAY, baseline - INTERVAL 12 DAY);
        SET semantics_quiz = LAST_INSERT_ID();

        INSERT INTO quizzes (skill_id, title, passing_score, time_limit_minutes, max_attempts, source, status, created_by, created_at, updated_at)
        VALUES (forms, 'Accessible forms checkpoint', 70, 10, 3, 'manual', 'published', instructor, baseline - INTERVAL 9 DAY, baseline - INTERVAL 9 DAY);
        SET forms_quiz = LAST_INSERT_ID();

        INSERT INTO quizzes (skill_id, title, passing_score, time_limit_minutes, max_attempts, source, status, created_by, created_at, updated_at)
        VALUES (validation, 'Laravel request validation review', 70, 10, 3, 'manual', 'draft', instructor, baseline - INTERVAL 2 DAY, baseline - INTERVAL 2 DAY);
        SET validation_quiz = LAST_INSERT_ID();

        INSERT INTO quiz_questions (quiz_id, skill_id, position, points, text, explanation) VALUES
        (semantics_quiz, semantics, 1, 2, 'Which element identifies the primary content of a page?', 'The main element identifies the page’s primary content.'),
        (semantics_quiz, semantics, 2, 1, 'Which link text best describes its destination?', 'Descriptive link text makes the destination clear outside the surrounding paragraph.'),
        (semantics_quiz, semantics, 3, 2, 'Which element should mark a table’s column headers?', 'A th element represents a header cell. Adding scope="col" makes its relationship to the column explicit.'),
        (forms_quiz, forms, 1, 2, 'How do you associate a visible label with an email input?', 'A label’s for attribute matches the input’s id.'),
        (forms_quiz, forms, 2, 2, 'Which elements name a group of related radio buttons?', 'A fieldset groups the controls and its legend names the group.'),
        (forms_quiz, forms, 3, 1, 'Why should the server validate a required email even if the browser does?', 'A client can bypass browser validation and send a request directly.'),
        (validation_quiz, validation, 1, 2, 'Where should reusable booking validation rules live?', 'A Form Request can encapsulate validation and authorization.'),
        (validation_quiz, validation, 2, 1, 'How should the controller obtain the validated booking fields?', 'The validated method returns the data that passed validation.');

        INSERT INTO question_options (question_id, position, text, is_correct)
        SELECT q.id, choice.position, choice.answer, choice.position = options.correct_position
        FROM (
            SELECT semantics_quiz AS quiz_id, 1 AS question_position, 2 AS correct_position, JSON_ARRAY('<header>', '<main>', '<aside>') AS answers
            UNION ALL SELECT semantics_quiz, 2, 1, JSON_ARRAY('View the workshop schedule', 'Click here', 'More')
            UNION ALL SELECT semantics_quiz, 3, 3, JSON_ARRAY('<caption>', '<td>', '<th scope="col">')
            UNION ALL SELECT forms_quiz, 1, 1, JSON_ARRAY('Match the label for to the input id', 'Use only a placeholder', 'Put bold text above the input')
            UNION ALL SELECT forms_quiz, 2, 3, JSON_ARRAY('div and span', 'section and strong', 'fieldset and legend')
            UNION ALL SELECT forms_quiz, 3, 2, JSON_ARRAY('HTML validation only works online', 'A request can bypass the browser', 'The server has to render the form first')
            UNION ALL SELECT validation_quiz, 1, 1, JSON_ARRAY('In a Form Request', 'In a Blade stylesheet', 'In a migration')
            UNION ALL SELECT validation_quiz, 2, 2, JSON_ARRAY('$request->all()', '$request->validated()', '$request->query()')
        ) options
        JOIN quiz_questions q ON q.quiz_id = options.quiz_id AND q.position = options.question_position
        CROSS JOIN JSON_TABLE(options.answers, '$[*]' COLUMNS(position FOR ORDINALITY, answer VARCHAR(255) PATH '$')) choice;

        -- Build assessment snapshots and scores from the actual inserted questions and options.
        INSERT INTO quiz_submissions (enrollment_id, quiz_id, started_at, submitted_at, question_snapshot)
        SELECT e.id, qz.id, baseline - INTERVAL a.days_ago DAY - INTERVAL a.minutes_taken MINUTE,
               baseline - INTERVAL a.days_ago DAY,
               (
                   SELECT JSON_ARRAYAGG(JSON_OBJECT(
                       'id', q.id, 'skill_id', q.skill_id, 'text', q.text, 'points', q.points,
                       'options', (
                           SELECT JSON_ARRAYAGG(JSON_OBJECT(
                               'id', o.id, 'text', o.text,
                               'is_correct', JSON_EXTRACT(IF(o.is_correct, 'true', 'false'), '$')
                           ) ORDER BY o.position)
                           FROM question_options o WHERE o.question_id = q.id
                       )
                   ) ORDER BY q.position)
                   FROM quiz_questions q WHERE q.quiz_id = qz.id
               )
        FROM JSON_TABLE(attempts, '$[*]' COLUMNS(
            email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]', assessment VARCHAR(20) PATH '$[1]',
            days_ago INT PATH '$[2]', minutes_taken INT PATH '$[3]'
        )) a
        JOIN users u ON u.email = a.email
        JOIN enrollments e ON e.user_id = u.id AND e.status = 'active'
        JOIN quizzes qz ON qz.id = IF(a.assessment = 'semantics', semantics_quiz, forms_quiz);

        INSERT INTO quiz_answers (submission_id, question_id, option_id)
        SELECT sub.id, q.id, o.id
        FROM JSON_TABLE(attempts, '$[*]' COLUMNS(
            email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]', assessment VARCHAR(20) PATH '$[1]',
            choice_one INT PATH '$[4]', choice_two INT PATH '$[5]', choice_three INT PATH '$[6]'
        )) a
        JOIN users u ON u.email = a.email
        JOIN enrollments e ON e.user_id = u.id AND e.status = 'active'
        JOIN quiz_submissions sub ON sub.enrollment_id = e.id AND sub.quiz_id = IF(a.assessment = 'semantics', semantics_quiz, forms_quiz)
        JOIN quiz_questions q ON q.quiz_id = sub.quiz_id
        JOIN question_options o ON o.question_id = q.id AND o.position = ELT(q.position, a.choice_one, a.choice_two, a.choice_three);

        UPDATE quiz_submissions sub
        JOIN (
            SELECT answers.submission_id, q.skill_id,
                   SUM(IF(o.is_correct, q.points, 0)) AS earned,
                   SUM(q.points) AS total,
                   JSON_OBJECTAGG(CAST(q.id AS CHAR), o.id) AS answer_map
            FROM quiz_answers answers
            JOIN quiz_questions q ON q.id = answers.question_id
            JOIN question_options o ON o.id = answers.option_id
            WHERE q.quiz_id IN (semantics_quiz, forms_quiz)
            GROUP BY answers.submission_id, q.skill_id
        ) scored ON scored.submission_id = sub.id
        SET sub.score_result = JSON_OBJECT(
                'earned', scored.earned, 'total', scored.total, 'score', scored.earned / scored.total,
                'skills', JSON_OBJECT(CAST(scored.skill_id AS CHAR), scored.earned / scored.total)
            ),
            sub.draft_answers = scored.answer_map;

        INSERT INTO user_skills (user_id, skill_id, mastery_score, updated_at)
        SELECT e.user_id, qz.skill_id, JSON_EXTRACT(sub.score_result, '$.score'), sub.submitted_at
        FROM quiz_submissions sub
        JOIN quizzes qz ON qz.id = sub.quiz_id
        JOIN enrollments e ON e.id = sub.enrollment_id
        WHERE sub.quiz_id IN (semantics_quiz, forms_quiz);

        INSERT INTO projects (enrollment_id, title, description, status, ai_feedback, proposal_revision, created_at, updated_at)
        SELECT e.id, proposal.title, proposal.description, proposal.status, proposal.feedback, 1,
               baseline - INTERVAL proposal.created_days DAY, baseline - INTERVAL proposal.updated_days DAY
        FROM (
            SELECT 'nadine.haddad@skillpath-demo.test' AS email,
                   'Community workshop bookings' AS title,
                   'Build a React and Laravel app where a community center can publish workshops, limit capacity, and export the attendance list. Participants receive a booking reference and can cancel before the session starts.' AS description,
                   'approved' AS status, 'Start with one location and a booking flow. Test two requests racing for the final seat.' AS feedback,
                   9 AS created_days, 6 AS updated_days
            UNION ALL SELECT 'yazan.masri@skillpath-demo.test', 'Campus equipment lending',
                   'Use MERN to help a university club lend tripods, microphones, and laptops. Members can see stock, request pickup times, and view their current loans.',
                   'needs_changes', 'Describe what happens if two members request the same item. Add an overdue return state to the first release.', 6, 3
            UNION ALL SELECT 'lina.saleh@skillpath-demo.test', 'عيادة الحي — حجز المواعيد',
                   'تطبيق Angular وASP.NET Core لحجز مواعيد عيادة صغيرة. تعرض الواجهة المواعيد المتاحة وتتيح لموظف الاستقبال تأكيد الحجز أو إعادة جدولته باستخدام بيانات مرضى افتراضية.',
                   'proposed', NULL, 2, 2
            UNION ALL SELECT 'omar.nasser@skillpath-demo.test', 'Repair shop service tracker',
                   'Build a React customer view and a Laravel staff dashboard for a small electronics repair shop. Customers use a short reference to see inspection, quote, and collection status.',
                   'approved', 'Keep the public status lookup limited to status and estimated collection time. Use staff access for device details.', 5, 2
            UNION ALL SELECT 'mariam.darwish@skillpath-demo.test', 'نادي القراءة — اقتراح الكتب',
                   'تطبيق MERN لنادٍ للقراءة يتيح للأعضاء ترشيح كتاب واحد شهريًا والتصويت عليه. تعرض الصفحة الرئيسية اختيارات الشهر وموعد اللقاء القادم.',
                   'proposed', NULL, 1, 1
        ) proposal
        JOIN users u ON u.email = proposal.email
        JOIN enrollments e ON e.user_id = u.id AND e.status = 'active';

        INSERT INTO notifications (id, type, notifiable_type, notifiable_id, data, read_at, created_at, updated_at)
        SELECT UUID(), 'App\\Notifications\\LearningUpdate', 'App\\Models\\User', e.user_id,
               JSON_OBJECT('title', 'Project idea reviewed', 'message', p.ai_feedback),
               IF(p.status = 'approved' AND p.updated_at < baseline - INTERVAL 3 DAY, p.updated_at + INTERVAL 2 HOUR, NULL),
               p.updated_at, p.updated_at
        FROM projects p
        JOIN enrollments e ON e.id = p.enrollment_id
        JOIN path_items item ON item.enrollment_id = e.id AND item.lesson_id = intro_lesson
        JOIN users u ON u.id = e.user_id
        JOIN JSON_TABLE(roster, '$[*]' COLUMNS(email VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$[0]')) r ON r.email = u.email
        WHERE p.ai_feedback IS NOT NULL;

        INSERT INTO notifications (id, type, notifiable_type, notifiable_id, data, created_at, updated_at)
        VALUES (UUID(), 'App\\Notifications\\LearningUpdate', 'App\\Models\\User', instructor,
                JSON_OBJECT('title', 'Project ideas ready for review',
                            'message', 'Two proposals from the demo cohort are awaiting your feedback.',
                            'action_url', '/instructor/projects?filter=proposed'),
                baseline - INTERVAL 1 DAY, baseline - INTERVAL 1 DAY);

        COMMIT;
        SELECT 'Demo cohort imported' AS result, 6 AS learners, 4 AS lesson_drafts,
               3 AS assessments, 5 AS submitted_attempts, 5 AS project_ideas;
    END IF;
END//
DELIMITER ;
