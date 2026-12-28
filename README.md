# SkillPath AI

> [!NOTE]
> I built SkillPath AI as my **Masterpiece project** during my training at **Orange Coding Academy**.

SkillPath AI helps learners decide what to study next. A learner chooses a career path, takes a placement assessment and gets a roadmap based on their current skills. As they complete lessons and quizzes, the platform updates their progress and recommends what to practise next.

![SkillPath AI homepage with an interactive learning map connecting Git, HTML, CSS, JavaScript, React, Laravel and databases](docs/screenshots/home.png)

## How it works

1. **Choose one path.** Compare technologies, modules and prerequisites before confirming. Students can still browse the catalog after enrolling, but cannot switch paths.
2. **Check your starting point.** Placement questions identify skills you already know and areas that need practice.
3. **Learn with context.** Watch a lesson, ask the AI tutor a question and follow a citation back to the relevant part of the video.
4. **Track progress.** Review quiz results, revisit skills that need work and submit project proposals for instructor feedback.

Instructors manage lessons, review generated quizzes and respond to project proposals. Administrators manage users, curricula and subscriptions, and can see which skills still need published lessons or assessment questions.

## Screenshots

### Learning path catalog

Learners can filter by career goal and compare the skills covered by each path.

![Learning path catalog showing four paths and the selected Laravel backend curriculum](docs/screenshots/paths.png)

### Curriculum roadmap

The React and Laravel path shows how individual skills fit into modules. Learners can switch between a visual map and a list.

![Full-stack web development roadmap with a module index and a branching map of Git skills](docs/screenshots/roadmap.png)

## Architecture

- **[React client](client/)** — React Router, Vite, Motion and GSAP power the public catalog and the student, instructor and administrator workspaces.
- **[Laravel API](server/)** — Laravel 12, Sanctum and MariaDB handle accounts, access rules, enrollments, assessment scoring and progress. Queue workers process longer tasks.
- **[AI service](ai-service/)** — FastAPI coordinates video transcription with faster-whisper, local inference with Ollama and lesson retrieval with Qdrant. Laravel calls this service privately.

## Run locally

The commands below use Windows PowerShell from the repository root. Install PHP 8.2 or later with Composer and PDO MySQL, Node.js 22.12 or later with npm, Python 3.12 and MariaDB. For the AI features, also set up Ollama and a Qdrant instance.

### 1. Install dependencies

```powershell
Set-Location server
composer install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ../client
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ../ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Set-Location ..
```

### 2. Configure the services

Create an empty MariaDB database for local development. In `server/.env`, set the following values and supply the connection details for that database.

```dotenv
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173
DB_CONNECTION=mariadb
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=skill_path_ai
DB_USERNAME=your_local_user
DB_PASSWORD=your_local_password
AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_TOKEN=replace_with_a_private_random_value
```

Keep `VITE_API_URL=http://localhost:8000` in `client/.env`. Create `ai-service/.env` with the following settings. Use the same private value for `INTERNAL_API_TOKEN` and Laravel's `AI_SERVICE_TOKEN`. Keep both values out of the client and version control.

```dotenv
INTERNAL_API_TOKEN=replace_with_a_private_random_value
OLLAMA_BASE_URL=http://localhost:11434
QDRANT_URL=your_qdrant_endpoint
QDRANT_API_KEY=your_qdrant_api_key
QDRANT_COLLECTION=lesson_chunks
```

Check the [AI configuration](ai-service/app/config.py) for model names and embedding dimensions. Install the configured models in Ollama and provision the Qdrant collection with matching dimensions and cosine distance. Configure Google sign-in, Cloudinary uploads and [Stripe test billing](docs/billing/README.md) separately if you plan to use them.

### 3. Initialize the database and start the app

For a fresh installation, generate the Laravel application key once. Keep the existing key when working with a configured installation.

```powershell
Set-Location server
php artisan key:generate
php artisan migrate
php artisan skill-catalog:import
Set-Location ..
.\ops\start-local.ps1
```

The catalog import adds career goals, skills and prerequisites. An administrator still needs to create and publish learning paths, lessons and placement assessments before learners can complete the full workflow.

The [startup script](ops/start-local.ps1) starts the [web app](http://localhost:5173), Laravel API on port 8000, FastAPI on port 8001, queue workers and assessment scheduler. Start MariaDB and Ollama separately. Check [AI readiness](http://127.0.0.1:8001/health/ready) and look in `server/storage/logs/local-runtime/` for startup logs.

## Run checks

From the repository root, run the client checks, Laravel tests and Python tests.

```powershell
Set-Location client
npm run lint
npm run check:theme
node --test scripts/tests/*.test.mjs
npm run build
Set-Location ../server
php artisan test
Set-Location ../ai-service
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
Set-Location ..
```

## Further reading

- [Learning policies, assessment scoring and local workers](docs/learning-ai-runtime.md)
- [Video transcription and processing lifecycle](docs/video-processing.md)
- [Subscription plans and Stripe test mode](docs/billing/README.md)
