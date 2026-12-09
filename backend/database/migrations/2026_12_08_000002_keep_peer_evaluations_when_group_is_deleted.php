<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Las evaluaciones son historial (resultados e índice de compromiso): no se
 * borran si el docente deshace o elimina el grupo. Guardan el nombre del grupo
 * y, si este se elimina, su group_id queda en nulo.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('peer_evaluations', function (Blueprint $table) {
            $table->string('group_name')->nullable()->after('group_id');
        });

        DB::table('peer_evaluations')->update([
            'group_name' => DB::raw('(select `name` from `groups` where `groups`.`id` = `peer_evaluations`.`group_id`)'),
        ]);

        Schema::table('peer_evaluations', function (Blueprint $table) {
            $table->dropForeign(['group_id']);
        });
        Schema::table('peer_evaluations', function (Blueprint $table) {
            $table->unsignedBigInteger('group_id')->nullable()->change();
            $table->foreign('group_id')->references('id')->on('groups')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('peer_evaluations', function (Blueprint $table) {
            $table->dropForeign(['group_id']);
        });
        DB::table('peer_evaluations')->whereNull('group_id')->delete();
        Schema::table('peer_evaluations', function (Blueprint $table) {
            $table->unsignedBigInteger('group_id')->nullable(false)->change();
            $table->foreign('group_id')->references('id')->on('groups')->cascadeOnDelete();
            $table->dropColumn('group_name');
        });
    }
};
