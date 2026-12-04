import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const loadWorkspace=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  const identity=await new CloudIdentityRepository(context.supabase).current();
  const [decisions,notifications,academic]=await Promise.all([
    context.supabase.from('business_decisions').select('key,label,module,status,value').order('key'),
    context.supabase.from('notifications').select('id,event_code,created_at,read_at').order('created_at',{ascending:false}).limit(30),
    context.supabase.rpc('academic_notifications_for_me'),
  ]);
  if(decisions.error || notifications.error) throw new Error('No se pudo cargar tu espacio de trabajo.');
  const academicResult=academic.data as {ok?:boolean;items?:Array<{id:string;event:string;createdAt:string}>}|null;
  return {identity,decisions:decisions.data,notifications:notifications.data,academicNotifications:academicResult?.ok?academicResult.items??[]:[]};
});
export const markNotification=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(context.supabase).current();
  const result=await context.supabase.rpc('read_notification',{_id:data.id});
  if(result.error) throw new Error('No se pudo actualizar la notificación.');
  return result.data;
});
