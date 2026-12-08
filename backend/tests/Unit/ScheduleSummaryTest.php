<?php

namespace Tests\Unit;

use App\Services\Grouping\ScheduleSummary;
use PHPUnit\Framework\TestCase;

class ScheduleSummaryTest extends TestCase
{
    public function test_describe_los_bloques_que_comparten_todos(): void
    {
        $text = (new ScheduleSummary)->describe([
            ['lun' => ['m', 't'], 'mie' => ['m'], 'jue' => ['n']],
            ['lun' => ['m'], 'mie' => ['m', 't'], 'jue' => ['n']],
            ['lun' => ['m'], 'mie' => ['m'], 'jue' => ['n', 'm']],
        ]);

        $this->assertSame('Todos pueden el lunes y miércoles en la mañana, y el jueves en la noche.', $text);
    }

    public function test_sin_bloque_comun_indica_el_mas_compartido(): void
    {
        $text = (new ScheduleSummary)->describe([
            ['mar' => ['t']],
            ['mar' => ['t'], 'vie' => ['m']],
            ['mar' => ['t']],
            ['vie' => ['m']],
        ]);

        $this->assertSame('No tienen un horario común a todos; el más compartido es el martes en la tarde (3 de 4).', $text);
    }

    public function test_sin_disponibilidad_no_dice_nada(): void
    {
        $this->assertSame('', (new ScheduleSummary)->describe([[], []]));
    }
}
