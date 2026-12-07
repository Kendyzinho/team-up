<?php

namespace Database\Factories;

use App\Models\Group;
use App\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Group>
 */
class GroupFactory extends Factory
{
    public function definition(): array
    {
        return [
            'section_id' => Section::factory(),
            'name' => 'Grupo '.fake()->unique()->numberBetween(1, 9999),
            'max_members' => 5,
            'status' => 'open',
        ];
    }
}
