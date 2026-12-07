<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@uta.cl'],
            [
                'name' => 'Administrador UTA',
                'password' => 'password',
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
            ],
        );

        foreach ([
            ['juan.perez@uta.cl', 'Juan Pérez'],
            ['maria.gonzalez@uta.cl', 'María González'],
        ] as [$email, $name]) {
            User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => 'password',
                    'role' => User::ROLE_TEACHER,
                    'career' => 'Ingeniería Civil en Computación e Informática',
                    'is_active' => true,
                ],
            );
        }

        $this->call([
            CurriculumSeeder::class,
            DemoSeeder::class,
        ]);

        $this->command?->info('Seed completado:');
        $this->command?->info('  Admin:    admin@uta.cl / password');
        $this->command?->info('  Docente:  juan.perez@uta.cl / password (CC224-A, modo asignado)');
        $this->command?->info('  Docente:  maria.gonzalez@uta.cl / password (CC106-B, modo libre)');
        $this->command?->info('  Alumno:   ana.silva@alumnos.uta.cl / password');
    }
}
