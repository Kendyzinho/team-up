<?php

namespace Database\Factories;

use App\Models\Subject;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Subject>
 */
class SubjectFactory extends Factory
{
    public function definition(): array
    {
        return [
            'code' => strtoupper(fake()->unique()->bothify('CC###')),
            'name' => fake()->unique()->words(3, true),
            'credits' => 6,
            'semester' => fake()->numberBetween(1, 11),
            'area' => 'PS',
            'is_active' => true,
        ];
    }
}
