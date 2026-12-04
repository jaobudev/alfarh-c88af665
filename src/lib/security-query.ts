import { queryOptions } from '@tanstack/react-query';
import { securityStatus } from './security.functions';
export const securityQuery=queryOptions({queryKey:['alfarh','security'],queryFn:()=>securityStatus(),staleTime:0});
