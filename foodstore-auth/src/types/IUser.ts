import type { Rol } from "./Rol";

export interface IUser {
  email: string;
  password: string;
  role: Rol;
  nombre?: string; // nombre real, si la cuenta lo tiene (hoy el registro no lo pide)
}

// Datos de sesión: el usuario sin su contraseña.
export type SessionUser = Omit<IUser, "password">;
