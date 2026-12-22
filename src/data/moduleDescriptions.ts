import { ModuleId } from '../types/erp';

export interface ModuleDescription {
  summary: string;
  actions: string[];
}

export const MODULE_DESCRIPTIONS: Record<ModuleId, ModuleDescription> = {
  dashboard: {
    summary: 'Vista general en tiempo real con los indicadores clave de tu negocio, ventas recientes y alertas prioritarias.',
    actions: [
      'Revisar ventas, ingresos, gastos y utilidad estimada del período.',
      'Detectar productos con stock bajo y ventas pendientes por cobrar.',
      'Saltar rápidamente al Punto de venta o a otros módulos clave.',
    ],
  },
  sales: {
    summary: 'Historial completo de todas las ventas registradas en mostrador, canal web o registro manual.',
    actions: [
      'Buscar y filtrar ventas por cliente, estado, fecha o sucursal.',
      'Reimprimir o descargar recibos comerciales en PDF.',
      'Anular ventas autorizadas revirtiendo automáticamente el inventario y saldos.',
    ],
  },
  pending_sales: {
    summary: 'Controla pedidos y ventas en espera (F3) que aún no han sido pagadas o entregadas por completo.',
    actions: [
      'Actualizar estados (Pendiente, En proceso, Pagada o Cancelada) con trazabilidad.',
      'Confirmar el pago y convertir la operación en venta real sin duplicar registros.',
      'Consultar el historial de seguimiento de cada pedido.',
    ],
  },
  web_orders: {
    summary: 'Bandeja centralizada para pedidos provenientes de tu tienda en línea o integraciones externas (webhook).',
    actions: [
      'Visualizar el detalle de clientes, productos y totales de pedidos web.',
      'Convertir pedidos confirmados en ventas dentro de tu caja e inventario.',
      'Ir a Integraciones web para configurar o probar conexiones.',
    ],
  },
  pos: {
    summary: 'Punto de venta rápido diseñado para atender clientes, escanear códigos de barras y gestionar la caja diaria.',
    actions: [
      'Buscar productos con foto o escanear SKU/código de barras para agregar al carrito.',
      'Aplicar descuentos, dividir pagos entre efectivo, tarjeta, transferencia o Nequi.',
      'Abrir caja, registrar entradas/salidas de efectivo, cerrar arqueo e imprimir recibo.',
    ],
  },
  products: {
    summary: 'Catálogo central de tus productos y servicios con precios, costos, fotos y alertas de existencias mínimas.',
    actions: [
      'Crear, editar o desactivar productos y subir imágenes optimizadas.',
      'Definir precios de compra, precios de venta, SKU, código de barras y stock mínimo.',
      'Organizar artículos por categoría, departamento y proveedor.',
    ],
  },
  inventory: {
    summary: 'Seguimiento detallado de existencias por sucursal y registro auditable de cada entrada o salida de mercancía.',
    actions: [
      'Consultar el valor total del inventario y detectar productos agotados o bajos.',
      'Registrar entradas, salidas, ajustes físicos, devoluciones y traslados entre sedes.',
      'Auditar el historial de quién realizó cada movimiento y su motivo.',
    ],
  },
  categories: {
    summary: 'Agrupa tus productos por tipo o familia comercial para facilitar búsquedas y análisis de ventas.',
    actions: [
      'Crear, activar, desactivar o eliminar categorías sin productos asociados.',
      'Visualizar qué categorías generan mayores ingresos en Estadísticas y BI.',
    ],
  },
  departments: {
    summary: 'Organiza tu catálogo en áreas o líneas de negocio para un control operativo más ordenado.',
    actions: [
      'Crear y mantener departamentos para clasificar tu inventario.',
      'Activar o desactivar líneas según tu operación actual.',
    ],
  },
  purchases: {
    summary: 'Gestiona órdenes de compra a proveedores con recepción de inventario y control de pagos.',
    actions: [
      'Registrar compras recibidas de contado o a crédito (generando cuenta por pagar).',
      'Recibir mercancía pendiente sumándola automáticamente al stock de la sucursal.',
      'Actualizar costos de compra del catálogo.',
    ],
  },
  suppliers: {
    summary: 'Directorio de proveedores con datos de contacto y resumen de compras realizadas a cada uno.',
    actions: [
      'Registrar y editar datos comerciales, contacto, teléfono y correo.',
      'Revisar el historial y volumen de compras asociado a cada proveedor.',
    ],
  },
  expenses: {
    summary: 'Registro y control de gastos operativos del negocio (arriendo, servicios, transporte, publicidad y otros).',
    actions: [
      'Cargar gastos descontando automáticamente de la cuenta seleccionada.',
      'Clasificar salidas por categoría, sucursal y responsable.',
    ],
  },
  supplier_expenses: {
    summary: 'Control específico de pagos y gastos adicionales relacionados con proveedores (fletes, empaques, envíos).',
    actions: [
      'Asociar cada gasto directamente a un proveedor y una cuenta financiera.',
      'Mantener trazabilidad del gasto logístico o comercial adicional.',
    ],
  },
  accounting: {
    summary: 'Contabilidad administrativa simplificada para seguir ingresos, costos, gastos y balance operativo (sin módulos tributarios).',
    actions: [
      'Visualizar el resumen contable gerencial del período.',
      'Auditar cada movimiento financiero vinculado a ventas, compras o abonos.',
    ],
  },
  finance: {
    summary: 'Panel financiero integrado para vigilar rentabilidad, flujo de efectivo y estado de tus cuentas.',
    actions: [
      'Comparar ingresos confirmados frente a costos y gastos operativos.',
      'Registrar nuevos movimientos financieros manuales.',
    ],
  },
  accounts: {
    summary: 'Administra tus cajas físicas, cuentas bancarias, billeteras digitales (como Nequi) y otros fondos.',
    actions: [
      'Crear y actualizar cuentas con saldo inicial y entidad bancaria.',
      'Consultar en tiempo real el saldo disponible en cada medio de cobro y pago.',
    ],
  },
  income: {
    summary: 'Detalle de todos los ingresos de dinero confirmados provenientes de ventas, cobros de cartera o entradas manuales.',
    actions: [
      'Filtrar y revisar entradas de dinero por fecha, cuenta y método de pago.',
      'Registrar ingresos extraordinarios fuera del punto de venta.',
    ],
  },
  costs: {
    summary: 'Registro de costos directos de mercancía, insumos y pagos relacionados con la operación comercial.',
    actions: [
      'Analizar cuánto cuesta sostener el volumen de ventas actual.',
      'Registrar costos manuales o revisar los generados por compras.',
    ],
  },
  receivables: {
    summary: 'Control de cuentas por cobrar (CxC): dinero que tus clientes te deben por ventas a crédito o pagos parciales.',
    actions: [
      'Consultar saldos pendientes, vencimientos y clientes con deuda activa.',
      'Registrar abonos totales o parciales acreditando automáticamente la cuenta destino.',
    ],
  },
  payables: {
    summary: 'Control de cuentas por pagar (CxP): compromisos pendientes con proveedores u otros acreedores.',
    actions: [
      'Supervisar vencimientos y evitar atrasos en pagos.',
      'Aplicar abonos y actualizar el estado de las compras vinculadas.',
    ],
  },
  equity: {
    summary: 'Panorama consolidado de tus activos (saldos + inventario + por cobrar) frente a tus deudas (por pagar).',
    actions: [
      'Conocer el patrimonio operativo estimado de tu empresa.',
      'Evaluar la solidez financiera con cifras reales en un solo vistazo.',
    ],
  },
  cash_flow: {
    summary: 'Flujo de caja neto que muestra el dinero que realmente entró y salió en el período seleccionado.',
    actions: [
      'Comparar entradas vs. salidas para anticipar necesidades de liquidez.',
      'Verificar el saldo resultante por sucursal y cuenta.',
    ],
  },
  customers: {
    summary: 'Base de datos de clientes con información de contacto e historial acumulado de compras.',
    actions: [
      'Crear y editar fichas de clientes frecuentes o corporativos.',
      'Identificar quiénes generan mayor facturación y frecuencia de compra.',
    ],
  },
  branches: {
    summary: 'Administra las diferentes sedes, bodegas o puntos físicos de tu empresa.',
    actions: [
      'Agregar o editar sucursales con dirección, teléfono y encargado.',
      'Comparar las ventas generadas por cada sede.',
    ],
  },
  users: {
    summary: 'Gestión de usuarios, roles y permisos para proteger qué puede ver o modificar cada integrante del equipo.',
    actions: [
      'Asignar roles (Propietario, Administrador, Contador, Vendedor, Inventario, Supervisor o Consulta).',
      'Controlar acceso a costos, utilidades, cancelaciones, reportes y configuración.',
    ],
  },
  employees: {
    summary: 'Registro del personal y control de pagos o gastos asociados a cada empleado (salarios, bonos, transporte, etc.).',
    actions: [
      'Crear fichas de empleados por sucursal con salario base.',
      'Registrar gastos asociados y marcar pagos parciales o totales descontando de caja o banco.',
    ],
  },
  reports: {
    summary: 'Centro de informes exportables listos para revisar, compartir o guardar en archivo.',
    actions: [
      'Generar reportes de ventas, inventario, compras, gastos y clientes.',
      'Descargar en formato CSV, Excel (.xls) o imprimir en PDF.',
    ],
  },
  statistics: {
    summary: 'Gráficas y métricas analíticas (F4) para entender márgenes, ticket promedio, vendedores y categorías.',
    actions: [
      'Filtrar resultados por período o sucursal.',
      'Identificar tus productos, días y canales más rentables.',
    ],
  },
  business_intelligence: {
    summary: 'Centro de inteligencia empresarial que analiza automáticamente tus datos reales y detecta problemas u oportunidades.',
    actions: [
      'Consultar el Business Health Score (0 a 100) con el desglose de sus 7 indicadores.',
      'Explorar oportunidades con evidencia, acción recomendada y nivel de confianza.',
      'Preguntar al asistente IA y exportar informes ejecutivos en PDF o Excel.',
    ],
  },
  sales_prediction: {
    summary: 'Motor estadístico de predicción de ventas con rangos de incertidumbre basados en tu historial comercial.',
    actions: [
      'Proyectar ventas para el próximo día, 7d, 15d, 30d, 3, 6 o 12 meses.',
      'Identificar productos en riesgo de agotamiento y cantidades sugeridas de reposición.',
      'Comparar estimaciones y tendencias entre sucursales.',
    ],
  },
  business_simulator: {
    summary: 'Laboratorio de escenarios aislado (sandbox) para probar decisiones antes de aplicarlas al negocio real.',
    actions: [
      'Simular cambios de precios, recorte de gastos, nuevas contrataciones, compras e inversión.',
      'Comparar escenarios (Actual, Conservador, Moderado, Optimista y Personalizado).',
      'Guardar simulaciones y consultar al asistente IA “¿Qué pasaría si…?” sin alterar datos reales.',
    ],
  },
  analysis_ai: {
    summary: 'Evalúa nuevos productos con cálculos de utilidad (1 día, 5 días, 1 semana, 1 mes y 1 año), pregunta de todo a la IA y sigue la guía paso a paso de Análisis.',
    actions: [
      'Calcular ganancia, margen, ROI y punto de equilibrio antes de comprar mercancía nueva.',
      'Consultar ventajas, desventajas, riesgos y estrategias con el chat IA abierto.',
      'Completar paso a paso el Resumen inteligente, Oportunidades, Salud, Informes y Predicción.',
    ],
  },
  ai: {
    summary: 'Asistente conversacional (F5) conectado a las cifras reales y autorizadas de tu empresa para responder preguntas en lenguaje natural.',
    actions: [
      'Consultar ventas, cobros por método de pago, gastos, inventario y utilidades.',
      'Elegir el período de análisis manteniendo respetados los permisos del usuario activo.',
    ],
  },
  integrations: {
    summary: 'Conexión segura con sitios web externos y recepción automática de pedidos mediante webhook (F6).',
    actions: [
      'Validar URLs de tiendas externas y generar tokens de seguridad.',
      'Consultar registros de sincronización y probar el envío de pedidos webhook.',
    ],
  },
  settings: {
    summary: 'Configuración general del negocio, empresas aisladas, logo, respaldos locales e instalación en Windows.',
    actions: [
      'Crear o cambiar entre múltiples empresas y subir el logo del negocio.',
      'Exportar e importar respaldos JSON o consultar copias verificadas.',
      'Instalar como app de escritorio o descargar archivos de ejecución y compilación para Windows.',
    ],
  },
  qr_surveys: {
    summary: 'Genera códigos QR personalizados por empresa o sucursal, revisa calificaciones de clientes e imprime informes PDF.',
    actions: [
      'Descargar o imprimir códigos QR listos para mostrador o recibos.',
      'Analizar promedios de atención, calidad, velocidad, precios y experiencia general.',
      'Filtrar comentarios por fecha o sucursal y exportar reporte PDF.',
    ],
  },
  audit_backups: {
    summary: 'Centro de trazabilidad con filtros avanzados de auditoría y copias de seguridad verificadas con restauración protegida.',
    actions: [
      'Filtrar operaciones por usuario, módulo, fecha y tipo de acción.',
      'Generar respaldos manuales o automáticos y verificar su integridad.',
      'Restaurar información con vista previa y doble confirmación.',
    ],
  },
  branch_comparison: {
    summary: 'Comparativa integral de ventas, gastos, costos, utilidad estimada, inventario y ranking entre todas las sedes.',
    actions: [
      'Evaluar el desempeño individual frente al consolidado de toda la empresa.',
      'Identificar los productos más vendidos y existencias en cada sucursal.',
      'Filtrar por rangos de fecha y comparar períodos.',
    ],
  },
  automations: {
    summary: 'Configura reglas automáticas para vigilar stock bajo, vencimientos, gastos altos, caídas de ventas y compras.',
    actions: [
      'Activar, desactivar o crear reglas con umbrales personalizados.',
      'Ejecutar verificaciones y generar tareas o alertas automáticamente.',
      'Consultar el historial real de eventos detectados.',
    ],
  },
  profitability: {
    summary: 'Calcula la ganancia neta y margen real por producto integrando costos de adquisición, costos adicionales y ventas.',
    actions: [
      'Identificar productos más rentables y artículos con margen bajo.',
      'Ajustar costos adicionales por unidad sin duplicar movimientos.',
      'Comparar ganancia acumulada entre productos.',
    ],
  },
  budgets: {
    summary: 'Define presupuestos mensuales de ingresos, gastos y costos por categoría y controla desviaciones reales.',
    actions: [
      'Crear límites de gasto y metas de ingreso por mes.',
      'Visualizar el porcentaje ejecutado y alertas cuando te acercas al límite.',
      'Consultar períodos anteriores para planear mejor.',
    ],
  },
  staff_performance: {
    summary: 'Analiza ventas, operaciones, productividad y cumplimiento de objetivos por empleado respetando permisos.',
    actions: [
      'Consultar ranking de vendedores y valor total facturado.',
      'Filtrar resultados por período y sucursal.',
      'Proteger cifras privadas frente a roles no autorizados.',
    ],
  },
  tasks: {
    summary: 'Organiza tareas y actividades del equipo con responsables, fechas límite, prioridades y estados.',
    actions: [
      'Crear y asignar tareas manuales o desde automatizaciones.',
      'Seguimiento de estados: pendiente, en proceso, completada y vencida.',
      'Visualizar carga de trabajo por empleado.',
    ],
  },
  crm: {
    summary: 'Gestiona oportunidades comerciales desde el primer contacto hasta convertir prospectos en clientes reales.',
    actions: [
      'Registrar prospectos con etapa, valor estimado y próximo seguimiento.',
      'Mover oportunidades en el tablero visual de ventas y anotar conversaciones.',
      'Convertir prospectos ganados directamente en clientes.',
    ],
  },
  quotations: {
    summary: 'Crea cotizaciones y propuestas comerciales profesionales descargables en PDF y convertibles en venta.',
    actions: [
      'Agregar productos, cantidades, descuentos y condiciones comerciales.',
      'Controlar estados: borrador, enviada, aceptada y rechazada.',
      'Convertir cotizaciones aceptadas en ventas sin duplicar registros.',
    ],
  },
  financial_calendar: {
    summary: 'Calendario visual de cobros, pagos, cuentas pendientes, gastos programados y compras previstas.',
    actions: [
      'Alternar entre vista mensual, semanal y diaria.',
      'Detectar compromisos vencidos y próximos a vencer por sucursal.',
      'Registrar recordatorios y eventos financieros.',
    ],
  },
  business_goals: {
    summary: 'Define metas de ventas, ingresos, utilidad o crecimiento por empresa, sucursal o empleado.',
    actions: [
      'Medir avance en tiempo real usando cifras reales del sistema.',
      'Detectar metas en riesgo mediante indicadores y gráficos claros.',
      'Revisar historial de objetivos cumplidos.',
    ],
  },
};
