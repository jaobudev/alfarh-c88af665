import {describe,it,expect} from 'vitest';
import {EvaluationSchedule,EvaluationProgress,evaluationScheduleSchema} from './evaluation-schedule';
const id='00000000-0000-4000-8000-000000000001';
describe('EvaluationSchedule',()=>{
 it('rechaza fechas invertidas',()=>expect(evaluationScheduleSchema.safeParse({cycleId:id,employeeId:id,evaluatorId:id,scheduledOn:'2026-12-10',dueOn:'2026-12-09'}).success).toBe(false));
 it('valida la vigencia del ciclo',()=>expect(new EvaluationSchedule({cycleId:id,employeeId:id,evaluatorId:id,scheduledOn:'2026-12-10',dueOn:'2027-01-01'}).fits({startsOn:'2026-01-01',endsOn:'2026-12-31'})).toBe(false));
 it('distingue evaluación vencida y registrada',()=>{const c={state:'activo',publishedAt:null};expect(new EvaluationProgress({dueOn:'2026-12-01',submittedAt:null},c,'2026-12-02').status).toBe('vencida');expect(new EvaluationProgress({dueOn:'2026-12-01',submittedAt:'2026-12-01T00:00:00Z'},c,'2026-12-02').status).toBe('registrada');});
});
