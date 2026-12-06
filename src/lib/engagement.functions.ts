import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { notificationInput,ticketInput,ticketUpdate,ticketState } from '@/domain/engagement';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

async function services(client:SupabaseClient<Database>){
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(client).current();
  const {CloudNotificationRepository,CloudSupportRepository}=await import('@/infrastructure/engagement-repository.server');
  const {NotificationService,SupportService}=await import('@/application/engagement-service');
  return {notifications:new NotificationService(new CloudNotificationRepository(client)),support:new SupportService(new CloudSupportRepository(client))};
}
export const listNotifications=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>notificationInput.parse(v)).handler(async({data,context})=>(await services(context.supabase)).notifications.list(data));
export const markBetaNotification=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({id:z.string().uuid(),source:z.enum(['event','academic']),read:z.boolean()}).parse(v)).handler(async({data,context})=>(await services(context.supabase)).notifications.mark(data));
export const listSupportTickets=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({page:z.number().int().min(1).max(100000),state:ticketState.or(z.literal(''))}).parse(v)).handler(async({data,context})=>(await services(context.supabase)).support.list(data.page,data.state));
export const readSupportTicket=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({id:z.string().uuid()}).parse(v)).handler(async({data,context})=>(await services(context.supabase)).support.detail(data.id));
export const createSupportTicket=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>ticketInput.parse(v)).handler(async({data,context})=>(await services(context.supabase)).support.create(data));
export const updateSupportTicket=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>ticketUpdate.parse(v)).handler(async({data,context})=>{const {id,...input}=data;return (await services(context.supabase)).support.update(id,input);});