import { useId } from "react";
import { MAX_MENU_OPTIONS, MAX_MENU_PRICE, reservationMenuOptionDraft, type ReservationMenuDraft } from "../../lib/reservationMenu";

export default function ReservationMenuFields({ draft, onChange }: {
  draft: ReservationMenuDraft;
  onChange: (draft: ReservationMenuDraft) => void;
}) {
  const priceHelp = useId();

  function changeOption(id: string, update: Partial<Pick<ReservationMenuDraft["options"][number], "name" | "price" | "group">>) {
    onChange({ ...draft, options: draft.options.map(option => option.id === id ? { ...option, ...update } : option) });
  }

  return (
    <fieldset className="space-y-3">
      <legend>Menú para invitados</legend>
      <label>
        Título público
        <input required maxLength={120} value={draft.title} onChange={event => onChange({ ...draft, title: event.target.value })} />
      </label>
      <label>Nota para invitados<textarea rows={2} maxLength={500} className="mt-1 block w-full border border-[#d9c6ad] p-2" value={draft.note} onChange={event => onChange({ ...draft, note: event.target.value })} /></label>
      <p id={priceHelp}>Deja el precio vacío para mostrar la opción sin precio.</p>
      {draft.options.map((option, index) => (
        <div key={option.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)] items-end gap-2 border-b border-[#dfcdb4] pb-2">
          <label>
            Opción {index + 1}
            <input required maxLength={120} placeholder="Ej. Pollo a la parrilla" value={option.name} onChange={event => changeOption(option.id, { name: event.target.value })} />
          </label>
          <label>
            Precio en COP
            <input type="number" min={0} max={MAX_MENU_PRICE} step={1} aria-describedby={priceHelp} value={option.price} onChange={event => changeOption(option.id, { price: event.target.value })} />
          </label>
          <label className="col-span-2">Grupo<select className="mt-1 block w-full border border-[#d9c6ad] p-2" value={option.group} onChange={event => changeOption(option.id, { group: event.target.value as ReservationMenuDraft["options"][number]["group"] })}>
            <option value="opcion">Opción única</option><option value="sopa">Sopa, caldo o fruta</option><option value="plato">Plato fuerte</option><option value="incluido">Incluido</option><option value="adicional">Adicional opcional</option>
          </select></label>
          {draft.options.length > 1 && (
            <button type="button" className="col-span-2 justify-self-end px-1 py-2 text-xs font-semibold text-[#793713] underline" onClick={() => onChange({ ...draft, options: draft.options.filter(item => item.id !== option.id) })}>
              Quitar opción {index + 1}
            </button>
          )}
        </div>
      ))}
      <button type="button" className="border border-[#b99568] px-3 py-2 text-xs font-semibold text-[#793713]" disabled={draft.options.length >= MAX_MENU_OPTIONS} onClick={() => onChange({ ...draft, options: [...draft.options, reservationMenuOptionDraft()] })}>
        Agregar opción
      </button>
    </fieldset>
  );
}
