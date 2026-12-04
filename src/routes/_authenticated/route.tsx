import { createFileRoute,redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { RealShell } from '@/components/real/Workspace';
import { workspaceQuery } from '@/lib/workspace-query';
export const Route=createFileRoute('/_authenticated')({ssr:false,beforeLoad:async()=>{const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw redirect({to:'/auth'});},loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),pendingComponent:()=> <p className="p-8" role="status">Cargando tu cuenta…</p>,component:RealShell});
