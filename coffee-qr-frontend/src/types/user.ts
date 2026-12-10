export interface UserDto {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  active: boolean;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  active: boolean;
}

/** POST /users: email bắt buộc và duy nhất trong user_db */
export interface CreateUserInput {
  fullName: string;
  email: string;
  phone?: string;
}
