<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        $user = User::where('username', $request->username)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Username atau password salah'], 401);
        }

        if (! $user->is_aktif) {
            return response()->json(['message' => 'Akun Anda sedang dinonaktifkan. Hubungi Administrator.'], 403);
        }

        $token = $user->createToken('simonika-token')->plainTextToken;

        $user->load('jabatan');

        return response()->json([
            'message' => 'Login berhasil',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'nip' => $user->nip,
                'username' => $user->username,
                'role' => $user->role,
                'jabatan_id' => $user->jabatan_id,
                'padukuhan' => $user->padukuhan,
                'pagu_tukin' => $user->pagu_tukin,
                'is_aktif' => $user->is_aktif,
                'jabatan' => $user->jabatan,
            ],
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logout berhasil']);
    }
}
