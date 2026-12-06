import { describe,it,expect } from 'vitest';
import { formatCop,parseCopInput,copAmount } from './compensation';
describe('Valores COP exactos',()=>{
  it('conserva centavos al interpretar separadores es-CO',()=>{expect(parseCopInput('2.600.000,15')).toBe('2600000.15');});
  it('conserva cifras grandes sin conversión float',()=>{expect(formatCop('99999999999999.99')).toBe('99.999.999.999.999,99 COP');});
  it('rechaza cero, negativos y más de dos decimales',()=>{expect(copAmount.safeParse('0').success).toBe(false);expect(copAmount.safeParse('-1').success).toBe(false);expect(parseCopInput('1,001')).toBeNull();});
});