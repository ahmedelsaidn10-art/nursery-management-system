import { EMPLOYEE_ACCOUNT_STATUS } from '../utils/constants.js';

export const employeeRecords = [
  { id: 'emp-001', name: 'أمل العتيبي', roleTitle: 'أخصائية موارد بشرية وشؤون إدارية', email: 'amal.otaibi@rawda-system.sa', hireDate: '2023-03-15', accountStatus: EMPLOYEE_ACCOUNT_STATUS.ACTIVE, color: 'teal' },
  { id: 'emp-002', name: 'خالد الدوسري', roleTitle: 'محاسب مالي ومسؤول المشتريات', email: 'khaled.dosari@rawda-system.sa', hireDate: '2024-01-10', accountStatus: EMPLOYEE_ACCOUNT_STATUS.ACTIVE, color: 'blue' },
  { id: 'emp-003', name: 'ريم السبيعي', roleTitle: 'مسؤولة الاستقبال وشؤون أولياء الأمور', email: 'reem.subaie@rawda-system.sa', hireDate: '2022-11-22', accountStatus: EMPLOYEE_ACCOUNT_STATUS.ACTIVE, color: 'pink' },
  { id: 'emp-004', name: 'سلمى الحربي', roleTitle: 'مشرفة التغذية والرعاية', email: 'salma.harbi@rawda-system.sa', hireDate: '2021-08-18', accountStatus: EMPLOYEE_ACCOUNT_STATUS.ACTIVE, color: 'amber' },
  { id: 'emp-005', name: 'فهد الشمري', roleTitle: 'مسؤول الدعم الفني وتقنية المعلومات', email: 'fahad.shammari@rawda-system.sa', hireDate: '2024-05-05', accountStatus: EMPLOYEE_ACCOUNT_STATUS.ACTIVE, color: 'purple' },
  { id: 'emp-006', name: 'نورة القحطاني', roleTitle: 'مساعدة إدارية ومنسقة أنشطة', email: 'noura.qahtani@rawda-system.sa', hireDate: '2023-09-02', accountStatus: EMPLOYEE_ACCOUNT_STATUS.PENDING, color: 'orange' },
];
