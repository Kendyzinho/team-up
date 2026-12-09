<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\CoevaluationRound;
use App\Models\CvEntry;
use App\Models\PeerEvaluation;
use App\Models\Group;
use App\Models\Section;
use App\Models\Skill;
use App\Models\StudentProfile;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\ApplicationReceived;
use App\Notifications\ApplicationStatusChanged;
use App\Notifications\CoevaluationOpened;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Datos de demostración. En producción vendrían de la Intranet UTA.
 *
 * Cada alumno tiene un "compromiso" oculto (high, medium, low o new) que solo
 * se usa aquí para generar coevaluaciones creíbles; la app lo calcula a partir
 * de esas evaluaciones.
 */
class DemoSeeder extends Seeder
{
    public const SKILLS = [
        'Frontend', 'Backend', 'Bases de datos', 'Diseño UI/UX', 'Testing',
        'Redes', 'Documentación', 'Presentación oral', 'Gestión de proyectos', 'Matemáticas',
    ];

    /** [nombre, correo sin dominio, año de ingreso, compromiso] */
    private const STUDENTS = [
        ['Ana Silva', 'ana.silva', 2023, 'high'],
        ['Bruno Díaz', 'bruno.diaz', 2023, 'medium'],
        ['Carla Rojas', 'carla.rojas', 2023, 'high'],
        ['Diego Muñoz', 'diego.munoz', 2023, 'turnaround'],
        ['Elena Torres', 'elena.torres', 2023, 'medium'],
        ['Felipe Araya', 'felipe.araya', 2023, 'low'],
        ['Gabriela Castro', 'gabriela.castro', 2023, 'high'],
        ['Héctor Vargas', 'hector.vargas', 2022, 'low'],
        ['Isidora Fuentes', 'isidora.fuentes', 2023, 'medium'],
        ['Javier Contreras', 'javier.contreras', 2023, 'high'],
        ['Karen Espinoza', 'karen.espinoza', 2023, 'medium'],
        ['Luis Sepúlveda', 'luis.sepulveda', 2022, 'low'],
        ['Martina Reyes', 'martina.reyes', 2023, 'high'],
        ['Nicolás Morales', 'nicolas.morales', 2023, 'medium'],
        ['Olivia Herrera', 'olivia.herrera', 2023, 'medium'],
        ['Pablo Jiménez', 'pablo.jimenez', 2023, 'low'],
        ['Rocío Navarro', 'rocio.navarro', 2023, 'high'],
        ['Sebastián Pizarro', 'sebastian.pizarro', 2023, 'medium'],
        ['Tamara Soto', 'tamara.soto', 2023, 'medium'],
        ['Tomás Riquelme', 'tomas.riquelme', 2022, 'low'],
        ['Valentina Flores', 'valentina.flores', 2023, 'high'],
        ['Matías Gallardo', 'matias.gallardo', 2023, 'medium'],
        ['Camila Saavedra', 'camila.saavedra', 2023, 'medium'],
        ['Benjamín Tapia', 'benjamin.tapia', 2023, 'high'],
        ['Fernanda Alarcón', 'fernanda.alarcon', 2023, 'medium'],
        ['Joaquín Bravo', 'joaquin.bravo', 2022, 'low'],
        ['Antonia Cortés', 'antonia.cortes', 2023, 'medium'],
        ['Vicente Olivares', 'vicente.olivares', 2024, 'new'],
        ['Josefa Carrasco', 'josefa.carrasco', 2024, 'new'],
        ['Cristóbal Pino', 'cristobal.pino', 2024, 'new'],
    ];

    private const BIOS = [
        'Me gusta programar el backend y ordenar la base de datos.',
        'Soy bueno para diseñar pantallas, pero me cuesta exponer.',
        'Prefiero coordinar al equipo y llevar los plazos al día.',
        'Trabajo mejor de noche; soy constante con las tareas que me tocan.',
        'Me interesa aprender testing y buenas prácticas.',
        'Me cuesta organizarme, pero cumplo si el grupo se reparte bien el trabajo.',
        'Tengo experiencia con Angular por un proyecto personal.',
        'Me gusta documentar y preparar las presentaciones.',
    ];

    private const POSITIVE = [
        'Siempre cumplió con su parte y ayudó a los demás.',
        'Muy comprometido, sacó adelante el backend.',
        'Buena comunicación, avisaba cuando se atrasaba.',
    ];

    private const NEGATIVE = [
        'No asistió a las reuniones y entregó tarde su parte.',
        'Casi no aportó; tuvimos que hacer su sección.',
        'No respondía los mensajes del grupo.',
    ];

    private Collection $skills;

    public function run(): void
    {
        mt_srand(2026);

        $this->skills = collect(self::SKILLS)
            ->map(fn (string $name) => Skill::firstOrCreate(['name' => $name]));

        $juan = User::where('email', 'juan.perez@uta.cl')->firstOrFail();
        $maria = User::where('email', 'maria.gonzalez@uta.cl')->firstOrFail();

        $students = collect(self::STUDENTS)->map(fn (array $row) => $this->createStudent(...$row));

        // Historial: secciones de semestres anteriores con coevaluación.
        $withHistory = $students->reject(fn ($s) => $s->trait === 'new')->values();

        $this->pastSection('CC208', 'A', '2024-1', $maria, $withHistory, '2024-06-20', oldRound: true);
        $this->pastSection('CC216', 'A', '2025-1', $maria, $withHistory, '2025-06-25');
        $round = $this->pastSection('CC218', 'A', '2025-2', $juan, $withHistory, '2025-11-28');
        $this->specialCases($round, $students);

        // Período actual 2026-2.
        $is2 = $this->section('CC224', 'A', '2026-2', $juan, 'assigned', 'Martes y jueves 10:00 - 11:30', 'Laboratorio 2');
        $is2->students()->syncWithoutDetaching($students->pluck('user.id'));

        $sd = $this->section('CC106', 'B', '2026-2', $maria, 'free', 'Lunes y miércoles 14:00 - 15:30', 'Aula 204');
        $sdStudents = $students->slice(0, 12)->pluck('user');
        $sd->students()->syncWithoutDetaching($sdStudents->pluck('id'));
        $this->currentFreeGroups($sd, $sdStudents->values());

        $p3 = $this->section('CC226', 'A', '2026-2', $juan, 'free', 'Viernes 08:00 - 11:15', 'Laboratorio 4');
        $p3Students = $students->slice(12, 10)->pluck('user')->values();
        $p3->students()->syncWithoutDetaching($p3Students->pluck('id'));
        $this->currentProjectGroups($p3, $p3Students, $juan);

        // Ana es la alumna de la demo: lidera Los Innovadores en Sistemas Distribuidos
        // (recibe postulaciones) y en Proyecto III está sin grupo y postuló a dos grupos
        // (una rechazada y una pendiente): tiene recibidas y enviadas.
        $ana = $students->first()->user;
        $p3->students()->syncWithoutDetaching([$ana->id]);
        $north = $p3->groups()->where('name', 'Equipo Norte')->firstOrFail();
        $south = $p3->groups()->where('name', 'Equipo Sur')->firstOrFail();
        $this->application($north, $ana, 'Me gustaría sumarme, puedo encargarme de la documentación.', Application::STATUS_REJECTED, 3, $p3Students[0]);
        $this->application($south, $ana, 'Puedo aportar en frontend y tengo tiempo los viernes.', Application::STATUS_PENDING, 1);

        $this->cvEntries($students->pluck('user'));
        $this->incompleteProfile($students->last()->user);
    }

    /** @return object{user: User, trait: string, entry: int} */
    private function createStudent(string $name, string $local, int $entry, string $trait): object
    {
        $user = User::updateOrCreate(
            ['email' => $local.'@alumnos.uta.cl'],
            [
                'name' => $name,
                'password' => 'password',
                'role' => User::ROLE_STUDENT,
                'career' => 'Ingeniería Civil en Computación e Informática',
                'is_active' => true,
            ],
        );

        $availability = [];
        foreach (StudentProfile::DAYS as $day) {
            $slots = array_values(array_filter(StudentProfile::SLOTS, fn () => mt_rand(0, 2) === 0));
            if ($slots) {
                $availability[$day] = $slots;
            }
        }

        StudentProfile::updateOrCreate(['user_id' => $user->id], [
            'preferred_role' => StudentProfile::ROLES[mt_rand(0, 4)],
            'availability' => $availability,
            'goal' => StudentProfile::GOALS[mt_rand(0, 2)],
            'bio' => self::BIOS[mt_rand(0, count(self::BIOS) - 1)],
        ]);

        $user->skills()->sync($this->skills->shuffle(mt_rand())->take(mt_rand(2, 4))->pluck('id'));

        $this->approveSubjects($user, $entry);

        return (object) ['user' => $user, 'trait' => $trait, 'entry' => $entry];
    }

    /** Aprueba los ramos de los semestres ya cursados, salvo 0 a 2 al azar. */
    private function approveSubjects(User $user, int $entry): void
    {
        $completed = min(11, (2026 - $entry) * 2 + 1);
        $subjects = Subject::where('semester', '<=', $completed)->get();
        $pending = $subjects->shuffle(mt_rand())->take(mt_rand(0, 2))->pluck('id');

        $rows = $subjects->reject(fn ($s) => $pending->contains($s->id))
            ->mapWithKeys(fn (Subject $s) => [$s->id => [
                'period' => ($entry + intdiv($s->semester - 1, 2)).'-'.($s->semester % 2 === 1 ? 1 : 2),
            ]]);

        $user->approvedSubjects()->sync($rows);
    }

    private function section(string $code, string $letter, string $period, User $teacher, string $mode, ?string $schedule = null, ?string $room = null): Section
    {
        $subject = Subject::where('code', $code)->firstOrFail();

        return Section::updateOrCreate(
            ['subject_id' => $subject->id, 'code' => $letter, 'period' => $period],
            [
                'teacher_id' => $teacher->id,
                'schedule' => $schedule,
                'room' => $room,
                'is_active' => str_starts_with($period, '2026-2'),
                'group_mode' => $mode,
            ],
        );
    }

    private function group(Section $section, string $name, User $leader, array $members, string $status, ?string $description = null): Group
    {
        $group = Group::updateOrCreate(
            ['section_id' => $section->id, 'name' => $name],
            [
                'leader_id' => $leader->id,
                'description' => $description,
                'max_members' => 5,
                'status' => $status,
            ],
        );

        $rows = collect([$leader, ...$members])->map(fn (User $u) => [
            'group_id' => $group->id,
            'user_id' => $u->id,
            'role' => $u->is($leader) ? 'leader' : 'member',
            'joined_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ])->all();

        DB::table('group_members')->upsert($rows, ['group_id', 'user_id'], ['role']);

        return $group;
    }

    /**
     * Sección de un semestre pasado: inscribe, arma grupos de 5 por orden
     * mezclado, los cierra y genera una coevaluación cerrada en la fecha dada.
     */
    private function pastSection(string $code, string $letter, string $period, User $teacher, Collection $students, string $date, bool $oldRound = false): CoevaluationRound
    {
        $section = $this->section($code, $letter, $period, $teacher, 'free');
        $section->students()->syncWithoutDetaching($students->pluck('user.id'));

        $at = CarbonImmutable::parse($date.' 18:00:00');
        $round = CoevaluationRound::create([
            'section_id' => $section->id,
            'opened_by' => $teacher->id,
            'closes_at' => $at,
            'closed_at' => $at,
            'ai_reviewed_at' => $oldRound ? $at : null,
        ]);

        $projects = ['Gestor de tareas', 'App de turnos', 'Inventario web', 'Portal de noticias', 'Reserva de salas', 'Bolsa de trabajo'];

        $students->shuffle(mt_rand())->chunk(5)->values()->each(function (Collection $chunk, int $i) use ($section, $round, $at, $projects, $oldRound) {
            $chunk = $chunk->values();
            $group = $this->group(
                $section,
                'Grupo '.($i + 1),
                $chunk[0]->user,
                $chunk->slice(1)->pluck('user')->all(),
                'closed',
                $projects[$i % count($projects)],
            );

            foreach ($chunk as $evaluator) {
                foreach ($chunk as $evaluated) {
                    if ($evaluator === $evaluated) {
                        continue;
                    }
                    $this->evaluation($round, $group, $evaluator->user, $evaluated, $at, $oldRound);
                }
            }
        });

        return $round;
    }

    private function evaluation(CoevaluationRound $round, Group $group, User $evaluator, object $evaluated, CarbonImmutable $at, bool $oldRound): void
    {
        $trait = $evaluated->trait === 'turnaround' ? ($oldRound ? 'low' : 'high') : $evaluated->trait;

        [$min, $max] = match ($trait) {
            'high' => [4, 5],
            'medium' => [3, 4],
            default => [1, 3],
        };

        $scores = [mt_rand($min, $max), mt_rand($min, $max), mt_rand($min, $max)];
        $comment = null;
        if (min($scores) <= 2) {
            $comment = self::NEGATIVE[mt_rand(0, count(self::NEGATIVE) - 1)];
        } elseif (min($scores) >= 4 && mt_rand(0, 2) === 0) {
            $comment = self::POSITIVE[mt_rand(0, count(self::POSITIVE) - 1)];
        }

        DB::table('peer_evaluations')->insert([
            'round_id' => $round->id,
            'group_id' => $group->id,
            'group_name' => $group->name,
            'evaluator_id' => $evaluator->id,
            'evaluated_id' => $evaluated->user->id,
            'contribution' => $scores[0],
            'deadlines' => $scores[1],
            'communication' => $scores[2],
            'comment' => $comment,
            'created_at' => $at,
            'updated_at' => $at,
        ]);
    }

    /**
     * En la ronda 2025-2 de Juan: una evaluación discrepante (1 a alguien que
     * todos evalúan alto) y otra con comentario que contradice la nota.
     */
    private function specialCases(CoevaluationRound $round, Collection $students): void
    {
        $ana = $students->firstWhere('user.email', 'ana.silva@alumnos.uta.cl')->user;

        $target = DB::table('peer_evaluations')
            ->where('round_id', $round->id)
            ->where('evaluated_id', $ana->id)
            ->orderBy('id')
            ->first();

        DB::table('peer_evaluations')->where('id', $target->id)->update([
            'contribution' => 1,
            'deadlines' => 1,
            'communication' => 2,
            'comment' => 'No hizo nada en todo el semestre.',
        ]);

        $other = DB::table('peer_evaluations')
            ->where('round_id', $round->id)
            ->where('evaluated_id', '!=', $ana->id)
            ->whereNull('comment')
            ->orderByDesc('id')
            ->first();

        DB::table('peer_evaluations')->where('id', $other->id)->update([
            'contribution' => 1,
            'deadlines' => 2,
            'communication' => 1,
            'comment' => 'Trabajó muy bien, siempre cumplió con todo lo que le tocaba.',
        ]);
    }

    /**
     * Sistemas Distribuidos (formación libre): grupos abiertos y uno cerrado, y
     * postulaciones en todos los estados para probar ambos lados.
     *  - Ana (líder de Los Innovadores, 3/5) recibe 3 pendientes: Elena, Felipe y Gabriela.
     *  - Isidora fue aceptada en Alpha Team; Héctor tiene una rechazada y una pendiente.
     *  - Luis no ha postulado a nada.
     */
    private function currentFreeGroups(Section $section, Collection $students): void
    {
        [$ana, $bruno, $carla, $diego, $elena, $felipe, $gabriela, $hector, $isidora, $javier, $karen] = $students->take(11)->all();

        $innovators = $this->group($section, 'Los Innovadores', $ana, [$bruno, $carla], 'open', 'Equipo enfocado en proyectos de innovación social.');
        $alpha = $this->group($section, 'Alpha Team', $diego, [$isidora], 'open', 'Grupo de desarrollo de videojuegos.');
        $this->group($section, 'Data Squad', $javier, [$karen], 'closed', 'Análisis de datos con sistemas distribuidos. Ya no recibimos integrantes.');

        $this->application($innovators, $elena, 'Me interesa aportar en el área de diseño de interfaces.', Application::STATUS_PENDING, 2);
        $this->application($innovators, $felipe, 'Puedo encargarme de la base de datos y del despliegue.', Application::STATUS_PENDING, 1);
        $this->application($innovators, $gabriela, null, Application::STATUS_PENDING, 0);
        $this->application($innovators, $hector, 'Quiero sumarme, tengo tiempo los lunes en la tarde.', Application::STATUS_REJECTED, 4, $ana);
        $this->application($alpha, $hector, 'Me gustan los videojuegos y sé algo de Unity.', Application::STATUS_PENDING, 1);
        $this->application($alpha, $isidora, 'Me interesa el proyecto de videojuegos.', Application::STATUS_ACCEPTED, 5, $diego);
    }

    /**
     * Proyecto III (formación libre): dos grupos, postulaciones y una coevaluación
     * abierta a medio responder (Nicolás completó, Martina va a la mitad).
     */
    private function currentProjectGroups(Section $section, Collection $students, User $teacher): void
    {
        [$martina, $nicolas, $olivia, $pablo, $rocio, $sebastian, $tamara, , $valentina] = $students->take(9)->all();

        $north = $this->group($section, 'Equipo Norte', $martina, [$nicolas, $olivia], 'open', 'Sistema de reservas para el laboratorio.');
        $south = $this->group($section, 'Equipo Sur', $valentina, [$tamara], 'open', 'Aplicación de inventario para el pañol.');

        $this->application($north, $rocio, 'Tengo experiencia en testing y me acomoda su horario.', Application::STATUS_PENDING, 1);
        $this->application($north, $pablo, 'Me gustaría sumarme a su proyecto.', Application::STATUS_REJECTED, 3, $martina);
        $this->application($south, $pablo, 'Puedo ayudar con la documentación.', Application::STATUS_PENDING, 0);
        $this->application($south, $sebastian, null, Application::STATUS_PENDING, 0);

        if ($section->coevaluationRounds()->exists()) {
            return;
        }
        $round = $section->coevaluationRounds()->create([
            'opened_by' => $teacher->id,
            'closes_at' => now()->addDays(6)->endOfDay(),
            'participants' => CoevaluationRound::snapshot($section),
        ]);
        foreach ([[$nicolas, $martina, [5, 4, 5], null], [$nicolas, $olivia, [4, 4, 4], null], [$martina, $nicolas, [4, 5, 4], 'Buena disposición, siempre llega preparado.']] as [$from, $to, $scores, $comment]) {
            PeerEvaluation::create([
                'round_id' => $round->id,
                'group_id' => $north->id,
                'group_name' => $north->name,
                'evaluator_id' => $from->id,
                'evaluated_id' => $to->id,
                'contribution' => $scores[0],
                'deadlines' => $scores[1],
                'communication' => $scores[2],
                'comment' => $comment,
            ]);
        }
        foreach ([$martina, $nicolas, $olivia, $valentina, $tamara] as $student) {
            $student->notify(new CoevaluationOpened($round));
        }
    }

    /**
     * Postulación con su aviso en la campana: el líder recibe las pendientes y el
     * alumno se entera si lo aceptaron o rechazaron. Si fue aceptada, queda en el grupo.
     */
    private function application(Group $group, User $student, ?string $message, string $status, int $daysAgo, ?User $reviewer = null): void
    {
        $at = now()->subDays($daysAgo)->subHours(mt_rand(1, 8));
        $application = Application::updateOrCreate(
            ['group_id' => $group->id, 'user_id' => $student->id],
            [
                'message' => $message,
                'status' => $status,
                'reviewed_by' => $reviewer?->id,
                'reviewed_at' => $reviewer ? $at->copy()->addHours(3) : null,
            ],
        );
        $application->forceFill(['created_at' => $at, 'updated_at' => $at])->saveQuietly();

        if ($status === Application::STATUS_PENDING) {
            $group->leader?->notify(new ApplicationReceived($application));
        } else {
            $student->notify(new ApplicationStatusChanged($application));
        }
    }

    /** Currículum con experiencia, cursos y proyectos para dos alumnas. */
    private function cvEntries(Collection $users): void
    {
        $entries = [
            'ana.silva@alumnos.uta.cl' => [
                ['experience', 'Ayudante de Programación', 'Universidad de Tarapacá', '2025-03-01', '2025-07-31', 'Apoyo en laboratorios y corrección de tareas de Programación I.', null],
                ['course', 'Angular desde cero', 'Udemy', '2025-01-10', '2025-02-20', null, null],
                ['project', 'Bot de horarios UTA', null, '2025-08-01', null, 'Bot de Telegram que avisa los horarios de las secciones.', 'https://github.com/ana-silva/bot-horarios'],
            ],
            'martina.reyes@alumnos.uta.cl' => [
                ['experience', 'Práctica en soporte TI', 'Municipalidad de Arica', '2025-01-06', '2025-02-28', 'Soporte a usuarios y mantención de equipos.', null],
                ['course', 'Fundamentos de testing', 'Platzi', '2025-04-01', '2025-05-15', null, null],
            ],
        ];

        foreach ($users as $user) {
            foreach ($entries[$user->email] ?? [] as [$type, $title, $org, $start, $end, $description, $url]) {
                CvEntry::updateOrCreate(
                    ['user_id' => $user->id, 'type' => $type, 'title' => $title],
                    ['organization' => $org, 'start_date' => $start, 'end_date' => $end, 'description' => $description, 'url' => $url],
                );
            }
        }
    }

    /** Un alumno nuevo sin habilidades ni rol, para ver el aviso de perfil incompleto. */
    private function incompleteProfile(User $user): void
    {
        $user->skills()->detach();
        $user->profile?->update(['preferred_role' => null]);
    }
}
