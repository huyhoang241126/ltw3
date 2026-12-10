import { axiosClient } from './axiosClient';
import { mapUser } from './mappers';
import type { CreateUserInput, User, UserDto } from '../types/user';

export async function getUsers(): Promise<User[]> {
  const { data } = await axiosClient.get<UserDto[]>('/users');
  return data.map(mapUser);
}

export async function getUser(id: number): Promise<User> {
  const { data } = await axiosClient.get<UserDto>(`/users/${id}`);
  return mapUser(data);
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const { data } = await axiosClient.post<UserDto>('/users', {
    full_name: input.fullName,
    email: input.email,
    phone: input.phone || null,
    active: true,
  });
  return mapUser(data);
}
