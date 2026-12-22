import { PermissionSet, RoleKey } from '../types/erp';

export const ROLE_LABELS: Record<RoleKey, string> = {
  [RoleKey.OWNER]: 'Propietario',
  [RoleKey.ADMIN]: 'Administrador',
  [RoleKey.ACCOUNTANT]: 'Contador',
  [RoleKey.SELLER]: 'Vendedor',
  [RoleKey.INVENTORY_MANAGER]: 'Encargado de inventario',
  [RoleKey.SUPERVISOR]: 'Supervisor',
  [RoleKey.VIEWER]: 'Visualizador',
};

export const PERMISSION_LABELS: Record<keyof PermissionSet, string> = {
  viewSales: 'Ver ventas',
  createSales: 'Crear ventas',
  cancelSales: 'Cancelar ventas',
  viewCosts: 'Ver costos',
  viewProfits: 'Ver utilidades',
  manageExpenses: 'Registrar gastos',
  manageProducts: 'Administrar productos',
  adjustInventory: 'Modificar inventario',
  viewReports: 'Consultar informes',
  manageEmployees: 'Gestionar empleados',
  manageUsers: 'Administrar usuarios',
  configureIntegrations: 'Configurar integraciones',
};

export function getDefaultPermissionsForRole(role: RoleKey): PermissionSet {
  switch (role) {
    case RoleKey.OWNER:
      return {
        viewSales: true,
        createSales: true,
        cancelSales: true,
        viewCosts: true,
        viewProfits: true,
        manageExpenses: true,
        manageProducts: true,
        adjustInventory: true,
        viewReports: true,
        manageEmployees: true,
        manageUsers: true,
        configureIntegrations: true,
      };
    case RoleKey.ADMIN:
      return {
        viewSales: true,
        createSales: true,
        cancelSales: true,
        viewCosts: true,
        viewProfits: true,
        manageExpenses: true,
        manageProducts: true,
        adjustInventory: true,
        viewReports: true,
        manageEmployees: true,
        manageUsers: false,
        configureIntegrations: true,
      };
    case RoleKey.ACCOUNTANT:
      return {
        viewSales: true,
        createSales: false,
        cancelSales: false,
        viewCosts: true,
        viewProfits: true,
        manageExpenses: true,
        manageProducts: false,
        adjustInventory: false,
        viewReports: true,
        manageEmployees: true,
        manageUsers: false,
        configureIntegrations: false,
      };
    case RoleKey.SELLER:
      return {
        viewSales: true,
        createSales: true,
        cancelSales: false,
        viewCosts: false,
        viewProfits: false,
        manageExpenses: false,
        manageProducts: false,
        adjustInventory: false,
        viewReports: false,
        manageEmployees: false,
        manageUsers: false,
        configureIntegrations: false,
      };
    case RoleKey.INVENTORY_MANAGER:
      return {
        viewSales: false,
        createSales: false,
        cancelSales: false,
        viewCosts: true,
        viewProfits: false,
        manageExpenses: false,
        manageProducts: true,
        adjustInventory: true,
        viewReports: true,
        manageEmployees: false,
        manageUsers: false,
        configureIntegrations: false,
      };
    case RoleKey.SUPERVISOR:
      return {
        viewSales: true,
        createSales: true,
        cancelSales: true,
        viewCosts: false,
        viewProfits: false,
        manageExpenses: true,
        manageProducts: false,
        adjustInventory: true,
        viewReports: true,
        manageEmployees: false,
        manageUsers: false,
        configureIntegrations: false,
      };
    case RoleKey.VIEWER:
      return {
        viewSales: true,
        createSales: false,
        cancelSales: false,
        viewCosts: false,
        viewProfits: false,
        manageExpenses: false,
        manageProducts: false,
        adjustInventory: false,
        viewReports: true,
        manageEmployees: false,
        manageUsers: false,
        configureIntegrations: false,
      };
  }
}
