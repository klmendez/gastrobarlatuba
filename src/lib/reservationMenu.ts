export const RESERVATION_MENU_PATH = "/reservas/menu";
export const MAX_MENU_OPTIONS = 30;
export const MAX_MENU_PRICE = 2_147_483_647;

export type MenuGroup = "opcion" | "sopa" | "plato" | "incluido" | "adicional";
export type ReservationMenuOption = { name: string; price: number | null; group?: MenuGroup };
export type ReservationMenuInput = {
  title: string;
  note: string;
  options: ReservationMenuOption[];
  accepting: boolean;
};

export type ReservationMenu = ReservationMenuInput & { token: string; version: string };

export type PublicReservationMenu = Pick<ReservationMenu, "title" | "note" | "options" | "version"> & {
  reservation_date: string | null;
  reservation_time: string | null;
};

type OptionDraft = { id: string; name: string; price: string; group: MenuGroup };
export type ReservationMenuDraft = Omit<ReservationMenuInput, "options"> & { options: OptionDraft[] };

export function reservationMenuOptionDraft(name = "", price: number | null = null, group: MenuGroup = "opcion"): OptionDraft {
  return { id: crypto.randomUUID(), name, price: price == null ? "" : String(price), group };
}

export function reservationMenuDraft(menu?: ReservationMenuInput): ReservationMenuDraft {
  return {
    title: menu?.title ?? "Menú de la reserva",
    note: menu?.note ?? "",
    accepting: menu?.accepting ?? true,
    options: menu?.options.map(option => reservationMenuOptionDraft(option.name, option.price, option.group)) ?? [reservationMenuOptionDraft()],
  };
}

export function reservationMenuInput(draft: ReservationMenuDraft): ReservationMenuInput | null {
  const title = draft.title.trim();
  const options = draft.options.map(({ name, price, group }) => ({
    name: name.trim(),
    price: price === "" ? null : Number(price),
    group,
  }));
  if (!title || title.length > 120 || !options.length || options.length > MAX_MENU_OPTIONS || options.some(({ name, price }) => (
    !name || name.length > 120 || (price !== null && (!Number.isInteger(price) || price < 0 || price > MAX_MENU_PRICE))
  ))) return null;
  return { title, note: draft.note.trim(), options, accepting: draft.accepting };
}
