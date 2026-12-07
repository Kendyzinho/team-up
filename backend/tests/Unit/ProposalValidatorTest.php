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
}
