<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Group;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => 'admin@uta.cl'],
            [
                'name' => 'Administrador UTA',
                'password' => 'password',
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
            ],
        );

        $teacher = User::firstOrCreate(
            ['email' => 'juan.perez@uta.cl'],
            [
                'name' => 'Juan Pérez',
                'password' => 'password',
                'role' => User::ROLE_TEACHER,
                'career' => 'Ingeniería Civil en Computación',
                'is_active' => true,
            ],
        );

        $teacher2 = User::firstOrCreate(
            ['email' => 'maria.gonzalez@uta.cl'],
            [
                'name' => 'María González',
                'password' => 'password',
                'role' => User::ROLE_TEACHER,
                'career' => 'Ingeniería Civil Matemática',
                'is_active' => true,
            ],
        );

        $students = collect([
            ['name' => 'Ana Silva', 'email' => 'ana.silva@alumnos.uta.cl'],
            ['name' => 'Bruno Díaz', 'email' => 'bruno.diaz@alumnos.uta.cl'],
            ['name' => 'Carla Rojas', 'email' => 'carla.rojas@alumnos.uta.cl'],
            ['name' => 'Diego Muñoz', 'email' => 'diego.munoz@alumnos.uta.cl'],
            ['name' => 'Elena Torres', 'email' => 'elena.torres@alumnos.uta.cl'],
            ['name' => 'Felipe Araya', 'email' => 'felipe.araya@alumnos.uta.cl'],
        ])->map(fn (array $student) => User::firstOrCreate(
            ['email' => $student['email']],
            [
                'name' => $student['name'],
                'password' => 'password',
                'role' => User::ROLE_STUDENT,
                'career' => 'Ingeniería Civil en Computación',
                'is_active' => true,
            ],
        ));

        $programming = Subject::updateOrCreate(
            ['code' => 'ING101'],
            [
                'name' => 'Introducción a la Programación',
                'description' => 'Fundamentos de programación y resolución de problemas.',
                'credits' => 6,
                'is_active' => true,
            ],
        );

        $calculus = Subject::updateOrCreate(
            ['code' => 'MAT201'],
            [
                'name' => 'Cálculo Diferencial e Integral',
                'description' => 'Límites, derivadas e integrales con aplicaciones.',
                'credits' => 8,
                'is_active' => true,
            ],
        );

        $physics = Subject::updateOrCreate(
            ['code' => 'FIS301'],
            [
                'name' => 'Física General',
                'description' => 'Mecánica, cinemática y dinámica.',
                'credits' => 7,
                'is_active' => true,
            ],
        );

        $programmingA = Section::updateOrCreate(
            ['subject_id' => $programming->id, 'code' => 'A', 'period' => '2026-2'],
            [
                'teacher_id' => $teacher->id,
                'schedule' => 'Lunes y miércoles 10:00 - 11:30',
                'room' => 'Aula 203',
                'is_active' => true,
            ],
        );

        Section::updateOrCreate(
            ['subject_id' => $programming->id, 'code' => 'B', 'period' => '2026-2'],
            [
                'teacher_id' => $teacher2->id,
                'schedule' => 'Martes y jueves 08:00 - 09:30',
                'room' => 'Laboratorio 3',
                'is_active' => true,
            ],
        );

        Section::updateOrCreate(
            ['subject_id' => $calculus->id, 'code' => 'A', 'period' => '2026-2'],
            [
                'teacher_id' => $teacher2->id,
                'schedule' => 'Lunes 14:00 - 15:30',
                'room' => 'Aula 101',
                'is_active' => true,
            ],
        );

        Section::updateOrCreate(
            ['subject_id' => $physics->id, 'code' => 'A', 'period' => '2026-2'],
            [
                'teacher_id' => $teacher->id,
                'schedule' => 'Viernes 10:00 - 11:30',
                'room' => 'Aula 305',
                'is_active' => true,
            ],
        );

        $innovation = Group::updateOrCreate(
            ['section_id' => $programmingA->id, 'name' => 'Los Innovadores'],
            [
                'leader_id' => $students[0]->id,
                'description' => 'Equipo enfocado en proyectos de innovación social.',
                'max_members' => 5,
                'status' => 'open',
            ],
        );

        $alpha = Group::updateOrCreate(
            ['section_id' => $programmingA->id, 'name' => 'Alpha Team'],
            [
                'leader_id' => $students[3]->id,
                'description' => 'Grupo de desarrollo de videojuegos.',
                'max_members' => 4,
                'status' => 'open',
            ],
        );

        DB::table('group_members')->upsert([
            [
                'group_id' => $innovation->id,
                'user_id' => $students[0]->id,
                'role' => 'leader',
                'joined_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'group_id' => $innovation->id,
                'user_id' => $students[1]->id,
                'role' => 'member',
                'joined_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'group_id' => $innovation->id,
                'user_id' => $students[2]->id,
                'role' => 'member',
                'joined_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'group_id' => $alpha->id,
                'user_id' => $students[3]->id,
                'role' => 'leader',
                'joined_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ], ['group_id', 'user_id'], ['role', 'joined_at', 'updated_at']);

        Application::firstOrCreate(
            ['group_id' => $innovation->id, 'user_id' => $students[4]->id],
            [
                'message' => 'Me interesa aportar en el área de diseño de interfaces.',
                'status' => Application::STATUS_PENDING,
            ],
        );

        $this->command?->info('Seed completado:');
        $this->command?->info('  Admin:    admin@uta.cl / password');
        $this->command?->info('  Docente:  juan.perez@uta.cl / password');
        $this->command?->info('  Alumno:   ana.silva@alumnos.uta.cl / password');
    }
}
