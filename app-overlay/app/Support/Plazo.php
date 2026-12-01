<?php

namespace App\Support;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Semáforo de un plazo legal, en hora de Colombia.
 *  - cumplido: ya se hizo.
 *  - vencido:  la fecha límite ya pasó.
 *  - hoy:      vence hoy.
 *  - pronto:   vence el siguiente día hábil.
 *  - ok:       queda más tiempo.
 */
class Plazo
{
    public const ZONA = 'America/Bogota';

    private static ?string $siguienteHabil = null;

    public static function hoy(): Carbon
    {
        return Carbon::now(self::ZONA)->startOfDay();
    }

    public static function estado(?CarbonInterface $vence, bool $cumplido): ?string
    {
        if ($vence === null) {
            return null;
        }
        if ($cumplido) {
            return 'cumplido';
        }
        $vence = $vence->toDateString();
        $hoy = self::hoy()->toDateString();

        return match (true) {
            $vence < $hoy => 'vencido',
            $vence === $hoy => 'hoy',
            $vence <= self::siguienteHabil() => 'pronto',
            default => 'ok',
        };
    }

    /** Siguiente día hábil después de hoy (salta fines de semana y festivos). */
    public static function siguienteHabil(): string
    {
        return self::$siguienteHabil ??= (string) DB::scalar(
            'select fn_sumar_dias_habiles(?::date, 1)::text', [self::hoy()->toDateString()]
        );
    }
}
