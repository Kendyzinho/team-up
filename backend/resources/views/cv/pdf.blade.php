<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Currículum {{ $cv['name'] }}</title>
<style>
    @page { margin: 42px 48px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 10.5px; color: #1f2933; line-height: 1.45; }
    h1 { font-size: 22px; margin: 0; color: #111827; }
    .contact { color: #4b5563; margin-top: 4px; }
    h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #8b1e2d; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; margin: 18px 0 8px; }
    .item { margin-bottom: 8px; }
    .item-title { font-weight: bold; color: #111827; }
    .muted { color: #6b7280; }
    .skills span { display: inline-block; border: 1px solid #d1d5db; padding: 1px 6px; margin: 0 4px 4px 0; }
    p { margin: 2px 0 0; }
</style>
</head>
<body>
    <h1>{{ $cv['name'] }}</h1>
    <div class="contact">
        {{ $cv['career'] }}<br>
        {{ $cv['email'] }}
        @foreach (['github_url' => 'GitHub', 'linkedin_url' => 'LinkedIn', 'portfolio_url' => 'Portafolio'] as $key => $label)
            @if ($cv['links'][$key]) &nbsp;|&nbsp; {{ $label }}: {{ $cv['links'][$key] }} @endif
        @endforeach
        <br>Avance: {{ $cv['progress']['approved_credits'] }} de {{ $cv['progress']['total_credits'] }} créditos ({{ $cv['progress']['percent'] }} %)
    </div>

    @if ($cv['summary'])
        <h2>Perfil</h2>
        <p>{{ $cv['summary'] }}</p>
    @endif

    @if ($cv['skills'])
        <h2>Habilidades</h2>
        <div class="skills">@foreach ($cv['skills'] as $skill)<span>{{ $skill }}</span>@endforeach</div>
    @endif

    @if ($cv['entries']['experience'])
        <h2>Experiencia</h2>
        @foreach ($cv['entries']['experience'] as $e)
            <div class="item">
                <span class="item-title">{{ $e['title'] }}</span>@if ($e['organization']), {{ $e['organization'] }}@endif
                <span class="muted">@if ($e['start_date']) ({{ \Illuminate\Support\Carbon::parse($e['start_date'])->format('m/Y') }} a {{ $e['end_date'] ? \Illuminate\Support\Carbon::parse($e['end_date'])->format('m/Y') : 'la fecha' }})@endif</span>
                @if ($e['description'])<p>{{ $e['description'] }}</p>@endif
            </div>
        @endforeach
    @endif

    @if ($cv['projects'])
        <h2>Proyectos académicos</h2>
        @foreach ($cv['projects'] as $p)
            <div class="item">
                <span class="item-title">{{ $p['group'] }}</span>
                <span class="muted">{{ $p['subject'] }}, {{ $p['period'] }}, {{ $p['role'] === 'leader' ? 'líder' : 'integrante' }}</span>
                @if ($p['description'])<p>{{ $p['description'] }}</p>@endif
            </div>
        @endforeach
    @endif

    @if ($cv['entries']['project'])
        <h2>Proyectos personales</h2>
        @foreach ($cv['entries']['project'] as $e)
            <div class="item">
                <span class="item-title">{{ $e['title'] }}</span>@if ($e['url']) <span class="muted">{{ $e['url'] }}</span>@endif
                @if ($e['description'])<p>{{ $e['description'] }}</p>@endif
            </div>
        @endforeach
    @endif

    @if ($cv['education'])
        <h2>Formación</h2>
        @foreach ($cv['education'] as $a)
            <div class="item"><span class="item-title">{{ $a['area'] }}:</span> {{ implode(', ', $a['subjects']) }}</div>
        @endforeach
    @endif

    @if ($cv['entries']['course'])
        <h2>Cursos y certificaciones</h2>
        @foreach ($cv['entries']['course'] as $e)
            <div class="item">
                <span class="item-title">{{ $e['title'] }}</span>@if ($e['organization']), {{ $e['organization'] }}@endif
                @if ($e['start_date'])<span class="muted"> ({{ substr($e['start_date'], 0, 4) }})</span>@endif
            </div>
        @endforeach
    @endif
</body>
</html>
