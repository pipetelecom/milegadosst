<?php

namespace App\Models;

/**
 * La plantilla de Laravel usa App\Models\User. En MilegadoSST todas las
 * cuentas viven en la tabla "usuarios" (modelo Usuario), así que User es
 * solo un alias. Cualquier registro de la plantilla (nombre y correo, sin
 * tipo ni documento) falla en la base de datos y no crea cuentas.
 */
class User extends Usuario
{
}
