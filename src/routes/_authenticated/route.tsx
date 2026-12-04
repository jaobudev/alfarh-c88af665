import { createFileRoute,redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { RealShell } from '@/components/real/Workspace';
import { workspaceQuery } from '@/lib/workspace-query';
import { securityQuery } from '@/lib/security-query';
export const Route=createFileRoute('/_authenticated')({ssr:false,beforeLoad:async({context})=>{
  const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw redirect({to:'/auth'});
  // Server decides session validity (registered session_id, inactivity, absolute lifetime).
  const status=await context.queryClient.fetchQuery(securityQuery).catch(()=>null);
  if(!status||status.session!=='valid'){await supabase.auth.signOut({scope:'local'});context.queryClient.clear();throw redirect({to:'/auth',search:{expired:status?.session??'invalid'}});}
},loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),pendingComponent:()=> <p className="p-8" role="status">Cargando tu cuenta…</p>,component:RealShell});
