import { ModuleId } from '../types/erp';

export interface ModuleDescription {
  summary: string;
  actions: string[];
  steps: string[];
  tip: string;
}

export const MODULE_DESCRIPTIONS: Record<ModuleId, ModuleDescription> = {
  dashboard: {
    summary: 'Esta es la pantalla principal. Aquí ves un resumen fácil y rápido de cómo va tu negocio hoy: cuánto has vendido, cuánto dinero tienes y qué productos están por acabarse.',
    actions: [
      'Ver tus ventas, gastos y ganancias del período.',
      'Detectar productos que se están agotando.',
      'Entrar con un toque a vender o revisar tus cuentas.',
    ],
    steps: [
      'Mira las tarjetas de arriba para ver cuánto has vendido y gastado.',
      'Revisa si aparece algún aviso de productos con pocas unidades.',
      'Si quieres cobrar a un cliente ahora mismo, pulsa el botón azul "Abrir POS" arriba a la derecha.',
    ],
    tip: 'Si quieres cambiar de sección, abre el menú de la izquierda (o el botón de tres rayitas si estás en celular).',
  },
  sales: {
    summary: 'Aquí quedan guardadas todas las ventas que has hecho, tanto en el mostrador como las registradas desde Inventario o por internet.',
    actions: [
      'Buscar cualquier venta por nombre del cliente o fecha.',
      'Volver a imprimir el recibo (incluyendo formato pequeño POS 58).',
      'Anular una venta si te equivocaste (devuelve el producto al inventario).',
    ],
    steps: [
      'Usa el cuadro de búsqueda para encontrar la venta que necesitas.',
      'Pulsa en la venta o en el botón de recibo para verla o imprimirla.',
      'Si cometiste un error, usa el botón "Anular" para corregir el inventario y la caja automáticamente.',
    ],
    tip: 'No necesitas borrar nada manualmente: si anulas una venta, el sistema regresa el producto y ajusta el dinero solo.',
  },
  pending_sales: {
    summary: 'Aquí guardas pedidos que los clientes todavía no han terminado de pagar o que están esperando para recoger.',
    actions: [
      'Anotar qué pedidos están "Pendiente" o "En proceso".',
      'Confirmar el pago cuando el cliente cancele.',
      'Ver el historial de cambios de cada pedido.',
    ],
    steps: [
      'Busca el nombre del cliente en la lista de pedidos.',
      'Cuando el cliente pague, pulsa el botón para marcarlo como pagado o completado.',
      'Elige con qué pagó (efectivo, transferencia o tarjeta) y confirma.',
    ],
    tip: 'Al completar un pedido aquí, se convierte en venta real automáticamente sin contarlo dos veces.',
  },
  web_orders: {
    summary: 'Si recibes pedidos desde una página web o tienda en línea, aquí llegan todos juntos para que los revises antes de entregarlos.',
    actions: [
      'Ver qué pidió cada cliente y el total a cobrar.',
      'Pasar un pedido web a una venta normal de tu negocio.',
      'Ir a "Integraciones web" para conectar tu tienda.',
    ],
    steps: [
      'Revisa la lista de pedidos nuevos que llegaron.',
      'Comprueba que tengas los productos disponibles.',
      'Pulsa "Convertir a venta" cuando ya esté listo para cobrar o entregar.',
    ],
    tip: 'Si todavía no usas tienda por internet, puedes dejar esta sección vacía sin problema.',
  },
  pos: {
    summary: 'Esta es la caja registradora para vender rápido. Sirve para buscar productos, cobrar al cliente, llevar la caja del día e imprimir el recibo.',
    actions: [
      'Elegir productos tocándolos o escaneando su código de barras.',
      'Cobrar en efectivo, transferencia, Nequi, tarjeta o mitad y mitad.',
      'Abrir la caja con dinero inicial, cerrar al final del día e imprimir recibos POS 58.',
    ],
    steps: [
      'Antes de vender, abre la caja anotando con cuánto dinero en efectivo empiezas.',
      'Toca los productos que lleva el cliente para ponerlos en la lista de cobro.',
      'Elige cómo te va a pagar (por ejemplo, Efectivo) y revisa el total.',
      'Pulsa "Cobrar" y luego "Imprimir recibo" si necesitas darle tirilla.',
    ],
    tip: 'Al terminar tu día, usa la pestaña de cierre de caja para contar el dinero y ver si cuadra exacto.',
  },
  products: {
    summary: 'Aquí creas la lista de todos los productos o servicios que vendes, con su foto, su costo, su precio de venta y cuántas unidades tienes.',
    actions: [
      'Agregar productos nuevos con nombre, foto y precios.',
      'Editar precios cuando suban o bajen.',
      'Borrar o desactivar productos que ya no vendes.',
    ],
    steps: [
      'Pulsa el botón azul "Nuevo producto".',
      'Escribe el nombre, el precio al que lo compras (costo) y el precio al que lo vendes.',
      'Indica cuántas unidades tienes ahora y cuál es el mínimo para que el sistema te avise.',
      'Pulsa "Guardar producto". Todo queda guardado en la nube.',
    ],
    tip: 'Puedes añadir una foto del producto para reconocerlo mucho más fácil cuando vayas a vender.',
  },
  inventory: {
    summary: 'Aquí ves todos tus productos con la cantidad disponible y cuánto dinero valen. Además puedes añadir mercancía nueva o quitar unidades y registrar la venta al mismo tiempo.',
    actions: [
      'Ver cuántos productos hay y el valor total de tu mercancía.',
      'Pulsar "+ Añadir" cuando te llegue nueva mercancía.',
      'Pulsar "− Quitar" para descontar unidades y que se registre automáticamente como venta.',
    ],
    steps: [
      'Busca el producto en la tabla (o pulsa "Escanear" con la cámara).',
      'Si llegó mercancía nueva, pulsa "+ Añadir", escribe cuántas unidades llegaron y guarda.',
      'Si vendiste una o varias unidades, pulsa "− Quitar", deja marcada la casilla "Registrar automáticamente como venta", elige cómo pagaron y confirma.',
      'Si quieres darle tirilla, pulsa "Vender e imprimir POS 58".',
    ],
    tip: 'Abajo en la misma pantalla puedes revisar el historial de todo lo que ha entrado y salido.',
  },
  categories: {
    summary: 'Las categorías son grupos para ordenar tus productos (por ejemplo: Bebidas, Ropa, Aseo o Tecnología).',
    actions: [
      'Crear grupos nuevos para tener tu negocio organizado.',
      'Borrar categorías que ya no uses.',
    ],
    steps: [
      'Escribe el nombre del grupo (ejemplo: "Alimentos").',
      'Opcionalmente añade una descripción corta.',
      'Pulsa "Agregar". Luego podrás elegirla al crear tus productos.',
    ],
    tip: 'Mientras más ordenadas tengas tus categorías, más fácil te será encontrar tus productos.',
  },
  departments: {
    summary: 'Los departamentos sirven para dividir tu negocio en áreas grandes (por ejemplo: Mostrador, Bodega, Servicios o Hogar).',
    actions: [
      'Crear áreas de trabajo para clasificar productos.',
      'Mantener ordenado tu catálogo si manejas muchos artículos.',
    ],
    steps: [
      'Escribe el nombre del departamento.',
      'Añade una nota corta de qué incluye.',
      'Pulsa el botón para guardar.',
    ],
    tip: 'Si tu negocio es pequeño, con 1 o 2 departamentos es suficiente.',
  },
  purchases: {
    summary: 'Aquí anotas la mercancía que le compras a tus proveedores para surtir tu negocio.',
    actions: [
      'Crear órdenes de compra diciendo qué productos pediste y a qué costo.',
      'Marcar cuando ya recibiste la mercancía para que se sume al inventario.',
      'Indicar si la pagaste de contado o si quedaste debiendo.',
    ],
    steps: [
      'Pulsa para crear una nueva compra y elige el proveedor.',
      'Agrega los productos, cuántas unidades compraste y cuánto te costaron.',
      'Cuando llegue la mercancía física, pulsa "Recibir pedido" para que suba tu inventario.',
    ],
    tip: 'No recibas el mismo pedido dos veces; el sistema te avisa si ya fue sumado al inventario.',
  },
  suppliers: {
    summary: 'Es tu libreta de contactos de proveedores (las personas o empresas que te venden mercancía o insumos).',
    actions: [
      'Guardar nombre, teléfono, correo y dirección de cada proveedor.',
      'Ver cuánto le has comprado y calificar su atención o precios.',
    ],
    steps: [
      'Pulsa "Nuevo proveedor".',
      'Escribe el nombre, el teléfono y la persona de contacto.',
      'Pulsa "Guardar". Así lo tendrás a la mano cuando hagas una compra.',
    ],
    tip: 'Guardar el teléfono aquí te evita perder contactos si cambias de celular.',
  },
  expenses: {
    summary: 'Aquí anotas todo el dinero que sale del negocio para funcionar: arriendo, luz, agua, internet, transporte o papelería.',
    actions: [
      'Registrar cada gasto con su valor y fecha.',
      'Descontar automáticamente el dinero de la caja o cuenta bancaria.',
    ],
    steps: [
      'Pulsa para registrar un nuevo gasto.',
      'Escribe en qué gastaste (ejemplo: "Pago de luz"), el valor y de dónde salió el dinero.',
      'Pulsa "Guardar". Tu saldo se actualiza solo.',
    ],
    tip: 'Anotar hasta los gastos pequeños te ayuda a saber tu ganancia real al final del mes.',
  },
  supplier_expenses: {
    summary: 'Sirve para anotar gastos extras ligados a un proveedor, como fletes, domicilios, envíos o empaques.',
    actions: [
      'Registrar el costo de envío o empaque asociándolo a un proveedor.',
      'Descontar el pago de la caja o cuenta que elijas.',
    ],
    steps: [
      'Elige el proveedor al que corresponde el gasto.',
      'Escribe el concepto (ejemplo: "Flete mercancía") y el monto pagado.',
      'Selecciona la cuenta de donde salió el dinero y pulsa "Guardar".',
    ],
    tip: 'Así llevas separado cuánto pagaste por el producto y cuánto por traerlo.',
  },
  accounting: {
    summary: 'Muestra el resumen ordenado de todo lo que entró (ingresos), lo que costó (costos) y lo que se gastó (gastos) en lenguaje sencillo.',
    actions: [
      'Ver en una sola pantalla cuánto dinero dejó el negocio.',
      'Revisar cada movimiento de dinero con fecha y motivo.',
    ],
    steps: [
      'Observa las cifras de arriba: Ingresos, Costos, Gastos y Resultado.',
      'Desplázate hacia abajo para revisar la lista de movimientos.',
      'Si necesitas añadir un ajuste, usa los botones de registro.',
    ],
    tip: 'Esta sección es administrativa y clara: no incluye trámites complejos ni impuestos.',
  },
  finance: {
    summary: 'Es el centro del dinero de tu negocio. Te muestra si estás ganando o gastando más de la cuenta.',
    actions: [
      'Comparar el dinero que entró contra el que salió.',
      'Registrar ingresos, gastos o costos manuales.',
    ],
    steps: [
      'Mira las tarjetas de resumen para saber cómo va tu dinero hoy.',
      'Usa el botón de nuevo movimiento si recibiste o gastaste dinero fuera de una venta.',
      'Elige la caja o banco correspondiente y guarda.',
    ],
    tip: 'Si cambias de sucursal arriba, los números se ajustan a esa sede.',
  },
  accounts: {
    summary: 'Aquí ves tus cajas y cuentas donde guardas el dinero: Caja principal (efectivo), bancos, Nequi u otras billeteras. También puedes editar el valor si necesitas ajustarlo.',
    actions: [
      'Crear una cuenta nueva (Caja, Banco o Nequi).',
      'Editar directamente el saldo de tu caja principal o cuenta.',
      'Consultar cuánto dinero real deberías tener en cada una.',
    ],
    steps: [
      'Para cambiar el dinero que tienes en la caja, pulsa "Editar" en la cuenta.',
      'Escribe el valor correcto y pulsa "Guardar".',
      'Para agregar otro banco o billetera, pulsa "Nueva cuenta" y completa su nombre y saldo.',
    ],
    tip: 'Es buena costumbre revisar que el saldo de la caja aquí coincida con los billetes que tienes físicamente.',
  },
  income: {
    summary: 'Lista todo el dinero que ha entrado a tu negocio, tanto por ventas como por abonos o entradas extra.',
    actions: [
      'Revisar cuánto entró en efectivo, banco o Nequi.',
      'Anotar ingresos adicionales que no sean venta de producto.',
    ],
    steps: [
      'Revisa la tabla para ver cada entrada de dinero y su fecha.',
      'Si entró un dinero extra (ejemplo: un servicio o aporte), pulsa para registrarlo.',
      'Elige la cuenta donde entró y guarda.',
    ],
    tip: 'Las ventas cobradas en el POS o desde Inventario ya aparecen aquí solas.',
  },
  costs: {
    summary: 'Muestra lo que te cuesta comprar mercancía o insumos para poder vender.',
    actions: [
      'Saber cuánto inviertes en mercancía.',
      'Registrar costos adicionales si no pasaron por Compras.',
    ],
    steps: [
      'Revisa los totales para ver cuánto estás gastando en mercancía.',
      'Si pagaste un insumo directo, pulsa "Registrar costo".',
      'Anota el valor y la cuenta de donde salió el dinero.',
    ],
    tip: 'Conocer tus costos te ayuda a poner buenos precios de venta y no perder dinero.',
  },
  receivables: {
    summary: 'Aquí anotas las ventas fiadas o el dinero que tus clientes todavía te deben.',
    actions: [
      'Ver quién te debe dinero, cuánto y para qué fecha.',
      'Anotar abonos cuando el cliente te pague una parte o todo.',
    ],
    steps: [
      'Busca el nombre del cliente en la lista de cuentas por cobrar.',
      'Cuando te entregue dinero, pulsa "Registrar abono".',
      'Escribe cuánto te pagó, en qué cuenta entra el dinero y pulsa "Guardar".',
    ],
    tip: 'Así nunca se te olvida cobrar un fiado y tu caja siempre queda exacta.',
  },
  payables: {
    summary: 'Aquí llevas el control del dinero que tú le debes a proveedores o por servicios pendientes.',
    actions: [
      'Ver tus deudas pendientes y sus fechas de vencimiento.',
      'Anotar cuando pagues una parte o la deuda completa.',
    ],
    steps: [
      'Revisa la lista de pagos pendientes para ver cuál vence más pronto.',
      'Cuando realices el pago, pulsa "Registrar abono".',
      'Anota el valor y de qué caja o banco salió el dinero.',
    ],
    tip: 'Revisar esta lista una vez por semana te ayuda a pagar a tiempo y evitar retrasos.',
  },
  equity: {
    summary: 'Te dice cuánto vale hoy tu negocio sumando tu dinero, tu mercancía y lo que te deben, menos lo que tú debes.',
    actions: [
      'Ver el valor real acumulado de tu empresa.',
      'Entender de forma sencilla qué tienes y qué debes.',
    ],
    steps: [
      'Mira las tarjetas de activos (lo que tienes a favor).',
      'Compara contra las deudas pendientes.',
      'El resultado final es el patrimonio actual de tu negocio.',
    ],
    tip: 'Mantener actualizados los precios y existencias hace este cálculo mucho más exacto.',
  },
  cash_flow: {
    summary: 'Muestra si entró más dinero del que salió (saldo positivo) o si salió más del que entró (saldo negativo).',
    actions: [
      'Ver el movimiento real del dinero en el tiempo.',
      'Anticipar si te falta efectivo para cubrir gastos próximos.',
    ],
    steps: [
      'Mira la diferencia entre "Entradas" y "Salidas".',
      'Si las salidas son mayores, revisa abajo en qué se fue el dinero.',
      'Puedes filtrar por sucursal en la parte superior.',
    ],
    tip: 'Un flujo positivo constante significa que tu negocio tiene buena salud.',
  },
  customers: {
    summary: 'Tu directorio de clientes con sus datos, cuánto te han comprado y sus puntos de fidelización para premiarlos.',
    actions: [
      'Guardar nombre, teléfono, correo y cumpleaños de tus clientes.',
      'Ver qué clientes compran más seguido y cuánto han gastado.',
      'Sumar o canjear puntos de premio.',
    ],
    steps: [
      'Pulsa "Nuevo cliente" para agregar los datos de una persona.',
      'Cuando hagas una venta, elige ese cliente para que sume compras y puntos.',
      'Si deseas premiarlo, entra a su ficha y usa el botón para ajustar puntos.',
    ],
    tip: 'Atender bien a tus clientes frecuentes hace que vuelvan y te recomienden.',
  },
  branches: {
    summary: 'Aquí agregas o editas los diferentes locales, tiendas o bodegas de tu negocio.',
    actions: [
      'Crear una sede nueva con su dirección y encargado.',
      'Ver cuánto vende cada sucursal por separado.',
    ],
    steps: [
      'Pulsa "Nueva sucursal" si abriste otro punto de venta.',
      'Escribe el nombre, dirección y teléfono del local.',
      'Guarda y podrás elegir esa sucursal en la lista de arriba.',
    ],
    tip: 'Si solo tienes un negocio o local, déjalo con una sola sede.',
  },
  users: {
    summary: 'Sirve para crear perfiles para las personas que trabajan contigo y elegir qué pueden ver o hacer en el programa.',
    actions: [
      'Crear cuentas internas (Vendedor, Administrador, Inventario, etc.).',
      'Proteger información privada como costos o ganancias.',
    ],
    steps: [
      'Pulsa "Nuevo usuario".',
      'Escribe el nombre y elige su rol (por ejemplo, "Vendedor").',
      'Revisa qué permisos quedan marcados y pulsa "Guardar".',
    ],
    tip: 'Así un vendedor puede cobrar sin cambiar los precios ni borrar el historial.',
  },
  employees: {
    summary: 'Lista de tus trabajadores con su sueldo y registro de los pagos o ayudas que les das.',
    actions: [
      'Guardar datos básicos de cada empleado.',
      'Anotar pagos de sueldo, bonos o transporte descontando de caja o banco.',
    ],
    steps: [
      'Pulsa "Nuevo empleado" y anota su nombre, cargo y sueldo.',
      'Cuando le pagues, registra el gasto o pago indicando la fecha y la cuenta.',
      'Así queda anotado el dinero que salió para el personal.',
    ],
    tip: 'Llevar todo registrado aquí evita confusiones con adelantos o quincenas.',
  },
  reports: {
    summary: 'Aquí puedes descargar hojas con el resumen de tus ventas, productos, gastos o clientes para guardarlas o imprimirlas.',
    actions: [
      'Elegir qué tipo de reporte quieres ver.',
      'Descargar el archivo para abrirlo en Excel o imprimir en PDF.',
    ],
    steps: [
      'Selecciona el tipo de informe que necesitas (por ejemplo, Ventas o Inventario).',
      'Revisa los números en pantalla.',
      'Pulsa el botón "Excel", "CSV" o "Imprimir / PDF" para guardarlo.',
    ],
    tip: 'Es muy útil descargar un informe al final de cada mes para tener tu archivo.',
  },
  statistics: {
    summary: 'Convierte tus números en gráficas fáciles de entender para ver qué productos se venden más y cuáles son tus mejores días.',
    actions: [
      'Ver barras y gráficos de tus ventas y gastos.',
      'Descubrir qué categoría te deja más dinero.',
    ],
    steps: [
      'Mira las gráficas para ver las barras más altas (lo que más se vende).',
      'Cambia la sucursal arriba si quieres ver un solo local.',
      'Usa esta información para decidir qué mercancía volver a pedir.',
    ],
    tip: 'No necesitas hacer cuentas: las gráficas te resumen todo de un vistazo.',
  },
  business_intelligence: {
    summary: 'Analiza automáticamente los datos de tu negocio para decirte qué va bien y en qué podrías mejorar.',
    actions: [
      'Ver la calificación general de salud de tu negocio (de 0 a 100).',
      'Leer consejos claros basados en tus ventas y gastos reales.',
    ],
    steps: [
      'Observa el puntaje principal de salud del negocio.',
      'Lee los avisos u oportunidades que aparecen abajo.',
      'Si quieres actuar sobre alguno, pulsa el botón para ir directo a esa sección.',
    ],
    tip: 'Mientras más vendas y registres tus gastos, más acertados serán estos consejos.',
  },
  sales_prediction: {
    summary: 'Usa tus ventas pasadas para calcular cuánto podrías vender próximamente y qué productos podrían acabarse pronto.',
    actions: [
      'Ver una estimación de ventas para los próximos días o meses.',
      'Saber qué productos deberías surtir pronto.',
    ],
    steps: [
      'Elige el período que quieres proyectar (ejemplo: 30 días).',
      'Revisa el monto estimado de ventas.',
      'Mira la lista de productos que necesitan reposición para no quedarte sin mercancía.',
    ],
    tip: 'Es una guía aproximada; entre más días de ventas tengas guardados, mejor calcula.',
  },
  business_simulator: {
    summary: 'Es una calculadora de prueba donde puedes jugar con precios y gastos para ver qué pasaría, SIN cambiar ni dañar tus datos reales.',
    actions: [
      'Probar cuánto ganarías si subes o bajas un precio.',
      'Simular cómo te iría si recortas un gasto.',
    ],
    steps: [
      'Elige un escenario o escribe los cambios que quieres probar.',
      'Observa cómo cambia la ganancia estimada en pantalla.',
      'Si te gusta el resultado, puedes guardar la prueba para mirarla después.',
    ],
    tip: 'Puedes experimentar con tranquilidad: nada de lo que muevas aquí afecta tu caja ni tu inventario real.',
  },
  analysis_ai: {
    summary: 'Te ayuda a calcular cuánto ganarías con un producto nuevo antes de comprarlo (en 1 día, 1 semana, 1 mes o 1 año) y hacerle preguntas al asesor.',
    actions: [
      'Calcular ganancia de un producto nuevo antes de invertir.',
      'Hacer preguntas sencillas sobre tu negocio.',
    ],
    steps: [
      'Elige "Evaluador de producto" para poner a cuánto comprarías y venderías algo.',
      'Escribe cuántas unidades crees vender por día y mira tu ganancia.',
      'Si tienes dudas, pasa a "Chat IA" y escribe tu pregunta en tus propias palabras.',
    ],
    tip: 'Para que el chat responda en tu sitio publicado, debe estar configurada la clave de IA en Render.',
  },
  ai: {
    summary: 'Es un chat donde puedes escribir preguntas normales sobre tu negocio (por ejemplo: "¿Cuánto vendí este mes?") y te responde con tus números.',
    actions: [
      'Preguntar por ventas, gastos, productos o ganancias.',
      'Pedir consejos sencillos para vender más.',
    ],
    steps: [
      'Toca el cuadro de texto en la parte de abajo.',
      'Escribe tu pregunta como si le hablaras a un contador o amigo.',
      'Pulsa "Enviar" y lee la respuesta.',
    ],
    tip: 'También puedes tocar alguna de las preguntas sugeridas para no tener que escribir.',
  },
  integrations: {
    summary: 'Sirve para conectar tu aplicación con una tienda virtual externa y que los pedidos entren solos.',
    actions: [
      'Agregar la dirección de tu tienda en línea.',
      'Ver el registro de conexiones realizadas.',
    ],
    steps: [
      'Si un técnico te dio un enlace de tienda, pulsa para agregarlo.',
      'Copia el código de seguridad si te lo piden.',
      'Revisa abajo si los pedidos llegaron bien.',
    ],
    tip: 'Si vendes únicamente en persona o por WhatsApp, no necesitas configurar nada aquí.',
  },
  settings: {
    summary: 'Aquí cambias los datos de tu negocio (nombre, teléfono, dirección, logo), creas otras empresas o descargas copias de seguridad.',
    actions: [
      'Editar el nombre, teléfono, moneda y logo de tu empresa.',
      'Descargar un archivo de respaldo de seguridad.',
      'Cambiar entre varias empresas si tienes más de una.',
    ],
    steps: [
      'Cambia los datos que necesites en el formulario de tu empresa.',
      'Si tienes el logo de tu negocio, súbelo para que salga en tus recibos.',
      'Pulsa "Guardar cambios". Tus datos se guardan automáticamente en la nube.',
    ],
    tip: 'Aunque ahora tienes base de datos en la nube, guardar una copia extra en tu computador nunca está de más.',
  },
  qr_surveys: {
    summary: 'Crea un código QR que tus clientes pueden escanear con su celular para calificar tu atención y dejarte comentarios.',
    actions: [
      'Descargar o imprimir un código QR para poner en el mostrador.',
      'Ver las estrellas y opiniones que dejaron tus clientes.',
      'Imprimir un reporte con las calificaciones.',
    ],
    steps: [
      'Elige tu sucursal si tienes varias.',
      'Pulsa para imprimir o descargar el código QR y pégalo donde los clientes lo vean.',
      'Revisa aquí las opiniones que van llegando para mejorar tu servicio.',
    ],
    tip: 'También puedes incluir el QR al final de los recibos POS 58.',
  },
  audit_backups: {
    summary: 'Guarda un registro de quién hizo cada movimiento en el programa y te permite hacer copias de seguridad para restaurar si hace falta.',
    actions: [
      'Revisar qué persona creó, editó o borró algo y a qué hora.',
      'Crear una copia de seguridad manual con un solo botón.',
      'Descargar un archivo JSON de respaldo.',
    ],
    steps: [
      'Para ver quién hizo un cambio, usa los filtros por fecha o módulo.',
      'Para crear un respaldo, pulsa el botón de "Crear respaldo".',
      'Antes de restaurar cualquier copia, el sistema te pedirá confirmar dos veces para evitar accidentes.',
    ],
    tip: 'Con tu cuenta de Google conectada, todos tus cambios ya se guardan en la nube automáticamente.',
  },
  branch_comparison: {
    summary: 'Si tienes dos o más locales, aquí puedes ponerlos lado a lado para ver cuál vende más y cuál gasta menos.',
    actions: [
      'Comparar ventas, gastos y ganancias entre sedes.',
      'Ver el ranking de tus mejores sucursales.',
    ],
    steps: [
      'Elige las fechas que quieres comparar.',
      'Revisa la tabla de resultados por cada sede.',
      'Identifica qué productos se mueven más en cada local.',
    ],
    tip: 'Si solo manejas una tienda, esta pantalla mostrará solo los datos de esa sede.',
  },
  automations: {
    summary: 'Permite crear avisos automáticos para que el programa te alerte cuando pase algo importante (como stock bajo o gastos muy altos).',
    actions: [
      'Encender o apagar alertas automáticas.',
      'Revisar qué avisos se han disparado recientemente.',
    ],
    steps: [
      'Elige o crea una regla (por ejemplo: "Avisar si un producto tiene menos de 5 unidades").',
      'Enciéndela con el interruptor.',
      'Pulsa "Ejecutar revisión" para comprobar si hay alertas hoy.',
    ],
    tip: 'Puedes empezar dejando solo la alerta de inventario bajo activada.',
  },
  profitability: {
    summary: 'Te muestra exactamente cuánto dinero te deja de ganancia cada producto después de restar lo que te cuesta.',
    actions: [
      'Ver qué productos te dejan más ganancia por unidad.',
      'Detectar productos que te están dejando muy poca ganancia.',
    ],
    steps: [
      'Revisa la columna de "Margen" y "Ganancia".',
      'Si un producto tiene un costo extra (como empaque o envío), puedes anotarlo aquí.',
      'Enfócate en impulsar los productos que te dejan mayor ganancia.',
    ],
    tip: 'Un producto que se vende mucho no siempre es el que deja más ganancia.',
  },
  budgets: {
    summary: 'Te ayuda a poner un tope máximo de gastos cada mes y una meta de cuánto esperas vender.',
    actions: [
      'Crear un presupuesto mensual de ingresos y gastos.',
      'Recibir una alerta visual si te estás acercando al límite.',
    ],
    steps: [
      'Pulsa para crear un presupuesto del mes.',
      'Escribe cuánto planeas gastar máximo y cuánto esperas vender.',
      'Revisa la barra de progreso durante el mes para no pasarte.',
    ],
    tip: 'Revisar tu presupuesto a mitad de mes te da tiempo de ajustar gastos.',
  },
  staff_performance: {
    summary: 'Muestra cuánto ha vendido cada trabajador o vendedor para saber quién está cumpliendo mejor sus metas.',
    actions: [
      'Ver cuántas ventas y cuánto dinero hizo cada empleado.',
      'Comparar el trabajo por período o sucursal.',
    ],
    steps: [
      'Elige el período de fechas que quieres revisar.',
      'Mira la tabla con los resultados de cada empleado.',
      'Usa estos datos para felicitar o apoyar a tu equipo.',
    ],
    tip: 'Solo las personas con permiso pueden ver los resultados privados de todo el equipo.',
  },
  tasks: {
    summary: 'Es una lista de pendientes para organizar qué hay que hacer en el negocio, quién se encarga y para cuándo debe estar listo.',
    actions: [
      'Anotar tareas importantes del día o la semana.',
      'Marcar tareas como "En proceso" o "Completada".',
    ],
    steps: [
      'Pulsa "Nueva tarea" y escribe qué hay que hacer (ejemplo: "Hacer pedido de leche").',
      'Elige el responsable y la fecha límite.',
      'Cuando se termine, cambia el estado a "Completada".',
    ],
    tip: 'Es ideal para no olvidar pagos, pedidos o mantenimientos.',
  },
  crm: {
    summary: 'Sirve para anotar posibles clientes interesados y no olvidar llamarlos o escribirles para cerrar la venta.',
    actions: [
      'Anotar personas interesadas en tus productos o servicios.',
      'Mover cada oportunidad según avance (nuevo, en contacto, ganado).',
      'Convertir a un interesado en cliente real con un clic.',
    ],
    steps: [
      'Pulsa para agregar un nuevo prospecto con su teléfono.',
      'Escribe una nota de qué producto le interesa.',
      'Cuando te compre, conviértelo en cliente oficial.',
    ],
    tip: 'Llevar nota de los interesados te ayuda a no perder ventas por olvido.',
  },
  quotations: {
    summary: 'Crea presupuestos o cotizaciones formales para entregarle a un cliente antes de que te compre.',
    actions: [
      'Hacer una cotización con productos, cantidades y precios.',
      'Imprimir o descargar en PDF.',
      'Convertirla en venta real si el cliente la acepta.',
    ],
    steps: [
      'Pulsa "Nueva cotización" y elige el cliente.',
      'Agrega los productos que cotizaste.',
      'Imprímela o descárgala para enviársela.',
      'Si el cliente dice que sí, pulsa "Convertir a venta".',
    ],
    tip: 'Al hacer una cotización NO se descuenta tu inventario hasta que se vuelva venta.',
  },
  financial_calendar: {
    summary: 'Es un calendario sencillo para ver qué cobros, pagos o compras tienes pendientes cada día del mes.',
    actions: [
      'Ver tus compromisos organizados por día, semana o mes.',
      'Anotar recordatorios de pagos importantes.',
    ],
    steps: [
      'Mira las fechas marcadas en el calendario.',
      'Pulsa para agregar un recordatorio nuevo (ejemplo: "Pagar arriendo").',
      'Cuando ya lo cumplas, márcalo como completado.',
    ],
    tip: 'Así evitas olvidar fechas de pago importantes.',
  },
  business_goals: {
    summary: 'Aquí escribes tus metas (por ejemplo: "Vender $2.000.000 este mes") y el programa te muestra qué tanto te falta para lograrlo.',
    actions: [
      'Crear metas de ventas, ingresos o ganancias.',
      'Ver con una barra cuánto llevas avanzado.',
    ],
    steps: [
      'Pulsa "Nueva meta".',
      'Escribe el nombre, el valor que quieres alcanzar y las fechas.',
      'Vuelve aquí cada semana para ver cómo va creciendo la barra.',
    ],
    tip: 'Poner metas pequeñas y reales motiva mucho a seguir creciendo.',
  },
};
