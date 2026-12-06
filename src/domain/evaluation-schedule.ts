import { z } from 'zod';
const date=z.string().date();
export const evaluationScheduleSchema=z.object({cycleId:z.string().uuid(),employeeId:z.string().uuid(),evaluatorId:z.string().uuid(),scheduledOn:date,dueOn:date}).refine(v=>v.scheduledOn<=v.dueOn,{path:['dueOn'],message:'La fecha límite no puede preceder a la programada.'});
export type EvaluationScheduleInput=z.infer<typeof evaluationScheduleSchema>;
export class EvaluationSchedule {
 constructor(private readonly input:EvaluationScheduleInput){evaluationScheduleSchema.parse(input);}
 fits(cycle:{startsOn:string;endsOn:string}){return this.input.scheduledOn>=cycle.startsOn&&this.input.dueOn<=cycle.endsOn;}
}
export type EvaluationStatus='publicada'|'registrada'|'cerrada'|'vencida'|'programada'|'pendiente';
export class EvaluationProgress {
 constructor(private readonly evaluation:{scheduledOn?:string|null;dueOn?:string|null;submittedAt:string|null},private readonly cycle:{publishedAt:string|null;state:string},private readonly today:string){}
 get status():EvaluationStatus{
  if(this.cycle.publishedAt&&this.evaluation.submittedAt)return 'publicada';
  if(this.evaluation.submittedAt)return 'registrada';
  if(this.cycle.state==='cerrado')return 'cerrada';
  if(this.evaluation.dueOn&&this.evaluation.dueOn<this.today)return 'vencida';
  if(this.evaluation.scheduledOn&&this.evaluation.scheduledOn>this.today)return 'programada';
  return 'pendiente';
 }
}
export const evaluationStatusLabels:Record<EvaluationStatus,string>={publicada:'Publicada',registrada:'Registrada',cerrada:'Cerrada',vencida:'Vencida',programada:'Programada',pendiente:'Pendiente'};
