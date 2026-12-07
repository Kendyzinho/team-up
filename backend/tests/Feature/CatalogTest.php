<?php

namespace Tests\Feature;

use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_estudiante_ve_solo_sus_secciones(): void
    {
        $mine = Section::factory()->create();
        $other = Section::factory()->create(['subject_id' => $mine->subject_id, 'code' => 'Z']);
        Section::factory()->create();
        Subject::factory()->create();
        $student = User::factory()->student()->create();
        $mine->students()->attach($student);

        $response = $this->actingAs($student)->getJson('/api/subjects')->assertOk();

        $response->assertJsonCount(1, 'data')
            ->assertJsonCount(1, 'data.0.sections')
            ->assertJsonPath('data.0.sections.0.id', $mine->id)
            ->assertJsonPath('data.0.sections.0.group_mode', 'free');
        $this->assertNotSame($other->id, $response->json('data.0.sections.0.id'));
    }

    public function test_docente_no_ve_ramos_sin_secciones_activas(): void
    {
        Section::factory()->create();
        Subject::factory()->count(3)->create();
        $teacher = User::factory()->teacher()->create();

        $this->actingAs($teacher)->getJson('/api/subjects')->assertOk()->assertJsonCount(1, 'data');
    }
}
