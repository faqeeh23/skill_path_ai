<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Skill;
use App\Services\CurriculumCatalog;
use App\Services\IconService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class SkillController extends Controller
{
    private const DEPENDENCIES = ['children', 'paths', 'users', 'lessons', 'quizzes', 'quizQuestions'];

    public function __construct(private IconService $icons) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'level' => ['nullable', 'in:root,child'],
        ]);

        return Skill::query()->with('parent:id,name')->withCount(self::DEPENDENCIES)
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('name', 'like', "%{$search}%"))
            ->when(($filters['level'] ?? null) === 'root', fn ($query) => $query->whereNull('parent_id'))
            ->when(($filters['level'] ?? null) === 'child', fn ($query) => $query->whereNotNull('parent_id'))
            ->orderBy('name')->orderBy('id')->paginate(20);
    }

    public function options(Request $request, CurriculumCatalog $catalog)
    {
        return Skill::query()
            ->when($request->boolean('assignable'), fn ($skills) => $skills->with('parent:id,name')->where(
                fn ($query) => $query->whereNull('catalog_key')->orWhereNotIn('catalog_key', $catalog->groupKeys())
            ))
            ->orderBy('name')->orderBy('id')->get(['id', 'name', 'parent_id']);
    }

    public function show(Skill $skill)
    {
        return $skill->loadCount(self::DEPENDENCIES)->load('parent:id,name', 'children:id,parent_id,name', 'prerequisites:id,name',
            'paths:id,title,is_active', 'lessons:id,skill_id,title,status', 'quizzes:id,skill_id,title,status');
    }

    public function store(Request $request)
    {
        return response()->json($this->save($request, new Skill), 201);
    }

    public function update(Request $request, Skill $skill)
    {
        return $this->save($request, $skill);
    }

    public function destroy(Skill $skill)
    {
        $publicId = $skill->getConnection()->transaction(function () use ($skill) {
            $record = Skill::query()->lockForUpdate()->findOrFail($skill->id);
            abort_if($record->catalog_key !== null, 409, 'This skill is part of the shared curriculum catalog.');
            foreach (self::DEPENDENCIES as $relationship) {
                abort_if($record->{$relationship}()->exists(), 409, 'This skill is still used by other records.');
            }
            $record->delete();

            return $record->icon_public_id;
        });
        $this->icons->cleanup($publicId);

        return response()->noContent();
    }

    private function save(Request $request, Skill $skill): Skill
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'parent_id' => ['nullable', 'integer', 'exists:skills,id'],
        ]);
        $data['slug'] = Str::slug($data['name']);
        validator($data, ['slug' => ['required', 'max:150', Rule::unique('skills')->ignore($skill->id)]],
            ['slug.unique' => 'A skill with this or a similar name already exists.'])->validate();
        $icon = $this->icons->resolve($request, 'skillpath/skills');

        try {
            [$record, $oldPublicId] = $skill->getConnection()->transaction(function () use ($skill, $data, $icon) {
                $parentId = $data['parent_id'] ?? null;
                if ($skill->exists && $parentId !== null) {
                    // Lock the hierarchy in a consistent order so two edits cannot introduce a cycle.
                    $parents = Skill::query()->select('id', 'parent_id')->orderBy('id')->lockForUpdate()->get()->keyBy('id');
                    $seen = [$skill->id => true];
                    for ($id = $parentId; $id !== null; $id = $parents[$id]->parent_id) {
                        if (isset($seen[$id]) || ! isset($parents[$id])) {
                            throw ValidationException::withMessages(['parent_id' => 'Choose an existing parent outside this skill’s hierarchy.']);
                        }
                        $seen[$id] = true;
                    }
                } elseif ($parentId !== null) {
                    if (! Skill::query()->lockForUpdate()->find($parentId)) {
                        throw ValidationException::withMessages(['parent_id' => 'The selected parent no longer exists.']);
                    }
                }

                if ($parentId !== null && (! $skill->exists || (int) $skill->parent_id !== (int) $parentId)) {
                    $parent = Skill::query()->lockForUpdate()->findOrFail($parentId);
                    if (! $parent->children()->exists() && ($parent->paths()->exists() || $parent->lessons()->exists()
                        || $parent->users()->exists() || $parent->quizzes()->exists() || $parent->quizQuestions()->exists())) {
                        throw ValidationException::withMessages(['parent_id' => 'This skill is already used as an assessable outcome. Review its references before turning it into a category.']);
                    }
                }
                $record = $skill->exists ? Skill::query()->lockForUpdate()->findOrFail($skill->id) : $skill;
                $oldPublicId = $record->icon_public_id;
                $record->fill($data)->fill($icon)->saveOrFail();

                return [$record, $oldPublicId];
            }, 3);
        } catch (Throwable $error) {
            $this->icons->cleanup($icon['icon_public_id'] ?? null);
            if ($error instanceof UniqueConstraintViolationException) {
                throw ValidationException::withMessages(['slug' => 'A skill with this or a similar name already exists.']);
            }
            throw $error;
        }

        if (array_key_exists('icon_public_id', $icon) && $oldPublicId !== $record->icon_public_id) {
            $this->icons->cleanup($oldPublicId);
        }

        return $record->load('parent:id,name')->loadCount(self::DEPENDENCIES);
    }
}
