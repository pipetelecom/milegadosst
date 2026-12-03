<?php

namespace Database\Seeders;

use App\Models\Usuario;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Carga los datos base (festivos y los 60 ítems de la Res. 0312) y crea la
 * cuenta del Administrador con los datos del .env:
 *   MILEGADO_ADMIN_DOCUMENTO, MILEGADO_ADMIN_NOMBRES, MILEGADO_ADMIN_APELLIDOS,
 *   MILEGADO_ADMIN_EMAIL, MILEGADO_ADMIN_PASSWORD
 */
class MilegadoSeeder extends Seeder
{
    public function run(): void
    {
        DB::unprepared(file_get_contents(database_path('sql/datos_base.sql')));

        $documento = env('MILEGADO_ADMIN_DOCUMENTO');
        $password = env('MILEGADO_ADMIN_PASSWORD');

        if (! $documento || ! $password) {
            $this->command?->warn('Sin MILEGADO_ADMIN_DOCUMENTO / MILEGADO_ADMIN_PASSWORD en .env: no se creó el Administrador.');

            return;
        }

        Usuario::withTrashed()->updateOrCreate(
            ['numero_documento' => $documento],
            [
                'tipo' => 'administrador',
                'empresa_id' => null,
                'nombres' => env('MILEGADO_ADMIN_NOMBRES', 'Deisy Milena'),
                'apellidos' => env('MILEGADO_ADMIN_APELLIDOS', 'Valbuena Rojas'),
                'email' => env('MILEGADO_ADMIN_EMAIL'),
                'password' => Hash::make($password),
                'activo' => true,
                'deleted_at' => null,
            ],
        );

        $this->command?->info("Administrador listo: documento {$documento}.");
    }
}
