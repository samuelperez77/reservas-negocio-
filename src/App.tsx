import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
} from "lucide-react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth, db } from "./firebase";

const BUSINESS_CONFIG = {
  name: "Attitude Store",
  tagline: "Reservas Online • Fitting de Zapatillas",
  address: "La Trigaleña, Valencia, Carabobo",
  mapsUrl: "maps.app.goo.gl/https://www.google.com/maps/place/Attitude+Store+Venezuela/@10.2074512,-67.9911567,20z/data=!4m15!1m8!3m7!1s0x8e805d70baa7ea67:0x672d68042cf2bba2!2sLa+Trigale%C3%B1a,+Valencia+2001,+Carabobo!3b1!8m2!3d10.2074526!4d-67.9955852!16s%2Fg%2F1td219j1!3m5!1s0x3cbc5773bd39deb:0x4ad41ee31a2a0db9!8m2!3d10.2074247!4d-67.9908112!16s%2Fg%2F11rqkyf21d?entry=ttu&g_ep=EgoyMDI2MTIxNC4wIKXMDSoASAFQAw%3D%3D",
  whatsappNumber: "584244738500",
  timeSlots: [
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
  ],
};

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  durationMin: number;
  category: string;
  description: string;
}

interface BarberItem {
  id: string;
  name: string;
  role: string;
}

interface AppointmentItem {
  id: string;
  clientName: string;
  clientPhone: string;
  serviceId: string;
  serviceName: string;
  price: number;
  barberName: string;
  date: string;
  time: string;
  status: "confirmada" | "completada" | "cancelada";
  createdAt: string;
}

const DEFAULT_SERVICES: Omit<ServiceItem, "id">[] = [
  {
    name: "Corte Clásico / Fade",
    price: 12,
    durationMin: 45,
    category: "Cabello",
    description: "Corte limpio o degradado con acabado a navaja.",
  },
  {
    name: "Perfilado de Barba",
    price: 8,
    durationMin: 30,
    category: "Barba",
    description: "Diseño y perfilado con hidratación.",
  },
  {
    name: "Combo Corte + Barba",
    price: 18,
    durationMin: 75,
    category: "Combo",
    description: "Servicio completo de cabello y barba.",
  },
];

const DEFAULT_BARBERS: Omit<BarberItem, "id">[] = [
  { name: "Especialista Principal", role: "Barbería & Estilo" },
  { name: "Cualquier Especialista", role: "Primera hora disponible" },
];

function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"reservar" | "mis-citas" | "admin">("reservar");

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [barbers, setBarbers] = useState<BarberItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedBarberName, setSelectedBarberName] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [clientName, setClientName] = useState<string>("");
  const [clientPhone, setClientPhone] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [lastTicket, setLastTicket] = useState<AppointmentItem | null>(null);
  const [formError, setFormError] = useState<string>("");

  const [lookupPhone, setLookupPhone] = useState<string>("");

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loginEmail, setLoginEmail] = useState<string>("");
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [authError, setAuthError] = useState<string>("");
  const [authLoading, setAuthLoading] = useState(false);

  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState("");
  const [svcPrice, setSvcPrice] = useState("");
  const [svcDuration, setSvcDuration] = useState("45");
  const [svcCategory, setSvcCategory] = useState("Cabello");
  const [svcDesc, setSvcDesc] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const qServices = query(collection(db, "services"), orderBy("price", "asc"));
    const unsubServices = onSnapshot(qServices, async (snap) => {
      if (snap.empty) {
        for (let i = 0; i < DEFAULT_SERVICES.length; i++) {
          await setDoc(doc(db, "services", `srv-${i + 1}`), DEFAULT_SERVICES[i]);
        }
        return;
      }
      const list: ServiceItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ServiceItem, "id">),
      }));
      setServices(list);
      setSelectedServiceId((prev) => prev || list[0]?.id || "");
    });

    const qBarbers = collection(db, "barbers");
    const unsubBarbers = onSnapshot(qBarbers, async (snap) => {
      if (snap.empty) {
        for (let i = 0; i < DEFAULT_BARBERS.length; i++) {
          await setDoc(doc(db, "barbers", `brb-${i + 1}`), DEFAULT_BARBERS[i]);
        }
        return;
      }
      const list: BarberItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BarberItem, "id">),
      }));
      setBarbers(list);
      setSelectedBarberName((prev) => prev || list[0]?.name || "");
    });

    const qApps = query(collection(db, "appointments"), orderBy("createdAt", "desc"));
    const unsubApps = onSnapshot(
      qApps,
      (snap) => {
        const list: AppointmentItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppointmentItem, "id">),
        }));
        setAppointments(list);
        setLoadingData(false);
      },
      () => {
        setLoadingData(false);
      }
    );

    return () => {
      unsubServices();
      unsubBarbers();
      unsubApps();
    };
  }, []);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const bookedTimesForDate = useMemo(() => {
    return new Set(
      appointments
        .filter((a) => a.date === selectedDate && a.status !== "cancelada")
        .map((a) => a.time)
    );
  }, [appointments, selectedDate]);

  useEffect(() => {
    if (selectedTime && bookedTimesForDate.has(selectedTime)) {
      setSelectedTime("");
    }
  }, [bookedTimesForDate, selectedTime]);

  const myAppointments = useMemo(() => {
    const clean = lookupPhone.replace(/\D/g, "");
    if (!clean) return [];
    return appointments.filter((a) => a.clientPhone.replace(/\D/g, "").includes(clean));
  }, [appointments, lookupPhone]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!selectedService) {
      setFormError("Selecciona un servicio para continuar.");
      return;
    }
    if (!selectedDate || !selectedTime) {
      setFormError("Elige una fecha y un horario disponible.");
      return;
    }
    if (bookedTimesForDate.has(selectedTime)) {
      setFormError("Ese horario ya está ocupado. Elige otra hora.");
      return;
    }
    if (!clientName.trim() || !clientPhone.trim()) {
      setFormError("Completa tu nombre y teléfono/WhatsApp.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Omit<AppointmentItem, "id"> = {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        price: Number(selectedService.price),
        barberName: selectedBarberName || "Especialista Principal",
        date: selectedDate,
        time: selectedTime,
        status: "confirmada",
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, "appointments"), payload);
      setLastTicket({ id: docRef.id, ...payload });
      setLookupPhone(clientPhone.trim());
      setSelectedTime("");
      setClientName("");
      setClientPhone("");
    } catch {
      setFormError("No se pudo registrar la cita. Revisa Firestore y su conexión.");
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsappUrl = (ticket: AppointmentItem) => {
    const text = [
      `Hola ${BUSINESS_CONFIG.name}, quiero confirmar mi cita:`,
      `• Cliente: ${ticket.clientName}`,
      `• Servicio: ${ticket.serviceName} ($${ticket.price})`,
      `• Especialista: ${ticket.barberName}`,
      `• Fecha: ${ticket.date} a las ${ticket.time}`,
      `• Código: #${ticket.id.slice(0, 6).toUpperCase()}`,
    ].join("\n");
    return `https://wa.me/${BUSINESS_CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      setLoginPassword("");
    } catch {
      setAuthError("Correo o contraseña incorrectos.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(svcPrice);
    const numericDuration = Number(svcDuration) || 30;
    if (!svcName.trim() || isNaN(numericPrice) || numericPrice < 0) return;

    const data = {
      name: svcName.trim(),
      price: numericPrice,
      durationMin: numericDuration,
      category: svcCategory.trim() || "General",
      description: svcDesc.trim() || "Servicio con reserva previa.",
    };

    if (editingServiceId) {
      await updateDoc(doc(db, "services", editingServiceId), data);
      setEditingServiceId(null);
    } else {
      await addDoc(collection(db, "services"), data);
    }

    setSvcName("");
    setSvcPrice("");
    setSvcDuration("45");
    setSvcCategory("Cabello");
    setSvcDesc("");
  };

  const startEditService = (srv: ServiceItem) => {
    setEditingServiceId(srv.id);
    setSvcName(srv.name);
    setSvcPrice(String(srv.price));
    setSvcDuration(String(srv.durationMin));
    setSvcCategory(srv.category);
    setSvcDesc(srv.description);
  };

  const handleDeleteService = async (id: string) => {
    await deleteDoc(doc(db, "services", id));
  };

  const handleStatusChange = async (id: string, status: AppointmentItem["status"]) => {
    await updateDoc(doc(db, "appointments", id), { status });
  };

  const handleDeleteAppointment = async (id: string) => {
    await deleteDoc(doc(db, "appointments", id));
  };

  const totalRevenue = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== "cancelada")
        .reduce((acc, item) => acc + Number(item.price || 0), 0),
    [appointments]
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-[10px] tracking-[0.22em] text-amber-400 font-semibold uppercase">
                {BUSINESS_CONFIG.tagline}
              </span>
              <h1 className="text-lg font-bold tracking-tight text-white">
                {BUSINESS_CONFIG.name}
              </h1>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            <button
              onClick={() => setActiveTab("reservar")}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
                activeTab === "reservar"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Calendar className="w-4 h-4" />
              Reservar
            </button>
            <button
              onClick={() => setActiveTab("mis-citas")}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
                activeTab === "mis-citas"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Clock className="w-4 h-4" />
              Mis Citas
            </button>
            <button
              onClick={() => setActiveTab("admin")}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
                activeTab === "admin"
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Lock className="w-4 h-4" />
              Propietario
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        {activeTab === "reservar" && (
          <div className="space-y-10">
            <section className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-950 to-amber-950/20 p-6 md:p-10">
              <div className="max-w-2xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  Agenda disponible en tiempo real
                </div>
                <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
                  Reserva tu turno en segundos.
                </h2>
                <p className="text-zinc-400 text-base md:text-lg">
                  Elige tu servicio, selecciona fecha y hora libre, y confirma tu cita.
                </p>
                <p className="text-zinc-400 text-base md:text-lg">
               Elige tu servicio, selecciona fecha y hora libre, y confirma tu cita.
             </p>
             <div className="pt-2 flex flex-wrap items-center gap-4 text-sm text-zinc-400">
               <a
                 href={BUSINESS_CONFIG.mapsUrl}
                 target="_blank"
                 rel="noreferrer"
                 className="inline-flex items-center gap-1.5 hover:text-amber-300 underline decoration-amber-500/50 underline-offset-4 transition"
               >
                 <MapPin className="w-4 h-4 text-amber-400" />
                 {BUSINESS_CONFIG.address} (Ver en Google Maps)
               </a>
             </div>
                <div className="pt-2 flex flex-wrap items-center gap-4 text-sm text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-400" />
                    {BUSINESS_CONFIG.address}
                  </span>
                </div>
              </div>
            </section>

            {lastTicket && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/25 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-5 h-5" />
                    ¡Cita registrada! Código #{lastTicket.id.slice(0, 6).toUpperCase()}
                  </div>
                  <p className="text-sm text-zinc-200">
                    <strong>{lastTicket.clientName}</strong> — {lastTicket.serviceName} con{" "}
                    <strong>{lastTicket.barberName}</strong> el{" "}
                    <strong>{lastTicket.date}</strong> a las <strong>{lastTicket.time}</strong> ($
                    {lastTicket.price}).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={buildWhatsappUrl(lastTicket)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar por WhatsApp
                  </a>
                  <button
                    onClick={() => setLastTicket(null)}
                    className="px-4 py-2.5 rounded-xl border border-zinc-700 text-sm text-zinc-300 hover:bg-zinc-800 transition"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white">1. Selecciona un servicio</h3>
                  <span className="text-xs text-zinc-400">
                    {services.length} servicios disponibles
                  </span>
                </div>

                {loadingData ? (
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-zinc-400">
                    Cargando servicios...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {services.map((srv) => {
                      const active = srv.id === selectedServiceId;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => setSelectedServiceId(srv.id)}
                          className={`text-left rounded-2xl p-5 border transition flex flex-col justify-between gap-3 ${
                            active
                              ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/5"
                              : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-zinc-800 text-amber-300 font-medium">
                                {srv.category}
                              </span>
                              <span className="text-xs text-zinc-400">{srv.durationMin} min</span>
                            </div>
                            <h4 className="text-base font-bold text-white">{srv.name}</h4>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                              {srv.description}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between">
                            <span className="text-lg font-extrabold text-amber-400">
                              ${srv.price}
                            </span>
                            <span className="text-xs font-medium text-zinc-300 inline-flex items-center gap-1">
                              {active ? "Seleccionado" : "Elegir"}
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleCreateBooking}
                className="lg:col-span-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-5"
              >
                <div>
                  <h3 className="text-xl font-bold text-white">2. Agenda tu turno</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Los horarios ocupados se bloquean automáticamente.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    Especialista
                  </label>
                  <select
                    value={selectedBarberName}
                    onChange={(e) => setSelectedBarberName(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name} — {b.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    Fecha
                  </label>
                  <input
                    type="date"
                    min={getTodayISO()}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Horarios disponibles
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {BUSINESS_CONFIG.timeSlots.map((slot) => {
                      const taken = bookedTimesForDate.has(slot);
                      const picked = selectedTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={taken}
                          onClick={() => setSelectedTime(slot)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${
                            taken
                              ? "border-zinc-800/60 bg-zinc-950/40 text-zinc-600 line-through cursor-not-allowed"
                              : picked
                              ? "border-amber-400 bg-amber-500 text-zinc-950"
                              : "border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-amber-500/50"
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-400">Tu nombre</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                      <input
                        type="text"
                        placeholder="Ej. Carlos Pérez"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-400">Teléfono / WhatsApp</label>
                    <input
                      type="tel"
                      placeholder="Ej. 0412-0000000"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {selectedService && (
                  <div className="rounded-2xl bg-zinc-950 border border-zinc-800/90 p-3.5 flex items-center justify-between text-sm">
                    <div>
                      <span className="text-zinc-400 block text-xs">Total estimado</span>
                      <span className="font-semibold text-white">{selectedService.name}</span>
                    </div>
                    <span className="text-xl font-extrabold text-amber-400">
                      ${selectedService.price}
                    </span>
                  </div>
                )}

                {formError && (
                  <p className="text-xs text-rose-400 bg-rose-950/30 border border-rose-500/30 rounded-xl p-3">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-bold text-sm transition flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  {submitting ? "Confirmando cita..." : "Confirmar Reserva"}
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === "mis-citas" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">Consulta tus citas</h2>
              <p className="text-sm text-zinc-400">
                Escribe el número de teléfono con el que reservaste para ver tus citas.
              </p>
            </div>

            <input
              type="tel"
              placeholder="Ingresa tu teléfono..."
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              className="w-full rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-sm text-white focus:outline-none focus:border-amber-400"
            />

            {!lookupPhone.trim() ? (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
                Escribe un número de teléfono para buscar tus reservas.
              </div>
            ) : myAppointments.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
                No se encontraron citas con ese teléfono.
              </div>
            ) : (
              <div className="space-y-3">
                {myAppointments.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-white">{app.serviceName}</div>
                      <div className="text-xs text-zinc-400">
                        {app.date} a las {app.time} • {app.barberName} • ${app.price}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                        app.status === "confirmada"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : app.status === "completada"
                          ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                          : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "admin" && (
          <div>
            {!user ? (
              <form
                onSubmit={handleAdminLogin}
                className="max-w-md mx-auto rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5 text-amber-400">
                  <ShieldCheck className="w-6 h-6" />
                  <h2 className="text-xl font-bold text-white">Acceso de Propietario</h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Inicia sesión con el usuario de correo y contraseña de Firebase Authentication.
                </p>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Correo electrónico</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Contraseña</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {authError && <p className="text-xs text-rose-400">{authError}</p>}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition"
                >
                  {authLoading ? "Ingresando..." : "Entrar al Panel"}
                </button>
              </form>
            ) : (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-white">Panel de Administración</h2>
                    <p className="text-xs text-zinc-400">Sesión activa: {user.email}</p>
                  </div>
                  <button
                    onClick={() => signOut(auth)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-700 text-sm text-zinc-300 hover:bg-zinc-800 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    Cerrar sesión
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <span className="text-xs text-zinc-400">Citas registradas</span>
                    <div className="text-2xl font-extrabold text-white mt-1">
                      {appointments.length}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <span className="text-xs text-zinc-400">Servicios activos</span>
                    <div className="text-2xl font-extrabold text-amber-400 mt-1">
                      {services.length}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <span className="text-xs text-zinc-400">Ingresos estimados</span>
                    <div className="text-2xl font-extrabold text-emerald-400 mt-1">
                      ${totalRevenue}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleSaveService}
                    className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-3.5"
                  >
                    <h3 className="font-bold text-white flex items-center gap-2">
                      <Plus className="w-4 h-4 text-amber-400" />
                      {editingServiceId ? "Editar servicio" : "Nuevo servicio"}
                    </h3>

                    <input
                      type="text"
                      placeholder="Nombre del servicio"
                      value={svcName}
                      onChange={(e) => setSvcName(e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
                    />

                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Precio ($)"
                        value={svcPrice}
                        onChange={(e) => setSvcPrice(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
                      />
                      <input
                        type="number"
                        placeholder="Duración (min)"
                        value={svcDuration}
                        onChange={(e) => setSvcDuration(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <input
                      type="text"
                      placeholder="Categoría"
                      value={svcCategory}
                      onChange={(e) => setSvcCategory(e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
                    />

                    <textarea
                      rows={2}
                      placeholder="Descripción breve..."
                      value={svcDesc}
                      onChange={(e) => setSvcDesc(e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
                    />

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition"
                      >
                        {editingServiceId ? "Guardar cambios" : "Agregar servicio"}
                      </button>
                      {editingServiceId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingServiceId(null);
                            setSvcName("");
                            setSvcPrice("");
                            setSvcDesc("");
                          }}
                          className="px-3 py-2.5 rounded-xl border border-zinc-700 text-xs text-zinc-300"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="lg:col-span-7 space-y-2.5">
                    <h3 className="font-bold text-white">Servicios actuales</h3>
                    {services.map((srv) => (
                      <div
                        key={srv.id}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {srv.name}{" "}
                            <span className="text-amber-400 font-bold ml-1">${srv.price}</span>
                          </div>
                          <div className="text-xs text-zinc-400">
                            {srv.category} • {srv.durationMin} min — {srv.description}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => startEditService(srv)}
                            className="p-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                            title="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteService(srv.id)}
                            className="p-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-bold text-white text-lg">Agenda de citas</h3>
                  {appointments.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 text-sm text-zinc-400">
                      Todavía no hay citas agendadas.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {appointments.map((app) => (
                        <div
                          key={app.id}
                          className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-white">
                              {app.clientName}{" "}
                              <span className="text-xs font-normal text-zinc-400">
                                ({app.clientPhone})
                              </span>
                            </div>
                            <div className="text-xs text-amber-300 font-medium">
                              {app.serviceName} — ${app.price} • {app.barberName}
                            </div>
                            <div className="text-xs text-zinc-400">
                              Fecha: <strong>{app.date}</strong> a las <strong>{app.time}</strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={app.status}
                              onChange={(e) =>
                                handleStatusChange(
                                  app.id,
                                  e.target.value as AppointmentItem["status"]
                                )
                              }
                              className="rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-1.5 text-xs text-white"
                            >
                              <option value="confirmada">Confirmada</option>
                              <option value="completada">Completada</option>
                              <option value="cancelada">Cancelada</option>
                            </select>
                            <button
                              onClick={() => handleDeleteAppointment(app.id)}
                              className="p-2 rounded-xl border border-rose-500/30 text-rose-400 hover:bg-rose-950/40"
                              title="Borrar cita"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-900 py-5 text-center text-xs text-zinc-500">
        {BUSINESS_CONFIG.name} • Sistema de reservas conectado a Firebase
      </footer>
    </div>
  );
}
