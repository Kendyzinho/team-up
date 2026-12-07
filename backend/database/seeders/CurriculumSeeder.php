<?php

namespace Database\Seeders;

use App\Models\Subject;
use Illuminate\Database\Seeder;

/**
 * Malla de Ingeniería Civil en Computación e Informática (UTA).
 * Áreas: PS programación y software, DI datos e IA, RS redes y sistemas,
 * GP gestión y proyectos, CB ciencias básicas, FG formación general.
 */
class CurriculumSeeder extends Seeder
{
    public const SUBJECTS = [
        // [código, nombre, créditos, semestre, área]
            ['MA067', 'Introducción al Cálculo', 7, 1, 'CB'],
            ['MA069', 'Introducción al Álgebra', 7, 1, 'CB'],
            ['CC198', 'Introducción a Ingeniería Informática', 4, 1, 'FG'],
            ['CC210', 'Taller de Desarrollo Personal', 4, 1, 'FG'],
            ['CC199', 'Taller de Programación I', 6, 1, 'PS'],
            ['MA601', 'Cálculo I', 8, 2, 'CB'],
            ['MA611', 'Álgebra I', 8, 2, 'CB'],
            ['FI035', 'Introducción a la Física', 4, 2, 'CB'],
            ['CC206', 'Introducción al Trabajo en Proyectos', 6, 2, 'GP'],
            ['CC208', 'Taller de Programación II', 6, 2, 'PS'],
            ['MA602', 'Cálculo II', 8, 3, 'CB'],
            ['MA612', 'Álgebra II', 8, 3, 'CB'],
            ['FI601', 'Mecánica Clásica', 5, 3, 'CB'],
            ['CC209', 'Programación Orientada a Objetos', 5, 3, 'PS'],
            ['CC211', 'Fundamentos de Lenguajes de Programación', 4, 3, 'PS'],
            ['MA603', 'Cálculo III', 4, 4, 'CB'],
            ['MA220', 'Ecuaciones Diferenciales', 4, 4, 'CB'],
            ['IE078', 'Electricidad y Sistemas Digitales', 6, 4, 'RS'],
            ['CC222', 'Algoritmos y Estructuras de Datos', 6, 4, 'PS'],
            ['CC091', 'Proyecto I', 6, 4, 'GP'],
            ['DE181', 'Taller de Comunicación Oral y Escrita', 4, 4, 'FG'],
            ['FI604', 'Electromagnetismo', 5, 5, 'CB'],
            ['MA424', 'Estadística y Probabilidad', 4, 5, 'CB'],
            ['CC082', 'Arquitectura de Computadores', 6, 5, 'RS'],
            ['CC212', 'Tecnología de Objetos', 6, 5, 'PS'],
            ['CC083', 'Taller de Técnicas de Programación', 6, 5, 'PS'],
            ['CC214', 'Taller de Ética y Responsabilidad Social del Informático', 3, 5, 'FG'],
            ['CC052', 'Tecnologías Web', 6, 6, 'PS'],
            ['IN056', 'Gestión de Empresas', 4, 6, 'GP'],
            ['CC359', 'Sistemas Operativos', 6, 6, 'RS'],
            ['CC415', 'Bases de Datos', 6, 6, 'DI'],
            ['CC216', 'Proyecto II', 5, 6, 'GP'],
            ['DI165', 'Inglés I', 3, 6, 'FG'],
            ['CC218', 'Ingeniería de Software I', 6, 7, 'PS'],
            ['CC219', 'Taller de Aplicaciones Web', 5, 7, 'PS'],
            ['CC093', 'Comunicación de Datos y Redes', 6, 7, 'RS'],
            ['CC223', 'Sistemas de Información', 5, 7, 'GP'],
            ['CC094', 'Teoría de la Computación', 5, 7, 'PS'],
            ['DI166', 'Inglés II', 3, 7, 'FG'],
            ['CC224', 'Ingeniería de Software II', 6, 8, 'PS'],
            ['CC225', 'Análisis y Diseño de Algoritmos', 5, 8, 'PS'],
            ['CC106', 'Sistemas Distribuidos', 6, 8, 'RS'],
            ['CC132', 'Laboratorio Redes', 4, 8, 'RS'],
            ['CC226', 'Proyecto III', 5, 8, 'GP'],
            ['YY128', 'Electivo de Formación Profesional I', 4, 8, 'FG'],
            ['CC506', 'Práctica Profesional I', 6, 8, 'FG'],
            ['CC227', 'Gestión de Procesos de Negocios', 5, 9, 'GP'],
            ['CC228', 'Inteligencia Artificial', 6, 9, 'DI'],
            ['CC229', 'Aplicaciones Distribuidas', 6, 9, 'RS'],
            ['IN053', 'Introducción a la Economía', 4, 9, 'GP'],
            ['CC230', 'Taller de Emprendimiento Tecnológico', 5, 9, 'GP'],
            ['CC231', 'Arquitectura de Software', 4, 9, 'PS'],
            ['IN115', 'Modelos de Optimización', 4, 10, 'DI'],
            ['CC096', 'Inteligencia de Negocios', 6, 10, 'DI'],
            ['CC232', 'Gestión de Seguridad Informática', 4, 10, 'RS'],
            ['IN044', 'Preparación y Evaluación de Proyectos', 5, 10, 'GP'],
            ['CC233', 'Proyecto IV', 6, 10, 'GP'],
            ['CC234', 'Minería de Datos', 5, 10, 'DI'],
            ['CC237', 'Práctica Profesional II', 11, 10, 'FG'],
            ['YY129', 'Electivo de Formación Profesional II', 4, 11, 'FG'],
            ['YY130', 'Electivo de Formación Profesional III', 4, 11, 'FG'],
            ['YY131', 'Electivo de Formación Profesional IV', 4, 11, 'FG'],
            ['CC235', 'Taller de Gestión de TIC', 6, 11, 'GP'],
            ['CC236', 'Actividad de Titulación', 9, 11, 'FG'],
            ['DI167', 'Inglés III', 3, 11, 'FG'],
    ];

    public function run(): void
    {
        foreach (self::SUBJECTS as [$code, $name, $credits, $semester, $area]) {
            Subject::updateOrCreate(
                ['code' => $code],
                [
                    'name' => $name,
                    'credits' => $credits,
                    'semester' => $semester,
                    'area' => $area,
                    'is_active' => true,
                ],
            );
        }
    }
}
