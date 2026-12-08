<?php

namespace Tests\Unit;

use App\Services\Grouping\ProposalValidator;
use PHPUnit\Framework\TestCase;

class ProposalValidatorTest extends TestCase
{
    private function codes(int $n): array
    {
        return array_map(fn ($i) => 'A'.$i, range(1, $n));
    }

    private function group(array $members, ?string $leader = null): array
    {
        return ['members' => $members, 'leader' => $leader ?? $members[0], 'reason' => 'x'];
    }

    public function test_propuesta_valida_no_tiene_errores(): void
    {
        $proposal = ['groups' => [
            $this->group(['A1', 'A2', 'A3']),
            $this->group(['A4', 'A5']),
        ]];

        $this->assertSame([], (new ProposalValidator)->validate($proposal, $this->codes(5), 3));
    }

    public function test_detecta_repetido_y_faltante(): void
    {
        $proposal = ['groups' => [
            $this->group(['A1', 'A2', 'A3']),
            $this->group(['A3', 'A4']),
        ]];

        $errors = (new ProposalValidator)->validate($proposal, $this->codes(5), 3);

        $this->assertContains('A3 está repetido.', $errors);
        $this->assertContains('Falta A5.', $errors);
    }

    public function test_detecta_codigo_inventado(): void
    {
        $proposal = ['groups' => [$this->group(['A1', 'A2', 'A9'])]];

        $this->assertContains('Código desconocido: A9.', (new ProposalValidator)->validate($proposal, ['A1', 'A2', 'A3'], 3));
    }

    public function test_detecta_tamanios_fuera_de_rango_y_cantidad_de_grupos(): void
    {
        $proposal = ['groups' => [
            $this->group(['A1', 'A2', 'A3', 'A4', 'A5', 'A6']),
            $this->group(['A7']),
        ]];

        $errors = (new ProposalValidator)->validate($proposal, $this->codes(7), 5);

        $this->assertContains('Grupo 1 tiene 6 integrantes (debe tener entre 3 y 4).', $errors);
        $this->assertContains('Grupo 2 tiene 1 integrantes (debe tener entre 3 y 4).', $errors);
    }

    public function test_detecta_lider_que_no_es_integrante(): void
    {
        $proposal = ['groups' => [$this->group(['A1', 'A2'], 'A3'), $this->group(['A3'])]];

        $this->assertContains('El líder del grupo 1 no es integrante.', (new ProposalValidator)->validate($proposal, $this->codes(3), 2));
    }

    public function test_cuenta_grupos_esperados(): void
    {
        $proposal = ['groups' => [$this->group(['A1', 'A2', 'A3', 'A4'])]];

        $this->assertContains('Se esperaban 2 grupos y llegaron 1.', (new ProposalValidator)->validate($proposal, $this->codes(4), 3));
    }

    public function test_exige_equilibrio_de_compromiso(): void
    {
        $levels = ['A1' => 'high', 'A2' => 'high', 'A3' => 'low', 'A4' => 'low', 'A5' => 'medium', 'A6' => 'medium'];
        $unbalanced = ['groups' => [
            $this->group(['A1', 'A2', 'A5']),
            $this->group(['A3', 'A4', 'A6']),
        ]];

        $errors = (new ProposalValidator)->validate($unbalanced, array_keys($levels), 3, $levels);

        $this->assertContains('El grupo 2 debe tener al menos 1 estudiante(s) de compromiso alto y tiene 0.', $errors);
        $this->assertContains('El grupo 2 tiene 2 estudiante(s) de compromiso bajo (máximo 1).', $errors);
    }

    public function test_el_lider_no_es_de_compromiso_bajo_si_hay_otra_opcion(): void
    {
        $levels = ['A1' => 'high', 'A2' => 'low', 'A3' => 'medium', 'A4' => 'medium'];
        $proposal = ['groups' => [
            $this->group(['A2', 'A1'], 'A2'),
            $this->group(['A3', 'A4']),
        ]];

        $this->assertContains(
            'El líder del grupo 1 tiene compromiso bajo; elige a otro integrante.',
            (new ProposalValidator)->validate($proposal, array_keys($levels), 2, $levels),
        );
    }

    public function test_propuesta_equilibrada_pasa(): void
    {
        $levels = ['A1' => 'high', 'A2' => 'high', 'A3' => 'low', 'A4' => 'low', 'A5' => 'medium', 'A6' => 'none'];
        $balanced = ['groups' => [
            $this->group(['A1', 'A3', 'A5']),
            $this->group(['A2', 'A4', 'A6']),
        ]];

        $this->assertSame([], (new ProposalValidator)->validate($balanced, array_keys($levels), 3, $levels));
    }

    public function test_exige_repartir_a_los_sin_datos(): void
    {
        $proposal = ['groups' => [
            ['members' => ['A1', 'A2', 'A3'], 'leader' => 'A1'],
            ['members' => ['A4', 'A5', 'A6'], 'leader' => 'A4'],
        ]];
        $levels = ['A1' => 'medium', 'A2' => 'none', 'A3' => 'none', 'A4' => 'medium', 'A5' => 'medium', 'A6' => 'medium'];

        $errors = (new ProposalValidator)->validate($proposal, array_keys($levels), 3, $levels);

        $this->assertContains('El grupo 1 tiene 2 estudiante(s) sin datos de compromiso (máximo 1).', $errors);
    }
}
