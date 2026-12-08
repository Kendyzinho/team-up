<?php

namespace Tests\Unit;

use App\Services\Grouping\FallbackGrouper;
use App\Services\Grouping\ProposalValidator;
use PHPUnit\Framework\TestCase;

class FallbackGrouperTest extends TestCase
{
    /** @return list<array{code: string, level: string, preferred_role: ?string}> */
    private function students(int $n, int $high = 0): array
    {
        $levels = ['medium', 'low', 'none'];

        return array_map(fn ($i) => [
            'code' => 'A'.$i,
            'level' => $i <= $high ? 'high' : $levels[$i % 3],
            'preferred_role' => $i === $n ? 'lead' : 'dev',
        ], range(1, $n));
    }

    public static function sizes(): array
    {
        return [[7, 3], [23, 5], [30, 5], [5, 5], [2, 4]];
    }

    /** @dataProvider sizes */
    public function test_siempre_pasa_el_validador(int $n, int $size): void
    {
        $students = $this->students($n, 3);
        $proposal = (new FallbackGrouper)->group($students, $size);

        $this->assertSame([], (new ProposalValidator)->validate($proposal, array_column($students, 'code'), $size));
    }

    public function test_reparte_un_alto_por_grupo(): void
    {
        $students = $this->students(30, 6);
        $proposal = (new FallbackGrouper)->group($students, 5);
        $levels = array_column($students, 'level', 'code');

        foreach ($proposal['groups'] as $group) {
            $highs = array_filter($group['members'], fn ($c) => $levels[$c] === 'high');
            $this->assertCount(1, $highs);
        }
    }

    public function test_prefiere_lider_con_rol_de_liderazgo_que_no_sea_de_compromiso_bajo(): void
    {
        $students = [
            ['code' => 'A1', 'level' => 'medium', 'preferred_role' => 'dev'],
            ['code' => 'A2', 'level' => 'low', 'preferred_role' => 'lead'],
            ['code' => 'A3', 'level' => 'high', 'preferred_role' => 'lead'],
            ['code' => 'A4', 'level' => 'none', 'preferred_role' => 'dev'],
        ];

        $proposal = (new FallbackGrouper)->group($students, 4);

        $this->assertSame('A3', $proposal['groups'][0]['leader']);
    }

    public function test_el_respaldo_siempre_cumple_el_equilibrio(): void
    {
        mt_srand(7);
        $levels = ['high', 'medium', 'low', 'none'];
        for ($run = 0; $run < 300; $run++) {
            $n = mt_rand(2, 40);
            $size = mt_rand(2, 8);
            $students = array_map(fn ($i) => [
                'code' => 'A'.$i,
                'level' => $levels[mt_rand(0, 3)],
                'preferred_role' => mt_rand(0, 4) === 0 ? 'lead' : 'dev',
            ], range(1, $n));

            $proposal = (new FallbackGrouper)->group($students, $size);
            $errors = (new ProposalValidator)->validate($proposal, array_column($students, 'code'), $size, array_column($students, 'level', 'code'));

            $this->assertSame([], $errors, "n={$n} size={$size}");
        }
    }

    public function test_los_fijos_son_altos_bajos_y_sin_datos_y_coinciden_con_el_reparto_completo(): void
    {
        $students = $this->students(23, 6);
        $grouper = new FallbackGrouper;

        $anchors = $grouper->anchors($students, 5);
        $full = $grouper->group($students, 5);
        $levels = array_column($students, 'level', 'code');

        $this->assertCount(5, $anchors);
        foreach ($anchors as $i => $codes) {
            foreach ($codes as $code) {
                $this->assertContains($levels[$code], ['high', 'low', 'none']);
                $this->assertContains($code, $full['groups'][$i]['members']);
            }
        }
    }

    public function test_no_junta_a_los_sin_datos(): void
    {
        // Como Ingeniería de Software II: 30 alumnos, 3 sin coevaluaciones previas.
        $students = array_map(fn ($i) => [
            'code' => 'A'.$i,
            'level' => $i <= 3 ? 'none' : ($i <= 12 ? 'high' : ($i <= 18 ? 'low' : 'medium')),
            'preferred_role' => 'dev',
        ], range(1, 30));

        foreach ((new FallbackGrouper)->group($students, 5)['groups'] as $group) {
            $none = count(array_intersect($group['members'], ['A1', 'A2', 'A3']));
            $this->assertLessThanOrEqual(1, $none);
        }
    }
}
