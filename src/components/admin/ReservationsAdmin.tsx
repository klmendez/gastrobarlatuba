import { useCallback, useEffect, useState } from "react";
import { cop } from "../../lib/format";
import { supabase } from "../../lib/supabase";
import { guideHint } from "../guideSession";
import CreateReservationForm from "./CreateReservationForm";
import ReservationMenuAdmin from "./ReservationMenuAdmin";
import ReservationSettings from "./ReservationSettings";

type Reservation = {
  id: string;
  customer_name: string;
  phone: string;
  reservation_date: string | null;
  reservation_time: string | null;
  party_size: number | null;
  space_type: string | null;
  requested_tables: number | null;
  decoration: string | null;
  decoration_price: number | null;
  occasion: string | null;
  allergies: string | null;
  notes: string | null;
  status: "pendiente" | "confirmada" | "cancelada";
  assigned_tables: number[];
};

function ReservationDetail({ reservation, onChange }: { reservation: Reservation; onChange: () => Promise<void> }) {
  const [tables, setTables] = useState(reservation.assigned_tables);
  const [status, setStatus] = useState(reservation.status);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const needsTables = reservation.space_type === "mesas";

  async function save() {
    if (!supabase || saving) return;
    if (status === "confirmada" && needsTables && tables.length !== reservation.requested_tables) {
      setMessage(`Selecciona ${reservation.requested_tables} mesa(s) para confirmar.`);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const { error } = await supabase.rpc("manage_reservation", {
        p_id: reservation.id, p_status: status, p_tables: needsTables ? tables : [],
      });
      if (error) setMessage(error.message);
      else {
        await onChange();
        setMessage("Reserva actualizada. Contacta a la persona para comunicarle la decisión.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>{reservation.customer_name}</h2>
      <p>{reservation.phone || "Sin celular"} · {reservation.reservation_date ? `${reservation.reservation_date} a las ${reservation.reservation_time?.slice(0, 5)}` : "Fecha y hora pendientes"}</p>
      <p>{reservation.party_size ? `${reservation.party_size} personas · ${needsTables ? `${reservation.requested_tables} mesa(s)` : "Todo el lugar"}` : "Personas y espacio pendientes"}</p>
      {(!reservation.reservation_date || !reservation.reservation_time || !reservation.party_size || !reservation.space_type) && reservation.status === "pendiente" && (completing
        ? <CreateReservationForm reservationId={reservation.id} customerName={reservation.customer_name} customerPhone={reservation.phone} reservationDate={reservation.reservation_date} reservationTime={reservation.reservation_time} onCreated={() => { setCompleting(false); void onChange(); }} />
        : <button type="button" className="inventory-submit" onClick={() => setCompleting(true)}>Completar datos de la reserva</button>)}
      <p>Decoración: {reservation.decoration || "No solicitada"}{reservation.decoration_price ? ` · ${cop(reservation.decoration_price)}` : ""}</p>
      {reservation.occasion && <p>Ocasión: {reservation.occasion}</p>}
      {reservation.allergies && <p>Alergias o restricciones: {reservation.allergies}</p>}
      {reservation.notes && <p>Otros: {reservation.notes}</p>}
      {needsTables && (
        <>
          <h3>Asignar mesas</h3>
          <p>Las mesas se pueden mover.</p>
          <div className="reservation-map">
            {[1, 4, 5, 2, 7, 6, 3].map(table => (
              <button key={table} type="button" {...guideHint("Marca las mesas que vas a asignar a esta reserva.", 1, "asignar-mesa")} aria-pressed={tables.includes(table)} className={tables.includes(table) ? "selected" : ""} onClick={() => setTables(current => current.includes(table) ? current.filter(item => item !== table) : [...current, table])}>
                Mesa {table}
              </button>
            ))}
          </div>
        </>
      )}
      <label className="reservation-admin-status">
        Estado
        <select value={status} {...guideHint("Confirma, deja pendiente o cancela la reserva.", 2)} onChange={event => setStatus(event.target.value as Reservation["status"])}>
          <option value="pendiente">Pendiente</option>
          <option value="confirmada">Confirmada</option>
          <option value="cancelada">Cancelada</option>
        </select>
      </label>
      {needsTables && <p>Revisa la asignación de mesas antes de confirmar.</p>}
      <button type="button" className="inventory-submit" {...guideHint("Guarda el estado y las mesas asignadas.", 3)} disabled={saving} onClick={() => void save()}>
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
      {message && <p role="status">{message}</p>}
      <ReservationMenuAdmin reservationId={reservation.id} cancelled={reservation.status === "cancelada"} />
    </section>
  );
}

export default function ReservationsAdmin() {
  const [rows, setRows] = useState<Reservation[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "create" | "settings">("list");
  const [loadError, setLoadError] = useState("");
  const [created, setCreated] = useState(false);

  const load = useCallback(async () => {
    const response = await supabase?.from("reservations").select("*").order("reservation_date", { ascending: false }).order("reservation_time");
    if (!response || response.error) setLoadError("No pudimos cargar las reservas. Revisa tu acceso de administrador.");
    else {
      setRows(response.data as Reservation[]);
      setLoadError("");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const interval = window.setInterval(() => void load(), 15_000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, [load]);

  const current = rows?.find(row => row.id === selected);
  if (view !== "list") return (
    <div>
      <button type="button" onClick={() => setView("list")} className="mb-4 text-sm font-semibold text-[#793713]">← Volver a reservas</button>
      {view === "settings" ? <ReservationSettings /> : (
        <CreateReservationForm onCreated={id => { setSelected(id); setCreated(true); setView("list"); void load(); }} />
      )}
    </div>
  );

  return (
    <>
      <div className="reservation-admin-toolbar flex flex-wrap gap-2">
        <button type="button" className="!border-[#793713] !bg-[#793713] !text-white" onClick={() => { setCreated(false); setView("create"); }}>Crear reserva y enlace para invitados</button>
        <button type="button" onClick={() => setView("settings")} {...guideHint("Configura los horarios disponibles y la decoración.", 2)}>Configurar horarios y decoración →</button>
      </div>
      {loadError && <p role="alert" className="mb-3 text-sm text-red-800">{loadError}</p>}
      {created && <p role="status" className="mb-3 text-sm text-[#793713]">Reserva creada.</p>}
      <div className="admin-reservations">
        <section>
          <h2>Solicitudes</h2>
          <p>Revisa disponibilidad y contacta a la persona antes de confirmar.</p>
          {!rows && !loadError && <p role="status">Cargando reservas…</p>}
          {rows?.length === 0 && <p>No hay solicitudes todavía.</p>}
          <div className="reservation-list">
            {rows?.map(row => (
              <button key={row.id} type="button" {...guideHint("Abre la solicitud para revisar sus detalles y asignar mesas.", 0, "solicitud")} onClick={() => { setSelected(row.id); setCreated(false); }} aria-pressed={selected === row.id} className={selected === row.id ? "selected" : ""}>
                <span><b>{row.customer_name}</b><small>{row.reservation_date ? `${row.reservation_date} · ${row.reservation_time?.slice(0, 5) ?? "Hora pendiente"} · ${row.party_size ? `${row.party_size} personas` : "Personas pendientes"}` : "Fecha y personas pendientes"}</small></span>
                <strong>{row.status}</strong>
              </button>
            ))}
          </div>
        </section>
        {current ? <ReservationDetail key={current.id} reservation={current} onChange={load} /> : <p>{created ? "Abriendo la reserva…" : "Selecciona una solicitud para ver sus detalles y asignar mesas."}</p>}
      </div>
    </>
  );
}
