import { useEffect, useState, type FormEvent } from "react";
import { reservationMenuDraft, reservationMenuInput } from "../../lib/reservationMenu";
import { submissionIdentity, completeSubmission } from "../../lib/submission";
import { supabase } from "../../lib/supabase";
import { todayInBogota } from "../../services/dailyMenuService";
import ReservationMenuFields from "./ReservationMenuFields";

export default function CreateReservationForm({ onCreated, reservationId, customerName, customerPhone, reservationDate, reservationTime }: { onCreated: (id: string) => void; reservationId?: string; customerName?: string; customerPhone?: string; reservationDate?: string | null; reservationTime?: string | null }) {
  const today = todayInBogota();
  const deadline = new Date(`${today}T00:00:00Z`);
  deadline.setUTCDate(deadline.getUTCDate() + 90);
  const [date, setDate] = useState(reservationDate ?? "");
  const [people, setPeople] = useState("2");
  const [space, setSpace] = useState("mesas");
  const [time, setTime] = useState(reservationTime?.slice(0, 5) ?? "");
  const [availability, setAvailability] = useState<{ key: string; times: string[]; failed: boolean }>();
  const [withMenu, setWithMenu] = useState(true);
  const [draft, setDraft] = useState(() => reservationMenuDraft({
    title: "Menú de la reserva",
    note: "Los almuerzos vienen acompañados de arroz, patacones, ensalada y limonada.",
    accepting: true,
    options: [
      ...["Sancocho de bagre", "Caldo de res"].map(name => ({ name, price: null, group: "sopa" as const })),
      { name: "Fruta picada", price: null, group: "sopa" },
      ...["Chuleta de pollo", "Filete de pollo", "Filete de res", "Filete de cerdo"].map(name => ({ name, price: null, group: "plato" as const })),
      { name: "Cerveza Club, Póker, Águila o Costeña", price: 5000, group: "adicional" },
      { name: "Cóctel de viche", price: 25000, group: "adicional" },
    ],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [slotRefresh, setSlotRefresh] = useState(0);
  const slotKey = `${date}:${people}:${space}:${slotRefresh}`;
  const validDateAndParty = Boolean(date && Number.isInteger(Number(people)) && Number(people) >= 2 && Number(people) <= 500);
  const currentSlots = availability?.key === slotKey ? availability : undefined;

  useEffect(() => {
    if (!validDateAndParty) return;
    const controller = new AbortController();
    const load = async () => {
      const response = await supabase?.rpc("get_reservation_slots", {
        p_from: date, p_to: date, p_people: Number(people), p_space: space,
      }).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      setAvailability({
        key: slotKey,
        times: response?.data?.map((item: { slot: string }) => item.slot) ?? [],
        failed: !response || Boolean(response.error),
      });
    };
    void load();
    return () => controller.abort();
  }, [date, people, space, slotKey, validDateAndParty]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving || (reservationId && !currentSlots?.times.includes(time))) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").replace(/\D/g, "");
    const menu = withMenu ? reservationMenuInput(draft) : null;
    if ((name && name.length < 2) || (phone && (phone.length < 7 || phone.length > 15))) {
      setError("Escribe un nombre y un número de celular válidos.");
      return;
    }
    if (withMenu && !menu) {
      setError("Revisa el título, las opciones y sus precios.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const reservation = { name, phone, date, time, people: Number(people), space, notes: String(form.get("notes") ?? "").trim() };
      if (reservationId) {
        const { error: updateError } = await supabase.rpc("complete_admin_reservation", { p_id: reservationId, p_data: reservation });
        if (updateError) { setError(updateError.message); return; }
        onCreated(reservationId);
        return;
      }
      const { requestId } = submissionIdentity("admin-reservation", { reservation, menu });
      const { data, error: requestError } = await supabase.rpc("create_admin_reservation", {
        p_reservation: { ...reservation, requestId }, p_menu: menu,
      });
      if (requestError) {
        setError(requestError.message);
        if (requestError.message.includes("ya no está disponible")) {
          setTime("");
          setSlotRefresh(value => value + 1);
        }
        return;
      }
      completeSubmission("admin-reservation");
      onCreated(data as string);
    } catch {
      setError("No pudimos guardar la reserva. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="reservation-settings">
      <h2 className="text-base font-semibold">{reservationId ? "Completar reserva" : "Nueva reserva"}</h2>
      <form onSubmit={submit} className="reservation-settings-form">
        <fieldset disabled={saving} className="grid gap-3">
          <label>Nombre de quien reserva (opcional)<input name="name" minLength={2} maxLength={120} placeholder="Cliente general" defaultValue={customerName === "Cliente general" ? "" : customerName} /></label>
          <label>Celular de contacto (opcional)<input name="phone" type="tel" maxLength={20} defaultValue={customerPhone} /></label>
          {reservationId && <>
          <div className="reservation-fields">
            <label>Personas<input type="number" min={2} max={500} required value={people} onChange={event => { setPeople(event.target.value); setTime(""); }} /></label>
            <label>Espacio<select className="mt-1 block w-full border border-[#d9c6ad] p-[.4rem]" value={space} onChange={event => { setSpace(event.target.value); setTime(""); }}><option value="mesas">Mesas</option><option value="lugar_completo">Todo el lugar</option></select></label>
          </div>
          <div className="reservation-fields">
            <label>Fecha<input type="date" required min={today} max={deadline.toISOString().slice(0, 10)} value={date} onChange={event => { setDate(event.target.value); setTime(""); }} /></label>
            <label>Hora<select className="mt-1 block w-full border border-[#d9c6ad] p-[.4rem]" required value={time} disabled={!currentSlots?.times.length} onChange={event => setTime(event.target.value)}><option value="">Elegir hora</option>{currentSlots?.times.map(slot => <option key={slot}>{slot}</option>)}</select></label>
          </div>
          {validDateAndParty && <p role="status">{!currentSlots ? "Buscando horarios…" : currentSlots.failed ? "No pudimos consultar los horarios." : !currentSlots.times.length ? "No hay horarios disponibles para esta fecha y grupo." : ""}</p>}
          {currentSlots?.failed && <button type="button" className="justify-self-start text-sm underline" onClick={() => setSlotRefresh(value => value + 1)}>Consultar de nuevo</button>}
          </>}
          {!reservationId && <>
          <label>Notas (opcional)<textarea name="notes" rows={2} maxLength={500} className="mt-1 block w-full border border-[#d9c6ad] p-2" /></label>
          <label><input type="checkbox" checked={withMenu} onChange={event => setWithMenu(event.target.checked)} /> Crear menú para invitados</label>
          {withMenu && <ReservationMenuFields draft={draft} onChange={setDraft} />}
          </>}
        </fieldset>
        <p>La reserva queda pendiente hasta que la confirmes.</p>
        {error && <p role="alert" className="!text-red-800">{error}</p>}
        <button type="submit" className="inventory-submit justify-self-start" disabled={saving || Boolean(reservationId && !currentSlots?.times.includes(time))}>
          {saving ? "Guardando…" : reservationId ? "Guardar datos" : withMenu ? "Crear reserva y publicar menú" : "Crear reserva"}
        </button>
      </form>
    </section>
  );
}
