import { useEffect, useState, type FormEvent } from "react";
import { cop } from "../../lib/format";
import { RESERVATION_MENU_PATH, reservationMenuDraft, reservationMenuInput, type ReservationMenu, type ReservationMenuDraft } from "../../lib/reservationMenu";
import { supabase } from "../../lib/supabase";
import ReservationMenuFields from "./ReservationMenuFields";

type GuestChoice = { request_id: string; guest_name: string; guest_phone: string | null; option_name: string; option_price: number | null; selections: { options: { name: string; price: number | null }[] } | null };

export default function ReservationMenuAdmin({ reservationId, cancelled }: { reservationId: string; cancelled: boolean }) {
  const [menu, setMenu] = useState<ReservationMenu | null | undefined>(undefined);
  const [draft, setDraft] = useState<ReservationMenuDraft | null>(null);
  const [choices, setChoices] = useState<GuestChoice[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [choicesError, setChoicesError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const token = menu?.token;
  const link = token ? new URL(`${RESERVATION_MENU_PATH}/${token}`, window.location.origin).href : "";

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const response = await supabase?.from("reservation_menus").select("token,version,title,note,options,accepting")
        .eq("reservation_id", reservationId).abortSignal(controller.signal).maybeSingle();
      if (controller.signal.aborted) return;
      setLoadError(!response || Boolean(response.error));
      if (response && !response.error) setMenu(response.data as ReservationMenu | null);
    };
    void load();
    return () => controller.abort();
  }, [reservationId, refresh]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const load = async () => {
      const response = await supabase?.from("reservation_menu_choices").select("request_id,guest_name,guest_phone,option_name,option_price,selections")
        .eq("reservation_id", reservationId).order("created_at").order("request_id").abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      setChoicesError(!response || Boolean(response.error));
      if (response && !response.error) setChoices(response.data);
    };
    void load();
    const interval = window.setInterval(() => void load(), 15_000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [reservationId, token]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !draft || saving) return;
    const input = reservationMenuInput(draft);
    if (!input) {
      setSaveError("Revisa el título, las opciones y sus precios.");
      return;
    }

    setSaving(true);
    setMessage("");
    setSaveError("");
    try {
      const { data, error } = await supabase.rpc("save_reservation_menu", {
        p_reservation_id: reservationId, p_menu: input, p_expected_version: menu?.version ?? null,
      }).single();
      if (error) {
        setSaveError(error.message);
        return;
      }
      setMenu(data as ReservationMenu);
      setDraft(null);
      setMessage("Menú guardado.");
    } catch {
      setSaveError("No pudimos guardar el menú. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopyMessage("Enlace copiado.");
    } catch {
      setCopyMessage("Selecciona el enlace y cópialo manualmente.");
    }
  }

  return (
    <section className="mt-5 border-t border-[#d9c6ad] pt-2">
      <h3>Menú y elecciones de invitados</h3>
      {loadError && (
        <p role="alert">No pudimos cargar el menú. <button type="button" className="font-semibold underline" onClick={() => setRefresh(value => value + 1)}>Reintentar</button></p>
      )}
      {menu === undefined && !loadError && <p role="status">Cargando menú…</p>}
      {menu && (
        <>
          <p>{menu.title} · {cancelled ? "Reserva cancelada" : menu.accepting ? "Recibiendo elecciones" : "Elecciones cerradas"}</p>
          {menu.accepting && !cancelled && (
            <div className="reservation-settings-form">
              <label>Enlace para invitados<input readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>
              <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[#793713]">
                <button type="button" className="border border-[#b99568] px-3 py-2" onClick={() => void copyLink()}>Copiar enlace</button>
                <a href={link} target="_blank" rel="noreferrer" className="underline">Abrir menú</a>
              </div>
              {copyMessage && <p role="status">{copyMessage}</p>}
            </div>
          )}
        </>
      )}
      {menu !== undefined && !draft && !cancelled && (
        <button type="button" className="inventory-submit" onClick={() => { setDraft(reservationMenuDraft(menu ?? undefined)); setMessage(""); }}>
          {menu ? "Editar menú" : "Crear menú"}
        </button>
      )}
      {draft && !cancelled && (
        <form className="reservation-settings-form" onSubmit={save}>
          <fieldset disabled={saving} className="grid gap-3">
            <ReservationMenuFields draft={draft} onChange={setDraft} />
            <label><input type="checkbox" checked={draft.accepting} onChange={event => setDraft({ ...draft, accepting: event.target.checked })} /> Recibir elecciones por el enlace</label>
          </fieldset>
          {saveError && <p role="alert" className="!text-red-800">{saveError}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className="inventory-submit !mt-0" disabled={saving}>{saving ? "Guardando…" : "Guardar menú"}</button>
            <button type="button" className="py-2 text-sm underline" disabled={saving} onClick={() => { setDraft(null); setSaveError(""); setRefresh(value => value + 1); }}>Cancelar edición</button>
          </div>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {menu && (
        <div className="mt-4">
          <h4 className="text-sm font-semibold">Respuestas ({choices.length})</h4>
          {choicesError ? <p role="alert">No pudimos actualizar las respuestas.</p> : !choices.length && <p>Aún no hay elecciones.</p>}
          {choices.length > 0 && (
            <ul className="mt-2 divide-y divide-[#dfcdb4] border-y border-[#dfcdb4] text-sm">
              {choices.map(choice => (
                <li key={choice.request_id} className="grid grid-cols-2 gap-3 break-words py-2">
                  <span className="font-semibold">{choice.guest_name}{choice.guest_phone && <small className="block font-normal">{choice.guest_phone}</small>}</span>
                  <span>{choice.selections?.options ? choice.selections.options.map((option, index) => <span key={index} className="block">{option.name}{option.price !== null && ` · ${cop(option.price)}`}</span>) : <>{choice.option_name}{choice.option_price !== null && <small className="block">{cop(choice.option_price)}</small>}</>}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
