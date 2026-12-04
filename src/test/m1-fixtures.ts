import type { SearchInput,EmployeeInput } from '@/domain/employee';
export const EMPTY_FILTERS:SearchInput={search:'',site:'',area:'',status:'',contract:'',page:1,pageSize:25};
export const VALID:EmployeeInput={code:'E-1',documentType:'CC',documentNumber:'10203040',givenNames:'Ana',familyNames:'Ruiz',siteCode:'BOG',areaCode:'ADM',positionCode:'ADM-1',contractType:'INDEFINIDO',hireDate:'2024-01-15',status:'activo',terminationDate:null,managerCode:'E-0'};
