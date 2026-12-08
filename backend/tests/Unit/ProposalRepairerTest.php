<?php

namespace Tests\Unit;

use App\Services\Grouping\ProposalRepairer;
use App\Services\Grouping\ProposalValidator;
use PHPUnit\Framework\TestCase;

class ProposalRepairerTest extends TestCase
{
    /** 9 alumnos en 3 grupos de 3: A1-A3 altos, A4-A6 bajos, A7-A9 medios. */
    private function students(): array
    {
        $level = fn (int $i) => $i <= 3 ? 'high' : ($i <= 6 ? 'low' : 'medium');

        return array_map(fn ($i) => [
            'code' => 'A'.$i,
            'level' => $level($i),
            'preferred_role' => $i === 8 ? 'lead' : 'dev',
        ], range(1, 9));
    }

    private const ANCHORS = [['A1', 'A4'], ['A2', 'A5'], ['A3', 'A6']];

    private function levels(): array
    {
        return array_column($this->students(), 'level', 'code');
    }

    private function codes(): array
    {
        return array_column($this->students(), 'code');
    }

    private function repair(array $groups): array
    {
        return (new ProposalRepairer)->repair(['groups' => $groups], $this->students(), self::ANCHORS, [3, 3, 3]);
    }

    private function assertValid(array $proposal): void
    {
        $this->assertSame([], (new ProposalValidator)->validate($proposal, $this->codes(), 3, $this->levels()));
    }

    public function test_cambia_un_lider_de_compromiso_bajo(): void
    {
        $fixed = $this->repair([
            ['members' => ['A1', 'A4', 'A7'], 'leader' => 'A4', 'reason' => 'x'],
            ['members' => ['A2', 'A5', 'A8'], 'leader' => 'A2', 'reason' => 'y'],
            ['members' => ['A3', 'A6', 'A9'], 'leader' => 'A3', 'reason' => 'z'],
        ]);

        $this->assertNotSame('A4', $fixed['groups'][0]['leader']);
        $this->assertSame('x', $fixed['groups'][0]['reason'], 'conserva el motivo de la IA');
        $this->assertValid($fixed);
    }

    public function test_prefiere_como_nuevo_lider_a_quien_quiere_coordinar(): void
    {
        $fixed = $this->repair([
            ['members' => ['A1', 'A4', 'A7'], 'leader' => 'A1', 'reason' => 'x'],
            ['members' => ['A2', 'A5', 'A8'], 'leader' => 'A5', 'reason' => 'y'],
            ['members' => ['A3', 'A6', 'A9'], 'leader' => 'A3', 'reason' => 'z'],
        ]);

        $this->assertSame('A8', $fixed['groups'][1]['leader']);
    }

    public function test_arregla_repetidos_faltantes_y_fijos_movidos(): void
    {
        // Como el intento real de Gemini: A7 repetido, falta A9 y movió a A6 (fijo del grupo 3).
        $fixed = $this->repair([
            ['members' => ['A1', 'A4', 'A7'], 'leader' => 'A1', 'reason' => 'x'],
            ['members' => ['A2', 'A5', 'A6'], 'leader' => 'A2', 'reason' => 'y'],
            ['members' => ['A3', 'A7', 'A8'], 'leader' => 'A3', 'reason' => 'z'],
        ]);

        $this->assertContains('A6', $fixed['groups'][2]['members']);
        $this->assertValid($fixed);
    }

    public function test_quita_codigos_inventados(): void
    {
        $fixed = $this->repair([
            ['members' => ['A1', 'A4', 'A7', 'A99'], 'leader' => 'A1', 'reason' => 'x'],
            ['members' => ['A2', 'A5', 'A8'], 'leader' => 'A2', 'reason' => 'y'],
            ['members' => ['A3', 'A6', 'A9'], 'leader' => 'A3', 'reason' => 'z'],
        ]);

        $this->assertNotContains('A99', $fixed['groups'][0]['members']);
        $this->assertValid($fixed);
    }

    public function test_no_inventa_grupos_si_la_ia_entrego_otra_cantidad(): void
    {
        $fixed = $this->repair([
            ['members' => ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'], 'leader' => 'A1', 'reason' => 'x'],
        ]);

        $this->assertCount(1, $fixed['groups'], 'queda para el validador y el reintento');
    }
}
