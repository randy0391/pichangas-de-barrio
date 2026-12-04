<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('convocatorias', function (Blueprint $table) {
            $table->index(['match_date', 'match_time'], 'convocatorias_match_date_time_index');
        });

        Schema::table('confirmaciones', function (Blueprint $table) {
            $table->index(['convocatoria_id', 'status'], 'confirmaciones_convocatoria_status_index');
        });
    }

    public function down(): void
    {
        Schema::table('convocatorias', function (Blueprint $table) {
            $table->dropIndex('convocatorias_match_date_time_index');
        });

        Schema::table('confirmaciones', function (Blueprint $table) {
            $table->dropIndex('confirmaciones_convocatoria_status_index');
        });
    }
};
