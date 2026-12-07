<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isStudent() ?? false;
    }

    public function rules(): array
    {
        return [
            'section_id' => ['required', 'integer', 'exists:sections,id'],
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
            'max_members' => ['required', 'integer', 'min:2', 'max:10'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Debes indicar un nombre para el grupo.',
            'section_id.exists' => 'La sección seleccionada no existe.',
        ];
    }
}
