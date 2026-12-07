<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CvEntry;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;
use App\Services\Cv\CvBuilder;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class CvController extends Controller
{
    public function __construct(private CvBuilder $builder)
    {
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->builder->build($request->user())]);
    }

    public function storeEntry(Request $request): JsonResponse
    {
        $entry = $request->user()->cvEntries()->create($this->validateEntry($request));

        return response()->json(['data' => $entry], 201);
    }

    public function updateEntry(Request $request, int $entry): JsonResponse
    {
        $model = $request->user()->cvEntries()->findOrFail($entry);
        $model->update($this->validateEntry($request));

        return response()->json(['data' => $model]);
    }

    public function destroyEntry(Request $request, int $entry): JsonResponse
    {
        $request->user()->cvEntries()->findOrFail($entry)->delete();

        return response()->json(['message' => 'Eliminado.']);
    }

    public function generateSummary(Request $request, AiClient $ai): JsonResponse
    {
        $user = $request->user();
        $data = $this->builder->forAi($this->builder->build($user));

        $prompt = "Escribe el resumen profesional de un currículum, en español neutro y en primera persona,\n"
            ."de 3 a 4 oraciones (máximo 90 palabras). Usa solo los datos entregados, sin inventar\n"
            ."empresas, tecnologías ni logros. No incluyas nombres. Tono sobrio, sin adjetivos exagerados.\n"
            .'Datos: '.json_encode($data, JSON_UNESCAPED_UNICODE);

        try {
            $result = $ai->generateJson($prompt, [
                'type' => 'OBJECT',
                'properties' => ['summary' => ['type' => 'STRING']],
                'required' => ['summary'],
            ]);
        } catch (AiUnavailable) {
            abort(503, 'La IA no está disponible, intenta en un minuto.');
        }

        $summary = trim((string) ($result['summary'] ?? ''));
        abort_if($summary === '', 503, 'La IA no devolvió un resumen, intenta de nuevo.');

        $user->profile()->updateOrCreate(['user_id' => $user->id], ['cv_summary' => Str::limit($summary, 1200, '')]);

        return response()->json(['data' => ['summary' => $summary]]);
    }

    public function updateSummary(Request $request): JsonResponse
    {
        $data = $request->validate(['summary' => ['nullable', 'string', 'max:1200']]);
        $user = $request->user();
        $user->profile()->updateOrCreate(['user_id' => $user->id], ['cv_summary' => $data['summary']]);

        return response()->json(['data' => ['summary' => $data['summary']]]);
    }

    public function pdf(Request $request): Response
    {
        $cv = $this->builder->build($request->user());

        return Pdf::setOption(['defaultFont' => 'DejaVu Sans'])
            ->loadView('cv.pdf', ['cv' => $cv, 'areas' => CvBuilder::AREAS])
            ->setPaper('letter')
            ->download('curriculum-'.Str::slug($cv['name']).'.pdf');
    }

    private function validateEntry(Request $request): array
    {
        return $request->validate([
            'type' => ['required', Rule::in(CvEntry::TYPES)],
            'title' => ['required', 'string', 'max:150'],
            'organization' => ['nullable', 'string', 'max:150'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'description' => ['nullable', 'string', 'max:1000'],
            'url' => ['nullable', 'url', 'max:255'],
        ]);
    }
}
