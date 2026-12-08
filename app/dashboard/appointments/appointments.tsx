"use client";

import { useEffect, useState } from "react";

import { useRecordPage } from "@/lib/use-record-page";
import BackToDashboard from "@/components/dashboard/BackToDashboard";
import { useAuth } from "@/lib/auth-context";

type Appointment = {
  id: number;
  organizer_staff_id: number | null;
  participant_staff_id: number | null;
  participant_name: string;
  participant_email: string;
  title: string;
  appointment_type: string;
  start_time: string;
  end_time: string;
  status: string;
  location: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type AppointmentForm = {
  participant_name: string;
  participant_email: string;
  title: string;
  appointment_type: string;
  start_time: string;
  end_time: string;
  location: string;
  notes: string;
};

const emptyForm: AppointmentForm = {
  participant_name: "",
  participant_email: "",
  title: "",
  appointment_type: "general",
  start_time: "",
  end_time: "",
  location: "",
  notes: "",
};

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "/api/backend";
const SOUTH_AFRICA_TIME_ZONE = "Africa/Johannesburg";
const appointmentDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: SOUTH_AFRICA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

type AppointmentDateFilter = "today-and-upcoming" | "today" | "all";

export default function AppointmentsPage() {
  const { staff, userEmail } = useAuth();
  const isOwner = staff?.access_level === "admin" && userEmail?.trim().toLowerCase() === "info@oatle-technologies.co.za";

  function canManage(appointment: Appointment) {
    return isOwner || (appointment.appointment_type === "staff_meeting" && appointment.participant_staff_id === staff?.id);
  }

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState<AppointmentDateFilter>("today-and-upcoming");
  const [today, setToday] = useState(() => appointmentDay.format(new Date()));

  useEffect(() => {
    const updateDay = () => setToday(appointmentDay.format(new Date()));
    const timer = window.setInterval(updateDay, 30_000);
    window.addEventListener("focus", updateDay);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateDay);
    };
  }, []);

  const [showForm, setShowForm] = useState(false);
  const [editingAppointment, setEditingAppointment] =
    useState<Appointment | null>(null);

  const [form, setForm] =
    useState<AppointmentForm>(emptyForm);

  const [saving, setSaving] = useState(false);

  const recordPage = useRecordPage({
    base: "/dashboard/appointments", records: appointments, loading, ready: !!staff,
    onNew: () => { if (staff) initializeAddForm(); }, onEdit: record => { if (canManage(record)) initializeEditForm(record); },
    onReset: () => { setShowForm(false); },
  });
  function openAddForm() { recordPage.open("new"); }
  function openEditForm(appointment: Appointment) { recordPage.open("edit", appointment.id); }

  async function loadAppointments() {
    if (!userEmail) {
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/appointments`
      );

      if (!response.ok) {
        throw new Error(
          `Failed to load appointments (${response.status})`
        );
      }

      const data: Appointment[] = await response.json();

      setAppointments(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load appointments"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAppointments();
  }, [userEmail]);

  function initializeAddForm() {
    setEditingAppointment(null);
    setForm(isOwner ? emptyForm : { ...emptyForm, participant_name: staff?.name || "", participant_email: staff?.email || "", appointment_type: "staff_meeting" });
    setShowForm(true);
    setError("");
  }

  function initializeEditForm(
    appointment: Appointment
  ) {
    setEditingAppointment(appointment);

    setForm({
      participant_name:
        appointment.participant_name,
      participant_email:
        appointment.participant_email,
      title: appointment.title,
      appointment_type:
        appointment.appointment_type,
      start_time: formatForDateTimeInput(
        appointment.start_time
      ),
      end_time: formatForDateTimeInput(
        appointment.end_time
      ),
      location:
        appointment.location || "",
      notes:
        appointment.notes || "",
    });

    setShowForm(true);
    setError("");
  }

  function closeForm() {
    recordPage.back();
    setShowForm(false);
    setEditingAppointment(null);
    setForm(emptyForm);
  }

  function handleChange(
    event:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLSelectElement>
      | React.ChangeEvent<HTMLTextAreaElement>
  ) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const start = new Date(`${form.start_time}:00+02:00`).getTime();
      const end = new Date(`${form.end_time}:00+02:00`).getTime();
      const rescheduled = !editingAppointment || form.start_time !== formatForDateTimeInput(editingAppointment.start_time) || form.end_time !== formatForDateTimeInput(editingAppointment.end_time);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("End time must be after start time.");
      if (rescheduled && start <= Date.now()) throw new Error("Choose a future start date and time (SAST).");

      const ownerPayload = {
        organizer_staff_id:
          staff?.id ?? null,
        participant_staff_id: null,
        participant_name:
          form.participant_name,
        participant_email:
          form.participant_email,
        title: form.title,
        appointment_type:
          form.appointment_type,
        start_time: form.start_time,
        end_time: form.end_time,
        location:
          form.location || null,
        notes:
          form.notes || null,
      };

      const payload = isOwner ? ownerPayload : { title: form.title, start_time: form.start_time, end_time: form.end_time, notes: form.notes || null, ...(editingAppointment ? { location: form.location || null } : { meeting_link: form.location || null }) };

      const url = editingAppointment
        ? `${API_URL}/appointments/${editingAppointment.id}`
        : isOwner ? `${API_URL}/appointments` : `${API_URL}/appointments/with-owner`;

      const method = editingAppointment
        ? "PUT"
        : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
          data?.detail ||
            `Failed to ${
              editingAppointment
                ? "update"
                : "create"
            } appointment (${response.status})`
        );
      }

      closeForm();

      await loadAppointments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(
    appointmentId: number
  ) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this appointment?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/appointments/${appointmentId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw new Error(typeof details?.detail === "string" ? details.detail : `Failed to delete appointment (${response.status})`);
      }

      await loadAppointments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete appointment"
      );
    }
  }

  function getStatusClass(status: string) {
    const normalizedStatus = status
      .toLowerCase()
      .replace(/\s+/g, "-");

    return `dashboard-status dashboard-status-${normalizedStatus}`;
  }

  function renderLocation(location: string | null) {
    if (!location) return null;
    return <p>{/^https?:\/\//i.test(location)
      ? <a className="dashboard-link" href={location} target="_blank" rel="noopener noreferrer">Join meeting</a>
      : location}</p>;
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString(
      "en-ZA",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: SOUTH_AFRICA_TIME_ZONE,
      }
    );
  }

  function formatTime(date: string) {
    return new Date(date).toLocaleTimeString(
      "en-ZA",
      {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: SOUTH_AFRICA_TIME_ZONE,
      }
    );
  }

  function formatForDateTimeInput(date: string) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: SOUTH_AFRICA_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(date));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
  }

  const scheduledAppointments = appointments
    .map((appointment) => {
      const start = new Date(appointment.start_time);
      return { appointment, day: appointmentDay.format(start), time: start.getTime() };
    })
    .sort((first, second) => {
      const firstIsPast = first.day < today;
      const secondIsPast = second.day < today;
      if (firstIsPast !== secondIsPast) return firstIsPast ? 1 : -1;
      return firstIsPast ? second.time - first.time : first.time - second.time;
    });
  const filteredAppointments = scheduledAppointments
    .filter(({ day }) => {
      if (dateFilter === "today") return day === today;
      if (dateFilter === "today-and-upcoming") return day >= today;
      return true;
    })
    .map(({ appointment }) => appointment);

  const upcomingAppointments = scheduledAppointments
    .filter(({ appointment, day }) =>
      appointment.status !== "cancelled" &&
      (dateFilter === "today" ? day === today : day >= today)
    )
    .map(({ appointment }) => appointment);

  const sentAppointments = filteredAppointments.filter(
    (appointment) => appointment.organizer_staff_id === staff?.id
  );

  const receivedAppointments = filteredAppointments.filter(
    (appointment) => staff?.id != null && appointment.organizer_staff_id !== staff.id
  );

  return (
    <div className={`dashboard-page${recordPage.isDetail ? " dashboard-record-detail" : ""}`}>
      {recordPage.isDetail ? recordPage.header : <BackToDashboard />}

      {recordPage.isDetail && !isOwner && recordPage.action === "edit" && !showForm && !loading && <p role="alert">You can only edit appointments you booked with Vinolia.</p>}
      {/* Header controls */}
      {staff && <div className="dashboard-page-actions">
        <button
          type="button"
          className="dashboard-link"
          onClick={openAddForm}
        >
          {isOwner ? "+ New Appointment" : "+ Book appointment with Vinolia"}
        </button>
      </div>}

      {/* Appointment form */}
      {showForm && (isOwner || !editingAppointment || canManage(editingAppointment)) && (
        <div
          className="dashboard-panel"
          style={{ marginBottom: "24px" }}
        >
          <div className="dashboard-panel-header">
            <div>
              <p className="dashboard-panel-label">
                {editingAppointment
                  ? "EDIT APPOINTMENT"
                  : "NEW APPOINTMENT"}
              </p>

              <h3>
                {editingAppointment
                  ? "Edit Appointment"
                  : isOwner ? "Create Appointment" : "Book appointment with Vinolia"}
              </h3>
            </div>
          </div>

          {!isOwner && <p>You are booking as {staff?.name} ({staff?.email}) with Vinolia. The time is checked against her Google Calendar before confirmation. All times are SAST.</p>}
          <form onSubmit={handleSubmit}>
            <div className="dashboard-form-grid">
              {isOwner && <>
              <input
                name="participant_name"
                placeholder="Participant name"
                value={
                  form.participant_name
                }
                onChange={handleChange}
                required
              />

              <input
                name="participant_email"
                type="email"
                placeholder="Participant email"
                value={
                  form.participant_email
                }
                onChange={handleChange}
                required
              />

              </>}
              <input
                name="title"
                placeholder="Appointment title"
                value={form.title}
                onChange={handleChange}
                required
              />

              {isOwner && <select
                name="appointment_type"
                value={
                  form.appointment_type
                }
                onChange={handleChange}
              >
                <option value="general">
                  General
                </option>

                <option value="discovery">
                  Discovery Call
                </option>

                <option value="consultation">
                  Consultation
                </option>

                <option value="meeting">
                  Meeting
                </option>
              </select>}

              <label className="dashboard-form-field">Start date and time (SAST)<input
                min={editingAppointment ? undefined : formatForDateTimeInput(new Date(Date.now() + 60000).toISOString())}
                aria-label="Start date and time (SAST)"
                name="start_time"
                type="datetime-local"
                value={form.start_time}
                onChange={handleChange}
                required
              /></label>

              <label className="dashboard-form-field">End date and time (SAST)<input
                min={form.start_time || formatForDateTimeInput(new Date(Date.now() + 60000).toISOString())}
                aria-label="End date and time (SAST)"
                name="end_time"
                type="datetime-local"
                value={form.end_time}
                onChange={handleChange}
                required
              /></label>

              <label className="dashboard-form-field">{isOwner ? "Location or meeting link" : "Meeting link (optional)"}<input
                name="location"
                type={isOwner ? "text" : "url"}
                placeholder={isOwner ? "Location or meeting link" : "https://meet.google.com/…"}
                value={form.location}
                onChange={handleChange}
              /></label>

              <textarea
                name="notes"
                placeholder="Notes"
                value={form.notes}
                onChange={handleChange}
                rows={4}
              />
            </div>

            <div className="dashboard-form-actions">
              <button
                type="submit"
                className="dashboard-action-primary"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingAppointment
                  ? "Update Appointment"
                  : isOwner ? "Create Appointment" : "Book appointment"}
              </button>

              <button
                type="button"
                className="dashboard-action-secondary"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="dashboard-panel dashboard-error-panel">
          <p className="dashboard-error">
            {error}
          </p>
        </div>
      )}

      {recordPage.showList && <>
      <div className="dashboard-page-actions">
        <label className="dashboard-form-field">
          Appointment dates (SAST)
          <select
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value as AppointmentDateFilter)}
          >
            <option value="today-and-upcoming">Today and upcoming</option>
            <option value="today">Today only</option>
            <option value="all">All dates</option>
          </select>
        </label>
      </div>
      {/* Upcoming appointments */}
      <div className="dashboard-panel">
        <div className="dashboard-panel-header">
          <div>
            <p className="dashboard-panel-label">
              APPOINTMENTS
            </p>

            <h3>
              {dateFilter === "today" ? "Today’s Appointments" : "Today and Upcoming"}
            </h3>
          </div>

          <button
            type="button"
            className="dashboard-link"
            onClick={loadAppointments}
          >
            Refresh
          </button>
        </div>

        {loading && (
          <p className="dashboard-muted">
            Loading appointments...
          </p>
        )}

        {!loading &&
          upcomingAppointments.length ===
            0 && (
            <p className="dashboard-muted">
              {dateFilter === "today" ? "No appointments today." : "No appointments today or upcoming."}
            </p>
          )}

        {!loading &&
          upcomingAppointments.length >
            0 && (
            <div className="dashboard-list">
              {upcomingAppointments.map(
                (appointment) => (
                  <div
                    key={appointment.id}
                    className="dashboard-list-row"
                  >
                    <div className="dashboard-list-content">
                      <h2>
                        {appointment.title}
                      </h2>

                      <p>
                        {
                          appointment.participant_name
                        }
                      </p>

                      <p>
                        {
                          appointment.participant_email
                        }
                      </p>

                      <p>
                        {formatDate(
                          appointment.start_time
                        )}{" "}
                        ·{" "}
                        {formatTime(
                          appointment.start_time
                        )}{" "}
                        -{" "}
                        {formatTime(
                          appointment.end_time
                        )}
                      </p>

                      {renderLocation(appointment.location)}

                      <div className="dashboard-list-status">
                        <span
                          className={getStatusClass(
                            appointment.status
                          )}
                        >
                          {appointment.status}
                        </span>
                      </div>
                    </div>

                    {canManage(appointment) && <div className="dashboard-list-actions">
                      <button
                        type="button"
                        className="dashboard-action-edit"
                        onClick={() =>
                          openEditForm(
                            appointment
                          )
                        }
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="dashboard-action-delete"
                        onClick={() =>
                          handleDelete(
                            appointment.id
                          )
                        }
                      >
                        Delete
                      </button>
                    </div>}
                  </div>
                )
              )}
            </div>
          )}
      </div>

      {/* Sent appointments */}
      <div
        className="dashboard-panel"
        style={{ marginTop: "24px" }}
      >
        <div className="dashboard-panel-header">
          <div>
            <p className="dashboard-panel-label">
              COMMUNICATION
            </p>

            <h3>
              Appointments Sent
            </h3>
          </div>
        </div>

        {sentAppointments.length === 0 ? (
          <p className="dashboard-muted">
            No sent appointments for these dates.
          </p>
        ) : (
          <div className="dashboard-list">
            {sentAppointments.map(
              (appointment) => (
                <div
                  key={appointment.id}
                  className="dashboard-list-row"
                >
                  <div className="dashboard-list-content">
                    <h2>
                      {appointment.title}
                    </h2>

                    <p>
                      {
                        appointment.participant_name
                      }
                    </p>

                    <p>
                      {formatDate(
                        appointment.start_time
                      )}{" "}
                      ·{" "}
                      {formatTime(
                        appointment.start_time
                      )}
                    </p>
                    {renderLocation(appointment.location)}
                  </div>

                  {canManage(appointment) && <div className="dashboard-list-actions">
                    <button
                      type="button"
                      className="dashboard-action-edit"
                      onClick={() =>
                        openEditForm(
                          appointment
                        )
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="dashboard-action-delete"
                      onClick={() =>
                        handleDelete(
                          appointment.id
                        )
                      }
                    >
                      Delete
                    </button>
                  </div>}
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Received appointments */}
      <div
        className="dashboard-panel"
        style={{ marginTop: "24px" }}
      >
        <div className="dashboard-panel-header">
          <div>
            <p className="dashboard-panel-label">
              BOOKINGS
            </p>

            <h3>
              Appointments Received
            </h3>
          </div>
        </div>

        {receivedAppointments.length ===
        0 ? (
          <p className="dashboard-muted">
            No received appointments for these dates.
          </p>
        ) : (
          <div className="dashboard-list">
            {receivedAppointments.map(
              (appointment) => (
                <div
                  key={appointment.id}
                  className="dashboard-list-row"
                >
                  <div className="dashboard-list-content">
                    <h2>
                      {appointment.title}
                    </h2>

                    <p>
                      {
                        appointment.participant_name
                      }
                    </p>

                    <p>
                      {
                        appointment.participant_email
                      }
                    </p>

                    <p>
                      {formatDate(
                        appointment.start_time
                      )}{" "}
                      ·{" "}
                      {formatTime(
                        appointment.start_time
                      )}
                    </p>
                    {renderLocation(appointment.location)}

                    <div className="dashboard-list-status">
                      <span
                        className={getStatusClass(
                          appointment.status
                        )}
                      >
                        {appointment.status}
                      </span>
                    </div>
                  </div>

                  {canManage(appointment) && <div className="dashboard-list-actions">
                    <button
                      type="button"
                      className="dashboard-action-edit"
                      onClick={() =>
                        openEditForm(
                          appointment
                        )
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="dashboard-action-delete"
                      onClick={() =>
                        handleDelete(
                          appointment.id
                        )
                      }
                    >
                      Delete
                    </button>
                  </div>}
                </div>
              )
            )}
          </div>
        )}
      </div>
      </>}
    </div>
  );
}