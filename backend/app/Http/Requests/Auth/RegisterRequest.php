<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'required',
                'string',
                'email',
                'max:150',
                'regex:/^[a-zA-Z0-9._%+-]+@alumnos\.uta\.cl$/i',
                Rule::unique('users', 'email'),
            ],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'career' => ['nullable', 'string', 'max:120'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.regex' => 'Debes registrarte con tu correo institucional @alumnos.uta.cl.',
            'email.unique' => 'Ya existe una cuenta con ese correo institucional.',
            'password.confirmed' => 'La confirmación de contraseña no coincide.',
        ];
    }
}
