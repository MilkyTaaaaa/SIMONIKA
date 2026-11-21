<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $query = User::with('jabatan');

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }

        if ($request->filled('jabatan_id')) {
            $query->where('jabatan_id', $request->jabatan_id);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'username' => 'required|string|unique:users,username',
            'password' => 'required|string|min:6',
            'name' => 'required|string',
            'nip' => 'nullable|string|max:50',
            'role' => 'required|in:pamong,lurah,admin',
            'jabatan_id' => 'nullable|exists:jabatan,id',
            'padukuhan' => 'nullable|string',
            'pagu_tukin' => 'nullable|integer|min:0',
            'is_aktif' => 'sometimes|boolean',
        ]);

        $validated['password'] = Hash::make($validated['password']);
        $user = User::create($validated);

        return response()->json(['message' => 'User berhasil dibuat', 'data' => $user->load('jabatan')], 201);
    }

    public function update(Request $request, User $user)
    {
        $validated = $request->validate([
            'username' => 'sometimes|string|unique:users,username,'.$user->id,
            'name' => 'sometimes|string',
            'nip' => 'nullable|string|max:50',
            'role' => 'sometimes|in:pamong,lurah,admin',
            'jabatan_id' => 'nullable|exists:jabatan,id',
            'padukuhan' => 'nullable|string',
            'pagu_tukin' => 'nullable|integer|min:0',
            'is_aktif' => 'sometimes|boolean',
            'password' => 'sometimes|string|min:6',
        ]);

        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        $user->update($validated);

        return response()->json(['message' => 'User berhasil diperbarui', 'data' => $user->fresh()->load('jabatan')]);
    }

    public function destroy(User $user)
    {
        $user->delete();

        return response()->json(['message' => 'User berhasil dihapus']);
    }
}
