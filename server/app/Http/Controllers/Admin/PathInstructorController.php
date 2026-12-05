<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Path;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PathInstructorController extends Controller
{
    public function options(Request $request)
    {
        $data = $request->validate(['search' => 'nullable|string|max:100']);

        return User::where('role', 'instructor')->where('is_active', true)
            ->when($data['search'] ?? null, fn ($query, $term) => $query->where('name', 'like', '%'.$term.'%'))
            ->orderBy('name')->orderBy('id')->paginate(50, ['id', 'name']);
    }

    public function index(Path $path): array
    {
        return ['instructors' => $path->instructors()->get(['users.id', 'users.name'])];
    }

    public function update(Request $request, Path $path): array
    {
        $data = $request->validate(['instructor_ids' => 'present|array|max:50',
            'instructor_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->where('role', 'instructor')->where('is_active', true)]]);
        $path->getConnection()->transaction(function () use ($path, $data) {
            $path->newQuery()->lockForUpdate()->findOrFail($path->id);
            $path->instructors()->sync($data['instructor_ids']);
        });

        return $this->index($path);
    }
}
