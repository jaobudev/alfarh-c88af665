import { describe, it, expect } from 'vitest';
import { effectiveMfaRoles, checkMfaPolicyChange } from './mfa-policy';
const current=['ti','rrhh','jefe','direccion'] as const;
describe('DEC-09.05 política MFA por rol',()=>{
  it('conserva la configuración inicial: cuatro privilegiados, empleado no',()=>expect(effectiveMfaRoles([...current],true)).toEqual(['direccion','jefe','rrhh','ti']));
  it('configuración ausente cierra a los cuatro privilegiados',()=>expect(effectiveMfaRoles(null,true)).toEqual(['direccion','jefe','rrhh','ti']));
  it('configuración inválida cierra por defecto',()=>expect(effectiveMfaRoles(['ti','root'],true)).toEqual(['direccion','jefe','rrhh','ti']));
  it('sin excepción académica se impone el mínimo empresarial',()=>expect(effectiveMfaRoles(['empleado'],false)).toEqual(['direccion','empleado','jefe','rrhh','ti']));
  it('con excepción académica se admite flexibilizar',()=>expect(effectiveMfaRoles(['ti'],true)).toEqual(['ti']));
  it('rechaza quitar privilegiados fuera de la excepción',()=>expect(checkMfaPolicyChange(current,['ti','rrhh','jefe'],false)).toBe('floor'));
  it('detecta guardado sin cambios',()=>expect(checkMfaPolicyChange(current,['direccion','jefe','rrhh','ti'],true)).toBe('unchanged'));
  it('permite agregar empleado aunque no sea flexible',()=>expect(checkMfaPolicyChange(current,[...current,'empleado'],false)).toBe('ok'));
});
