import {
  BarChart3, Boxes, CalendarDays, ClipboardList, Gift, House, Landmark,
  Package, PartyPopper, PlusCircle, Tag, Users, Utensils, UtensilsCrossed,
  Wine, Cake, Music2, type LucideIcon,
} from 'lucide-react';

const pages = {
  inicio: {
    label: 'Inicio', icon: House, description: 'Encuentra los módulos de La Tuba por tarea.',
  },
  pedidos: {
    label: 'Pedidos', icon: ClipboardList, description: 'Busca pedidos y haz seguimiento a su estado.',
  },
  'registrar-venta': {
    label: 'Registrar venta', icon: PlusCircle, description: 'Toma pedidos de mesa, para llevar o a domicilio.',
  },
  mesas: {
    label: 'Mesas y caja', icon: UtensilsCrossed, description: 'Revisa las cuentas abiertas y sus saldos.',
  },
  reservas: {
    label: 'Reservas', icon: CalendarDays, description: 'Confirma solicitudes y asigna mesas.',
  },
  breb: {
    label: 'Avisos Bre-B', icon: Landmark, description: 'Consulta los avisos de transferencias recibidas.',
  },
  musica: {
    label: 'Canciones pedidas', icon: Music2, description: 'Consulta las canciones solicitadas desde el sitio.',
  },
  'menu-dia': {
    label: 'Menú del día', icon: Utensils, description: 'Programa el menú, los especiales y su publicación.',
  },
  'carta-bebidas': {
    label: 'Carta y bebidas', icon: Wine, description: 'Edita platos y bebidas de la carta.',
  },
  productos: {
    label: 'Productos', icon: Package, description: 'Gestiona los demás productos del catálogo.',
  },
  inventario: {
    label: 'Inventario', icon: Boxes, description: 'Controla insumos, existencias y movimientos.',
  },
  promociones: {
    label: 'Promociones y cupones', icon: Tag, description: 'Configura descuentos y vigencias.',
  },
  bonos: {
    label: 'Bonos de regalo', icon: Gift, description: 'Registra bonos y consulta sus saldos.',
  },
  clientes: {
    label: 'Clientes', icon: Users, description: 'Busca contactos y consulta su historial.',
  },
  cumpleanos: {
    label: 'Cumpleaños', icon: Cake, description: 'Consulta las fechas registradas de tus clientes.',
  },
  experiencia: {
    label: 'Eventos y reseñas', icon: PartyPopper, description: 'Publica eventos y revisa las reseñas recibidas.',
  },
  personal: {
    label: 'Personal y turnos', icon: Users, description: 'Administra perfiles, accesos y turnos del equipo.',
  },
  estadisticas: {
    label: 'Estadísticas', icon: BarChart3, description: 'Consulta pedidos, productos y cobros por periodo.',
  },
} satisfies Record<string, { label: string; icon: LucideIcon; description: string }>;

type MainSection = keyof typeof pages;
export type AdminSection = MainSection | 'pedidos-menu' | 'pedidos-carta' | 'pedidos-bebidas' | 'categorias';

export const adminPages = pages;

export const adminGroups: { label: string; sections: MainSection[] }[] = [
  { label: 'Operación', sections: ['registrar-venta', 'pedidos', 'mesas', 'reservas', 'breb', 'musica'] },
  { label: 'Carta e inventario', sections: ['menu-dia', 'carta-bebidas', 'productos', 'inventario'] },
  { label: 'Clientes y difusión', sections: ['clientes', 'cumpleanos', 'promociones', 'bonos', 'experiencia'] },
  { label: 'Gestión interna', sections: ['personal', 'estadisticas'] },
];

export const orderSections = [
  { id: 'pedidos', label: 'Todos', title: 'Pedidos' },
  { id: 'pedidos-menu', label: 'Menú del día', title: 'Pedidos de menú del día' },
  { id: 'pedidos-carta', label: 'Nuestra carta', title: 'Pedidos de carta' },
  { id: 'pedidos-bebidas', label: 'Bebidas', title: 'Pedidos de bebidas' },
] as const;

export function getAdminSection(value: string | null): AdminSection {
  if (value && Object.hasOwn(pages, value)) return value as MainSection;
  return orderSections.find(section => section.id === value)?.id ?? 'inicio';
}

export function adminSectionHref(section: AdminSection) {
  return section === 'inicio' ? '/admin' : `/admin?seccion=${section}`;
}

export function getAdminHeading(section: AdminSection) {
  const order = orderSections.find(item => item.id === section);
  const root = section === 'pedidos-menu' || section === 'pedidos-carta' || section === 'pedidos-bebidas'
    ? 'pedidos' : section === 'categorias' ? 'productos' : section;
  return {
    section: root,
    title: order?.title ?? pages[root].label,
    group: adminGroups.find(group => group.sections.includes(root))?.label,
  };
}
