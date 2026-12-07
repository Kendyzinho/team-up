<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('peer_evaluations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('round_id')->constrained('coevaluation_rounds')->cascadeOnDelete();
            $table->foreignId('group_id')->constrained()->cascadeOnDelete();
            $table->foreignId('evaluator_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('evaluated_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('contribution');
            $table->unsignedTinyInteger('deadlines');
            $table->unsignedTinyInteger('communication');
            $table->text('comment')->nullable();
            $table->string('ai_flag')->nullable();
            $table->timestamp('annulled_at')->nullable();
            $table->foreignId('annulled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['round_id', 'evaluator_id', 'evaluated_id']);
            $table->index('evaluated_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('peer_evaluations');
    }
};
