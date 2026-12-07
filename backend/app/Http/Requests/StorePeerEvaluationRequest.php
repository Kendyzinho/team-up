<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StorePeerEvaluationRequest extends FormRequest
{
    public const ASPECTS = ['contribution', 'deadlines', 'communication'];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'evaluated_id' => ['required', 'integer', 'exists:users,id'],
            'contribution' => ['required', 'integer', 'between:1,5'],
            'deadlines' => ['required', 'integer', 'between:1,5'],
            'communication' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $low = collect(self::ASPECTS)->contains(fn ($a) => (int) $this->input($a) <= 2);
                if ($low && mb_strlen(trim((string) $this->input('comment'))) < 10) {
                    $validator->errors()->add('comment', 'Si pones un 1 o un 2, explica por qué (al menos 10 caracteres).');
                }
            },
        ];
    }
}
