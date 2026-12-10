import { axiosClient } from './axiosClient';
import { mapKitchenTicket, mapProcessedEvent } from './mappers';
import type {
  KitchenTicket,
  KitchenTicketDto,
  ProcessedEvent,
  ProcessedEventDto,
  TicketStatus,
} from '../types/kitchen';

/** Mới nhất trước (backend sắp xếp id giảm dần) */
export async function getKitchenTickets(): Promise<KitchenTicket[]> {
  const { data } = await axiosClient.get<KitchenTicketDto[]>('/kitchen/tickets');
  return data.map(mapKitchenTicket);
}

export async function getKitchenTicket(id: number): Promise<KitchenTicket> {
  const { data } = await axiosClient.get<KitchenTicketDto>(`/kitchen/tickets/${id}`);
  return mapKitchenTicket(data);
}

export async function updateTicketStatus(id: number, status: TicketStatus): Promise<KitchenTicket> {
  const { data } = await axiosClient.put<KitchenTicketDto>(`/kitchen/tickets/${id}/status`, { status });
  return mapKitchenTicket(data);
}

export async function getProcessedEvents(): Promise<ProcessedEvent[]> {
  const { data } = await axiosClient.get<ProcessedEventDto[]>('/kitchen/events');
  return data.map(mapProcessedEvent);
}
