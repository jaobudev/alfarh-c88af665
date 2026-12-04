import { queryOptions } from '@tanstack/react-query';
import { loadWorkspace } from './alfarh.functions';
export const workspaceQuery=queryOptions({queryKey:['alfarh','workspace'],queryFn:()=>loadWorkspace(),staleTime:30000});
