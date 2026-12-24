<?php

namespace App\Http\Requests;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('user'));
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var User $target */
        $target = $this->route('user');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:80'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:190', Rule::unique('users', 'email')->ignore($target->id)],
            'role' => ['sometimes', 'required', Rule::enum(Role::class)],
            'password' => ['sometimes', 'nullable', 'string', Password::min(8)->letters()->numbers()],
            'employee_id' => ['sometimes', 'nullable', 'string', 'max:20'],
            'department_only' => ['sometimes', 'boolean'],
            'email_reminders' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * An administrator cannot take away their own administrator role.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->user()->is($this->route('user')) && $this->filled('role') && $this->input('role') !== Role::Admin->value) {
                    $validator->errors()->add('role', 'Vous ne pouvez pas retirer votre propre rôle d\'administrateur.');
                }
            },
        ];
    }
}
