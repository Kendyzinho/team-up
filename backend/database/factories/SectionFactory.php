<?php

namespace Database\Factories;

use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Section>
 */
class SectionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'subject_id' => Subject::factory(),
            'teacher_id' => User::factory()->teacher(),
            'code' => fake()->unique()->bothify('?#'),
            'period' => '2026-2',
            'is_active' => true,
            'group_mode' => 'free',
        ];
    }

    public function assigned(): static
    {
        return $this->state(['group_mode' => 'assigned']);
    }
}
