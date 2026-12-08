<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Http\Resources\SectionResource;
use App\Models\Section;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SectionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $sections = Section::query()
            ->where('teacher_id', $request->user()->id)
            ->with('subject')
            ->withCount(['groups', 'students'])
            ->orderBy('period', 'desc')
            ->orderBy('code')
            ->get();

        return SectionResource::collection($sections);
    }

    public function show(Request $request, Section $section): SectionResource
    {
        $this->ensureOwnership($request, $section);

        $section->load(['subject', 'teacher'])
            ->loadCount(['groups', 'students']);

        $section->load([
            'groups' => fn ($query) => $query
                ->with(['leader', 'members.user'])
                ->withCount('members')
                ->orderBy('name'),
        ]);

        return new SectionResource($section);
    }

    public function exportCsv(Request $request, Section $section): StreamedResponse
    {
        $this->ensureOwnership($request, $section);

        $section->load(['subject', 'groups.leader', 'groups.members.user']);

        $filename = 'nomina-'.Str::slug(
            $section->subject->code.'-'.$section->code.'-'.$section->period
        ).'.csv';

        return response()->streamDownload(function () use ($section) {
            $handle = fopen('php://output', 'w');

            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'Asignatura',
                'Código',
                'Sección',
                'Periodo',
                'Grupo',
                'Integrantes',
                'Cupo máximo',
                'Líder',
                'Integrante',
                'Correo',
                'Rol',
                'Fecha incorporación',
            ]);

            foreach ($section->groups as $group) {
                $members = $group->members;

                if ($members->isEmpty()) {
                    fputcsv($handle, [
                        $section->subject->name,
                        $section->subject->code,
                        $section->code,
                        $section->period,
                        $group->name,
                        '0/'.$group->max_members,
                        $group->max_members,
                        $group->leader?->name,
                        'Sin integrantes',
                        '',
                        '',
                        '',
                    ]);

                    continue;
                }

                foreach ($members as $member) {
                    fputcsv($handle, [
                        $section->subject->name,
                        $section->subject->code,
                        $section->code,
                        $section->period,
                        $group->name,
                        $members->count().'/'.$group->max_members,
                        $group->max_members,
                        $group->leader?->name,
                        $member->user?->name,
                        $member->user?->email,
                        $member->role === 'leader' ? 'Líder' : 'Integrante',
                        $member->joined_at?->format('Y-m-d H:i'),
                    ]);
                }
            }

            // La nómina incluye a todos los inscritos: también a los que aún no tienen grupo.
            $withGroup = $section->groups->flatMap->members->pluck('user_id')->all();
            $withoutGroup = $section->students()->whereNotIn('users.id', $withGroup)->orderBy('name')->get();

            foreach ($withoutGroup as $student) {
                fputcsv($handle, [
                    $section->subject->name,
                    $section->subject->code,
                    $section->code,
                    $section->period,
                    'Sin grupo',
                    '',
                    '',
                    '',
                    $student->name,
                    $student->email,
                    '',
                    '',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function ensureOwnership(Request $request, Section $section): void
    {
        if ($section->teacher_id !== $request->user()->id && ! $request->user()->isAdmin()) {
            abort(403, 'No tienes acceso a esta sección.');
        }
    }
}
