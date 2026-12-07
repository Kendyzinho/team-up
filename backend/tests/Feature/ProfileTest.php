<?php

namespace Tests\Feature;

use App\Models\Skill;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_mi_malla_agrupa_por_semestre_y_calcula_avance(): void
    {
        $s1 = Subject::factory()->create(['semester' => 1, 'credits' => 6]);
        $s2 = Subject::factory()->create(['semester' => 1, 'credits' => 4]);
        Subject::factory()->create(['semester' => 2, 'credits' => 10]);
        $student = User::factory()->student()->create();
        $student->approvedSubjects()->attach($s1, ['period' => '2023-1']);

        $response = $this->actingAs($student)->getJson('/api/my/curriculum')->assertOk();

        $response->assertJsonPath('approved_credits', 6)
            ->assertJsonPath('total_credits', 20)
            ->assertJsonPath('percent', 30)
            ->assertJsonCount(2, 'semesters')
            ->assertJsonPath('semesters.0.number', 1)
            ->assertJsonCount(2, 'semesters.0.subjects');

        $subjects = collect($response->json('semesters.0.subjects'))->keyBy('id');
        $this->assertTrue($subjects[$s1->id]['approved']);
        $this->assertFalse($subjects[$s2->id]['approved']);
    }

    public function test_guarda_y_relee_su_perfil(): void
    {
        $student = User::factory()->student()->create();
        $skills = collect(['Backend', 'Testing'])->map(fn ($n) => Skill::create(['name' => $n]));

        $payload = [
            'skills' => $skills->pluck('id')->all(),
            'preferred_role' => 'dev',
            'availability' => ['lun' => ['m', 't'], 'vie' => ['n']],
            'goal' => 'learn',
            'bio' => 'Me gusta el backend.',
            'github_url' => 'https://github.com/alguien',
            'linkedin_url' => null,
            'portfolio_url' => null,
        ];

        $this->actingAs($student)->putJson('/api/my/profile', $payload)->assertOk();

        $this->actingAs($student)->getJson('/api/my/profile')
            ->assertOk()
            ->assertJsonPath('data.preferred_role', 'dev')
            ->assertJsonPath('data.goal', 'learn')
            ->assertJsonPath('data.availability.lun', ['m', 't'])
            ->assertJsonPath('data.skills', $skills->pluck('id')->all());
    }

    public function test_valores_invalidos_dan_422(): void
    {
        $student = User::factory()->student()->create();

        $this->actingAs($student)->putJson('/api/my/profile', [
            'skills' => [999],
            'preferred_role' => 'jefe',
            'availability' => ['dom' => ['m'], 'lun' => ['x']],
            'goal' => 'nada',
            'github_url' => 'no-es-url',
        ])->assertStatus(422)->assertJsonValidationErrors([
            'skills.0', 'preferred_role', 'availability', 'goal', 'github_url',
        ]);
    }

    public function test_docente_no_tiene_perfil_de_estudiante(): void
    {
        $teacher = User::factory()->teacher()->create();

        $this->actingAs($teacher)->getJson('/api/my/profile')->assertForbidden();
        $this->actingAs($teacher)->getJson('/api/my/curriculum')->assertForbidden();
    }

    public function test_lista_de_habilidades(): void
    {
        Skill::create(['name' => 'Redes']);
        $student = User::factory()->student()->create();

        $this->actingAs($student)->getJson('/api/skills')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Redes');
    }
}
