<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EnrollmentRulesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{Section, User} */
    private function sectionWithStudent(bool $enrolled, string $mode = 'free'): array
    {
        $section = Section::factory()->create(['group_mode' => $mode]);
        $student = User::factory()->student()->create();

        if ($enrolled) {
            $section->students()->attach($student);
        }

        return [$section, $student];
    }

    private function createGroup(User $student, Section $section)
    {
        return $this->actingAs($student)->postJson('/api/groups', [
            'section_id' => $section->id,
            'name' => 'Alfa',
            'max_members' => 4,
        ]);
    }

    private function openGroupIn(Section $section): Group
    {
        $leader = User::factory()->student()->create();
        $section->students()->attach($leader);
        $group = Group::factory()->create(['section_id' => $section->id, 'leader_id' => $leader->id]);
        $group->members()->create(['user_id' => $leader->id, 'role' => 'leader']);

        return $group;
    }

    public function test_no_inscrito_no_puede_crear_grupo(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: false);

        $this->createGroup($student, $section)
            ->assertStatus(422)
            ->assertJsonValidationErrors('section_id');
    }

    public function test_en_modo_asignado_no_se_crea_grupo(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: true, mode: 'assigned');

        $this->createGroup($student, $section)
            ->assertStatus(422)
            ->assertJsonValidationErrors('section_id');
    }

    public function test_inscrito_en_modo_libre_crea_grupo(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: true);

        $this->createGroup($student, $section)->assertCreated();
    }

    public function test_no_inscrito_no_puede_postular(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: false);
        $group = $this->openGroupIn($section);

        $this->actingAs($student)->postJson("/api/groups/{$group->id}/applications")
            ->assertStatus(422)
            ->assertJsonValidationErrors('group');
    }

    public function test_en_modo_asignado_no_se_postula(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: true, mode: 'assigned');
        $group = $this->openGroupIn($section);

        $this->actingAs($student)->postJson("/api/groups/{$group->id}/applications")
            ->assertStatus(422)
            ->assertJsonValidationErrors('group');
    }

    public function test_inscrito_en_modo_libre_postula(): void
    {
        [$section, $student] = $this->sectionWithStudent(enrolled: true);
        $group = $this->openGroupIn($section);

        $this->actingAs($student)->postJson("/api/groups/{$group->id}/applications")
            ->assertCreated();
    }
}
