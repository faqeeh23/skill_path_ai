<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
class LearningPreferencesController extends Controller
{
    public function show(Request $request): array
    {
        return [...['minutes' => 30, 'notifications' => true], ...($request->user()->learning_preferences ?? [])];
    }
    public function update(Request $request): array
    {
        $data = $request->validate(['minutes' => 'required|integer|in:15,20,30,45,60', 'notifications' => 'required|boolean']);
        $request->user()->forceFill(['learning_preferences' => $data])->save();
        return $data;
    }
}
