<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Quiénes debían responder cada coevaluación, guardado al abrirla: así la
 * participación no cambia si después el docente rearma los grupos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('coevaluation_rounds', function (Blueprint $table) {
            $table->json('participants')->nullable()->after('closes_at');
        });
    }

    public function down(): void
    {
        Schema::table('coevaluation_rounds', function (Blueprint $table) {
            $table->dropColumn('participants');
        });
    }
};
