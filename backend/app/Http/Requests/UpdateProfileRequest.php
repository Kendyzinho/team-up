<?php

namespace App\Http\Requests;

use App\Models\StudentProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'skills' => ['present', 'array', 'max:6'],
            'skills.*' => ['integer', 'distinct', 'exists:skills,id'],
            'preferred_role' => ['nullable', Rule::in(StudentProfile::ROLES)],
            'availability' => ['nullable', 'array'],
            'goal' => ['nullable', Rule::in(StudentProfile::GOALS)],
            'bio' => ['nullable', 'string', 'max:500'],
            'github_url' => ['nullable', 'url', 'max:255'],
            'linkedin_url' => ['nullable', 'url', 'max:255'],
            'portfolio_url' => ['nullable', 'url', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $availability = $this->input('availability');
                if (! is_array($availability)) {
                    return;
                }
                foreach ($availability as $day => $slots) {
                    $validDay = in_array($day, StudentProfile::DAYS, true);
                    $validSlots = is_array($slots) && array_diff($slots, StudentProfile::SLOTS) === [];
                    if (! $validDay || ! $validSlots) {
                        $validator->errors()->add('availability', 'La disponibilidad tiene días u horarios no válidos.');

                        return;
                    }
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'skills.max' => 'Puedes elegir hasta 6 habilidades.',
            'skills.*.exists' => 'Una de las habilidades no existe.',
            'preferred_role.in' => 'El rol elegido no es válido.',
            'goal.in' => 'La meta elegida no es válida.',
            'bio.max' => 'El texto libre puede tener hasta 500 caracteres.',
            '*.url' => 'Debe ser un enlace válido (https://...).',
        ];
    }
}
