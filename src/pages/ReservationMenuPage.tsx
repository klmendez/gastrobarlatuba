import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { cop } from "../lib/format";
import { completeSubmission, submissionIdentity } from "../lib/submission";
import { supabase } from "../lib/supabase";
import type { MenuGroup, PublicReservationMenu } from "../lib/reservationMenu";

type MenuState = { kind: "loading" | "missing" | "error" } | { kind: "ready"; menu: PublicReservationMenu };
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "full", timeZone: "UTC" });
const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const groups: { id: MenuGroup; title: string; description: string }[] = [
  { id: "opcion", title: "Elige una opción", description: "Selecciona una opción." },
  { id: "sopa", title: "Sopa, caldo o fruta", description: "Elige una opción." },
  { id: "plato", title: "Plato fuerte", description: "Elige una opción." },
  { id: "incluido", title: "Incluido", description: "" },
  { id: "adicional", title: "Adicionales", description: "Opcionales, puedes elegir varios." },
];

export default function ReservationMenuPage() {
  const { token = "" } = useParams();
  const [state, setState] = useState<MenuState>({ kind: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [step, setStep] = useState<"menu" | "details">("menu");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (!uuidPattern.test(token)) { setState({ kind: "missing" }); return; }
      const response = await supabase?.rpc("get_reservation_menu", { p_token: token }).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (!response || response.error) setState({ kind: "error" });
      else if (!response.data) setState({ kind: "missing" });
      else setState({ kind: "ready", menu: response.data as PublicReservationMenu });
    };
    void load();
    return () => controller.abort();
  }, [token, refresh]);

  function reloadMenu() {
    setSelected([]);
    setStep("menu");
    setState({ kind: "loading" });
    setRefresh(value => value + 1);
  }

  function continueToDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind !== "ready") return;
    const missing = groups.filter(group => ["opcion", "sopa", "plato"].includes(group.id))
      .some(group => state.menu.options.some(option => (option.group ?? "opcion") === group.id)
        && !selected.some(index => (state.menu.options[index].group ?? "opcion") === group.id));
    if (missing) { setError("Elige una opción en cada grupo."); return; }
    setError("");
    setStep("details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || state.kind !== "ready" || saving) return;
    const guest = name.trim();
    const guestPhone = phone.replace(/\D/g, "");
    if (guest.length < 2 || guestPhone.length < 7 || guestPhone.length > 15) {
      setError("Revisa tu nombre y número de celular.");
      return;
    }
    setSaving(true);
    setError("");
    const { menu } = state;
    const scope = `reservation-menu-${token}`;
    const indices = [...selected].sort((a, b) => a - b);
    try {
      const { requestId } = submissionIdentity(scope, { guest, guestPhone, indices, version: menu.version });
      const { error: requestError } = await supabase.rpc("submit_grouped_reservation_menu_choice", {
        p_token: token, p_version: menu.version, p_indices: indices, p_guest_name: guest, p_guest_phone: guestPhone, p_request_id: requestId,
      });
      if (requestError?.code === "PT409") {
        setError("El menú cambió. Revisa las opciones actualizadas y vuelve a elegir.");
        reloadMenu();
      } else if (requestError?.code === "PT404") setState({ kind: "missing" });
      else if (requestError) setError("No pudimos enviar tu elección. Inténtalo de nuevo.");
      else { completeSubmission(scope); setSaved(true); }
    } catch { setError("No pudimos enviar tu elección. Inténtalo de nuevo."); }
    finally { setSaving(false); }
  }

  return (
    <main className="reservation-page"><div className="reservation-wrap">
      <h1 className="break-words font-serif">{state.kind === "ready" ? state.menu.title : "Menú de la reserva"}</h1>
      {state.kind === "loading" && <p className="reservation-lead reservation-intro mt-5" role="status">Cargando menú…</p>}
      {state.kind === "missing" && <p className="reservation-lead reservation-intro mt-5">Este menú ya no está disponible. Consulta con quien organizó la reserva.</p>}
      {state.kind === "error" && <div className="reservation-success"><p role="alert">No pudimos cargar el menú.</p><button type="button" className="reservation-submit" onClick={reloadMenu}>Volver a intentar</button></div>}
      {state.kind === "ready" && <>
        <p className="reservation-lead reservation-intro mt-2">{state.menu.reservation_date && state.menu.reservation_time ? `${dateFormat.format(new Date(`${state.menu.reservation_date}T00:00:00Z`))} · ${state.menu.reservation_time.slice(0, 5)}` : "Fecha y hora por confirmar"}</p>
        {saved ? <div className="reservation-success"><h2 role="status">Recibimos tu elección</h2><p>Gracias, {name.trim()}. Tu selección quedó registrada.</p><button type="button" className="reservation-submit" onClick={() => { setSaved(false); setName(""); setPhone(""); reloadMenu(); }}>Registrar a otro invitado</button></div> : <>
          <p className="reservation-step">Paso {step === "menu" ? "1 de 2 · Elige tu menú" : "2 de 2 · Tus datos"}</p>
          {step === "menu" ? <form className="reservation-form mt-6" onSubmit={continueToDetails}>
            {state.menu.note && <p className="reservation-lead whitespace-pre-wrap">{state.menu.note}</p>}
            {groups.map(group => {
              const options = state.menu.options.map((option, index) => ({ ...option, index })).filter(option => (option.group ?? "opcion") === group.id);
              if (!options.length) return null;
              return <fieldset key={group.id} className="mt-3"><legend className="text-base !font-semibold">{group.title}</legend>{group.description && <p className="reservation-lead mb-2">{group.description}</p>}
                <div className="divide-y divide-[#dfcdb4] border-y border-[#dfcdb4]">{options.map(option => <label key={option.index} className={`grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 ${selected.includes(option.index) ? "bg-[#f0e2ca]" : ""}`}>
                  {group.id === "incluido" ? <span aria-hidden="true">✓</span> : <input className="accent-[#793713]" type={group.id === "adicional" ? "checkbox" : "radio"} name={group.id} checked={selected.includes(option.index)} onChange={() => setSelected(current => {
                    if (group.id === "adicional") return current.includes(option.index) ? current.filter(i => i !== option.index) : [...current, option.index];
                    return [...current.filter(i => (state.menu.options[i].group ?? "opcion") !== group.id), option.index];
                  })} />}
                  <strong className="break-words text-sm font-semibold">{option.name}</strong>{option.price !== null && <strong className="whitespace-nowrap text-sm">{cop(option.price)}</strong>}
                </label>)}</div>
              </fieldset>;
            })}
            {error && <p className="reservation-error" role="alert">{error}</p>}
            <button type="submit" className="reservation-submit justify-self-start">Continuar a mis datos</button>
          </form> : <form className="reservation-form mt-6" onSubmit={submit}>
            <h2 className="text-lg font-semibold">Tu elección</h2><ul className="space-y-1 text-sm">{selected.slice().sort((a, b) => a - b).map(index => <li key={index}>{state.menu.options[index].name}{state.menu.options[index].price !== null && ` · ${cop(state.menu.options[index].price!)}`}</li>)}</ul>
            <label>Nombre de quien eligió<input required minLength={2} maxLength={120} autoComplete="name" disabled={saving} value={name} onChange={event => setName(event.target.value)} /></label>
            <label>Número de celular<input type="tel" required maxLength={20} autoComplete="tel" disabled={saving} value={phone} onChange={event => setPhone(event.target.value)} /></label>
            {error && <p className="reservation-error" role="alert">{error}</p>}
            <div className="reservation-actions"><button type="button" disabled={saving} onClick={() => { setError(""); setStep("menu"); }}>← Cambiar elección</button><button type="submit" className="reservation-submit" disabled={saving}>{saving ? "Enviando…" : "Enviar elección"}</button></div>
          </form>}
        </>}
      </>}
    </div></main>
  );
}
