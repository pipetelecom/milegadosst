<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Modulo extends Model
{
    protected $table = 'modulos';

    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = [];

    /** Módulo que toda empresa nueva tiene habilitado. */
    public const PROCEDIMIENTOS = 'procedimientos';
}
