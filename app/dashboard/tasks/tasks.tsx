"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { taskMatchesFilter, type TaskFilter } from "@/lib/task-filters";
import CampaignSchedule from "./campaign-schedule";
import { displayDate, johannesburgDate } from "@/lib/campaign-dates";
import { useAuth } from "@/lib/auth-context";
import { useRecordPage } from "@/lib/use-record-page";
import BackToDashboard from "@/components/dashboard/BackToDashboard";

type Project = {
  id: number;
  client_id: number;
  product_id: number | null;
  name: string;
  plan: string;
};

type Product = {
  id: number;
  name: string;
  active: boolean;
};

type ProductService = {
  id: number;
  name: string;
  active: boolean;
};

type ProductServiceAssociation = {
  product_id: number;
  product_service_id: number;
};

type Service = {
  id: number;
  name: string;
  active: boolean;
};

type StaffMember = {
  id: number;
  name: string;
  job_title: string | null;
  active: boolean;
};

type Task = {
  id: number;
  project_id: number | null;
  product_service_id: number | null;
  service_id: number | null;
  assigned_to: number | null;
  task_type: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  notes: string | null;
  created_at: string;
  completed_at: string | null;
  campaign_day_id?: number | null;
};

type TaskForm = {
  project_id: string;
  product_id: string;
  product_service_id: string;
  service_id: string;
  assigned_to: string;
  task_type: "product" | "service" | "daily";
  campaign_day_id: string;
  name: string;
  description: string;
  category: string;
  status: string;
  priority: string;
  due_date: string;
  notes: string;
};

const emptyForm: TaskForm = {
  project_id: "",
  product_id: "",
  product_service_id: "",
  service_id: "",
  assigned_to: "",
  task_type: "product",
  campaign_day_id: "",
  name: "",
  description: "",
  category: "",
  status: "todo",
  priority: "medium",
  due_date: "",
  notes: "",
};

const statuses = [
  "todo",
  "in_progress",
  "blocked",
  "completed",
];

const priorities = [
  "low",
  "medium",
  "high",
  "urgent",
];

const categories = [
  "design",
  "frontend",
  "backend",
  "seo",
  "content",
  "other",
];

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "/api/backend";

const DEVELOPER_PRODUCT_SERVICE_MIN_ID = 2;
const DEVELOPER_PRODUCT_SERVICE_MAX_ID = 18;

const COMMUNICATIONS_PRODUCT_SERVICE_MIN_ID = 19;
const COMMUNICATIONS_PRODUCT_SERVICE_MAX_ID = 28;

type CampaignDay = {
  id: number;
  focus_date: string;
  industry: string;
  campaign_name: string;
  description: string | null;
};

export default function Tasks({ initialView = "overview", initialFilter = "all" }: {
  initialView?: "overview" | "management" | "schedule";
  initialFilter?: TaskFilter;
} = {}) {
  const router = useRouter();
  const [section, setSection] = useState(initialView);
  const [overviewFilter, setOverviewFilter] = useState<TaskFilter>(initialFilter);
  const [completionSaving, setCompletionSaving] = useState<number | null>(null);
  const [today, setToday] = useState(johannesburgDate);
  const [campaigns, setCampaigns] = useState<CampaignDay[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [campaignsError, setCampaignsError] = useState("");
  const { userEmail, staff: currentStaff } = useAuth();
  const isAdmin = currentStaff?.access_level === "admin";
  const isOwner = currentStaff?.access_level === "admin" && userEmail?.trim().toLowerCase() === "info@oatle-technologies.co.za";

  const [tasks, setTasks] = useState<Task[]>([]);
  const [campaignTasks, setCampaignTasks] = useState<Task[]>([]);
  const [campaignTasksLoading, setCampaignTasksLoading] = useState(true);
  const [campaignTasksError, setCampaignTasksError] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productServices, setProductServices] = useState<
    ProductService[]
  >([]);
  const [availableProductServices, setAvailableProductServices] =
    useState<ProductService[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [taskOptionsError, setTaskOptionsError] = useState("");
  const [projectsError, setProjectsError] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [taskView, setTaskView] = useState<"active" | "archive">(initialFilter === "completed" ? "archive" : "active");

  const [form, setForm] = useState<TaskForm>({
    ...emptyForm,
  });

  const [saving, setSaving] = useState(false);
  const [taskOptionsLoaded, setTaskOptionsLoaded] = useState(false);
  const [productServicesLoading, setProductServicesLoading] = useState(false);

  const recordPage = useRecordPage({
    base: "/dashboard/tasks", records: tasks, loading, ready: taskOptionsLoaded && !projectsLoading,
    onNew: () => { if (isOwner) initializeAddForm(); }, onEdit: initializeEditForm,
    onReset: () => { setShowForm(false); },
  });
  const activeSection = recordPage.isDetail ? "management" : section;
  function openAddForm() { recordPage.open("new"); }
  function openEditForm(task: Task) { recordPage.open("edit", task.id); }

  async function loadTasks() {
    if (!userEmail) {
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/tasks`);

      if (!response.ok) {
        throw new Error(
          `Failed to load tasks (${response.status})`
        );
      }

      const data: Task[] = await response.json();

      setTasks(data);
      window.dispatchEvent(new Event("oatle:tasks-changed"));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load tasks"
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadCampaignTasks() {
    if (!userEmail) return;
    setCampaignTasksLoading(true);
    setCampaignTasksError("");
    try {
      const response = await fetch(`${API_URL}/tasks?campaign_only=true`, { cache: "no-store" });
      if (!response.ok) throw new Error("Campaign tasks could not be loaded.");
      setCampaignTasks(await response.json());
    } catch (err) {
      setCampaignTasksError(err instanceof Error ? err.message : "Campaign tasks could not be loaded.");
    } finally {
      setCampaignTasksLoading(false);
    }
  }

  async function loadCampaigns() {
    if (!userEmail) return;
    setCampaignsLoading(true);
    setCampaignsError("");
    try {
      const response = await fetch(`${API_URL}/daily-tasks/campaigns/schedule`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Failed to load campaign schedule (${response.status})`);
      setCampaigns(await response.json());
    } catch (err) {
      setCampaignsError(err instanceof Error ? err.message : "Failed to load campaign schedule");
    } finally {
      setCampaignsLoading(false);
    }
  }

  async function loadProjects() {
    if (!userEmail) {
      return;
    }

    setProjectsLoading(true);
    setProjectsError("");
    try {
      const response = await fetch(`${API_URL}/projects`);

      if (!response.ok) {
        throw new Error(
          `Failed to load projects (${response.status})`
        );
      }

      const data: Project[] = await response.json();

      setProjects(data);
    } catch (err) {
      setProjectsError(
        err instanceof Error
          ? err.message
          : "Failed to load projects"
      );
    } finally {
      setProjectsLoading(false);
    }
  }

  async function loadTaskOptions() {
    if (!userEmail) {
      return;
    }

    try {
      const [
        productsResponse,
        servicesResponse,
        staffResponse,
        productServicesResponse,
      ] = await Promise.all([
        fetch(`${API_URL}/pricing/products`),
        fetch(`${API_URL}/pricing/services`),
        isAdmin
          ? fetch(`${API_URL}/staff`)
          : Promise.resolve(null),
        fetch(`${API_URL}/product-services`),
      ]);

      if (
        !productsResponse.ok ||
        !servicesResponse.ok ||
        (staffResponse && !staffResponse.ok) ||
        !productServicesResponse.ok
      ) {
        throw new Error("Failed to load task options");
      }

      const [
        productsData,
        servicesData,
        staffData,
        productServicesData,
      ] = await Promise.all([
        productsResponse.json(),
        servicesResponse.json(),
        staffResponse
          ? staffResponse.json()
          : Promise.resolve(
              currentStaff
                ? [
                    {
                      id: currentStaff.id,
                      name: currentStaff.name,
                      job_title: null,
                      active: currentStaff.active,
                    },
                  ]
                : []
            ),
        productServicesResponse.json(),
      ]);

      setProducts(productsData);
      setServices(servicesData);
      setStaff(
        (staffData as StaffMember[]).filter(
          (item) => item.active
        )
      );
      setProductServices(
        (productServicesData as ProductService[]).filter(
          (item) => item.active
        )
      );
      setTaskOptionsLoaded(true);
      setTaskOptionsError("");
    } catch (err) {
      setTaskOptionsError(
        err instanceof Error
          ? err.message
          : "Failed to load task options"
      );
    }
  }

  useEffect(() => {
    let cancelled = false;
    const productId = form.product_id;
    const assigneeId = form.assigned_to;
    async function loadProductServices() {
      if (!taskOptionsLoaded) return;
      if (!userEmail) {
        return;
      }

      if (!productId) {
        if (!cancelled) { setAvailableProductServices([]); setProductServicesLoading(false); }
        return;
      }

      setProductServicesLoading(true);
      try {
        const response = await fetch(
          `${API_URL}/product-product-services/product/${productId}`
        );

        if (!response.ok) {
          throw new Error(
            `Failed to load product services (${response.status})`
          );
        }

        const associations: ProductServiceAssociation[] =
          await response.json();

        const associatedProductServiceIds = new Set(
          associations.map(
            (association) =>
              association.product_service_id
          )
        );

        let filteredServices = productServices.filter(
          (productService) =>
            associatedProductServiceIds.has(
              productService.id
            ) && productService.active
        );

        const selectedProduct = products.find(
          (product) => String(product.id) === productId
        );
        const isTrainingProduct = selectedProduct?.name === "Training";

        if (assigneeId && !isTrainingProduct) {
          const selectedStaff = staff.find(
            (member) =>
              member.id === Number(assigneeId)
          );

          const isCommunicationsSpecialist =
            selectedStaff?.job_title
              ?.trim()
              .toLowerCase() ===
            "communications specialist";

          if (isCommunicationsSpecialist) {
            filteredServices =
              filteredServices.filter(
                (service) =>
                  service.id >=
                    COMMUNICATIONS_PRODUCT_SERVICE_MIN_ID &&
                  service.id <=
                    COMMUNICATIONS_PRODUCT_SERVICE_MAX_ID
              );
          } else {
            filteredServices =
              filteredServices.filter(
                (service) =>
                  service.id >=
                    DEVELOPER_PRODUCT_SERVICE_MIN_ID &&
                  service.id <=
                    DEVELOPER_PRODUCT_SERVICE_MAX_ID
              );
          }
        }

        if (cancelled) return;
        setAvailableProductServices(filteredServices);
        setForm((current) => {
          if (current.product_id !== productId || current.assigned_to !== assigneeId) return current;
          if (!current.product_service_id || filteredServices.some((item) => String(item.id) === current.product_service_id)) return current;
          return { ...current, product_service_id: "" };
        });
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Failed to load product services"
        );
      } finally {
        if (!cancelled) setProductServicesLoading(false);
      }
    }
    void loadProductServices();
    return () => { cancelled = true; };
  }, [userEmail, form.product_id, form.assigned_to, productServices, staff, taskOptionsLoaded]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadTasks();
      void loadCampaigns();
      void loadCampaignTasks();
      void loadProjects();
      void loadTaskOptions();
    });
  }, [userEmail, isAdmin, currentStaff?.id]);

  useEffect(() => {
    const timer = setInterval(() => setToday(johannesburgDate()), 30000);
    return () => clearInterval(timer);
  }, []);

  function initializeAddForm() {
    setEditingTask(null);
    setForm({
      ...emptyForm,
      assigned_to: isAdmin
        ? ""
        : currentStaff
        ? String(currentStaff.id)
        : "",
    });
    setAvailableProductServices([]);
    setShowForm(true);
    setError("");
    setTaskOptionsError("");
    setSuccess("");

    void loadTaskOptions();
    void loadProjects();
  }

  function initializeEditForm(task: Task) {
    setEditingTask(task);
    setError("");
    setTaskOptionsError("");
    setSuccess("");

    const selectedProductId =
      task.task_type === "product"
        ? projects.find(
            (project) =>
              project.id === task.project_id
          )?.product_id
        : null;

    setForm({
      project_id: task.project_id
        ? String(task.project_id)
        : "",
      product_id: selectedProductId
        ? String(selectedProductId)
        : "",
      product_service_id: task.product_service_id
        ? String(task.product_service_id)
        : "",
      service_id: task.service_id
        ? String(task.service_id)
        : "",
      assigned_to: task.assigned_to
        ? String(task.assigned_to)
        : "",
      task_type:
        task.task_type === "daily" ? "daily" : task.task_type === "service" ? "service" : "product",
      campaign_day_id: task.campaign_day_id ? String(task.campaign_day_id) : "",
      name: task.name,
      description: task.description ?? "",
      category: task.category ?? "",
      status: task.status,
      priority: task.priority,
      due_date: task.due_date ?? "",
      notes: task.notes ?? "",
    });

    setShowForm(true);

    void loadTaskOptions();


  }

  function closeForm() {
    router.push("/dashboard/tasks?view=management");
    setSection("management");
    setShowForm(false);
    setEditingTask(null);
    setForm({ ...emptyForm });
    setAvailableProductServices([]);
  }

  function handleChange(
    event:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLTextAreaElement>
      | React.ChangeEvent<HTMLSelectElement>
  ) {
    const { name, value } = event.target;

    // Keep independent choices, including when changing the order of selection.
    setForm((current) => ({ ...current, [name]: value }));

  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (form.task_type === "product" && productServicesLoading) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const productServiceName =
        availableProductServices.find(
          (item) =>
            item.id ===
            Number(form.product_service_id)
        )?.name;

      const payload = {
        project_id:
          form.task_type === "product"
            ? Number(form.project_id)
            : null,

        product_service_id:
          form.task_type === "product"
            ? Number(form.product_service_id)
            : null,

        service_id:
          form.task_type === "service"
            ? Number(form.service_id)
            : null,

        assigned_to: form.assigned_to
          ? Number(form.assigned_to)
          : null,

        task_type: form.task_type,

        name:
          form.task_type === "product"
            ? productServiceName ?? ""
            : form.name,

        description:
          form.description || null,

        category:
          form.category || null,

        status: form.status,

        priority: form.priority,

        due_date:
          form.due_date || null,

        notes:
          form.notes || null,
      };

      // Campaign/general tasks use the same editor with their existing API contract.
      // Other task types retain their original payload and endpoints.
      const daily = form.task_type === "daily";
      const progressOnly = daily && !isAdmin;
      const requestPayload = daily ? progressOnly ? {
        status: form.status, notes: form.notes || null,
      } : {
        name: form.name, description: form.description || null,
        assigned_to: Number(form.assigned_to), due_date: form.due_date || null,
        campaign_day_id: form.campaign_day_id ? Number(form.campaign_day_id) : null,
        status: form.status, notes: form.notes || null,
      } : payload;
      const url = daily
        ? `${API_URL}/daily-tasks${editingTask ? `/${editingTask.id}${progressOnly ? "/progress" : ""}` : ""}`
        : editingTask ? `${API_URL}/tasks/${editingTask.id}` : `${API_URL}/tasks`;
      const method = progressOnly ? "PATCH" : editingTask ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        throw new Error(
          `Failed to ${
            editingTask
              ? "update"
              : "create"
          } task (${response.status})`
        );
      }

      const wasEditing = Boolean(editingTask);
      const wasAssigned = Boolean(
        form.assigned_to
      );

      closeForm();

      await loadTasks();

      setSuccess(
        wasEditing
          ? "Task updated successfully."
          : wasAssigned && !daily
          ? "Task created successfully. The assignee has been notified by email."
          : "Task created successfully."
      );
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

  async function handleDelete(taskId: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/tasks/${taskId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(
          `Failed to delete task (${response.status})`
        );
      }

      await loadTasks();

      setSuccess(
        "Task deleted successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete task"
      );
    }
  }

  function getProjectName(
    projectId: number | null
  ) {
    if (projectId === null) {
      return "Not linked";
    }

    const project = projects.find(
      (item) => item.id === projectId
    );

    return project
      ? project.name
      : `Project #${projectId}`;
  }

  function getProductServiceName(
    productServiceId: number | null
  ) {
    if (productServiceId === null) {
      return "Not set";
    }

    return (
      productServices.find(
        (item) =>
          item.id === productServiceId
      )?.name ??
      `Product service #${productServiceId}`
    );
  }

  function getServiceName(
    serviceId: number | null
  ) {
    if (serviceId === null) {
      return "Not set";
    }

    return (
      services.find(
        (item) => item.id === serviceId
      )?.name ??
      `Service #${serviceId}`
    );
  }

  function getStaffName(
    staffId: number | null
  ) {
    if (staffId === null) {
      return "Unassigned";
    }

    return (
      staff.find(
        (item) => item.id === staffId
      )?.name ??
      `Staff #${staffId}`
    );
  }

  function getStatusClass(status: string) {
    switch (status) {
      case "completed":
        return "dashboard-status dashboard-status-completed";

      case "in_progress":
        return "dashboard-status dashboard-status-progress";

      case "blocked":
        return "dashboard-status dashboard-status-blocked";

      case "todo":
      default:
        return "dashboard-status dashboard-status-todo";
    }
  }

  function getPriorityClass(priority: string) {
    switch (priority) {
      case "urgent":
        return "dashboard-priority dashboard-priority-urgent";

      case "high":
        return "dashboard-priority dashboard-priority-high";

      case "medium":
        return "dashboard-priority dashboard-priority-medium";

      case "low":
      default:
        return "dashboard-priority dashboard-priority-low";
    }
  }

  function formatStatus(status: string) {
    return status.replace("_", " ");
  }

  function formatPriority(priority: string) {
    return priority;
  }

  function isCampaignTask(task: Pick<Task, "task_type" | "project_id" | "campaign_day_id">) {
    return task.task_type === "daily" && (
      projects.some(project => project.id === task.project_id && project.name.trim().toLowerCase() === "demo marketing") ||
      campaigns.some(day => day.id === task.campaign_day_id && day.campaign_name === "October 2026 Demo Website Campaign")
    );
  }

  async function toggleCampaignComplete(id: number, complete: boolean) {
    const task = campaignTasks.find(task => task.id === id);
    if (!task || !isCampaignTask(task) || completionSaving !== null || (!isAdmin && task.assigned_to !== currentStaff?.id)) return;
    setCompletionSaving(id);
    setError("");
    try {
      const response = await fetch(`${API_URL}/daily-tasks/${id}/progress`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: complete ? "completed" : "todo" }),
      });
      if (!response.ok) throw new Error("Completion could not be saved. Please try again.");
      const saved = await response.json();
      setCampaignTasks(current => current.map(item => item.id === id ? { ...item, status: saved.status, completed_at: saved.completed_at } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Completion could not be saved. Please try again.");
    } finally {
      setCompletionSaving(null);
    }
  }

  function refreshTasks() {
    void loadProjects();
    void loadTasks();
    void loadTaskOptions();


  }

  const assignedTasks = tasks.filter(
    (task) => {
      if (!assigneeFilter) {
        return true;
      }

      if (
        assigneeFilter === "unassigned"
      ) {
        return task.assigned_to === null;
      }

      return (
        task.assigned_to ===
        Number(assigneeFilter)
      );
    }
  );

  // Completion determines archive membership; task records remain unchanged.
  const archivedCount = assignedTasks.filter((task) => task.status === "completed").length;
  const activeCount = assignedTasks.length - archivedCount;
  const visibleTasks = assignedTasks.filter(task => overviewFilter === "all"
    ? taskView === "archive" ? task.status === "completed" : task.status !== "completed"
    : taskMatchesFilter(task, overviewFilter, today)); const priorityRank: Record<string, number> = { urgent: 4, high: 3, medium: 2, low: 1 }; const orderedVisibleTasks = taskView === "archive" ? visibleTasks : [...visibleTasks].sort((a, b) => { const dueOrder = (task: Task) => !task.due_date ? 3 : task.due_date < today ? 0 : task.due_date === today ? 1 : 2; const groupDifference = dueOrder(a) - dueOrder(b); if (groupDifference !== 0) return groupDifference; if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date); const priorityDifference = (priorityRank[b.priority] ?? 0) - (priorityRank[a.priority] ?? 0); if (priorityDifference !== 0) return priorityDifference; return a.created_at.localeCompare(b.created_at); });

  const completedCount = tasks.filter(task => taskMatchesFilter(task, "completed", today)).length;
  const overdueCount = tasks.filter(task => taskMatchesFilter(task, "overdue", today)).length;
  const todayTasks = tasks.filter(task => task.due_date === today);

  return (
    <div className="tasks-workspace">
      {recordPage.isDetail ? recordPage.header : <BackToDashboard />}
      {!recordPage.isDetail && <>
        <header className="dashboard-header">
          <div><p className="dashboard-eyebrow">OATLE TECHNOLOGIES</p><h1>Tasks</h1></div>
        </header>
        <nav className="dashboard-task-views tasks-section-tabs" aria-label="Tasks sections">
          <button type="button" aria-pressed={activeSection === "overview"} onClick={() => setSection("overview")}>Daily Overview</button>
          <button type="button" aria-pressed={activeSection === "management"} onClick={() => setSection("management")}>Task Management</button>
          <button type="button" aria-pressed={activeSection === "schedule"} onClick={() => setSection("schedule")}>Campaign Schedule</button>
        </nav>
      </>}

      {activeSection === "overview" && <section aria-label="Daily Overview">
        <p className="dashboard-subtitle">{displayDate(today)} · Africa/Johannesburg</p>
        {error && <p className="dashboard-form-error" role="alert">{error}</p>}
        {loading ? <p role="status">Loading tasks…</p> : <>
          <div className="dashboard-stats tasks-overview-stats">
            <Link className="dashboard-card tasks-summary-link" href="/dashboard/tasks?view=management&filter=completed" aria-label="View completed tasks"><p>Completed</p><h2>{completedCount}</h2></Link>
            <Link className="dashboard-card tasks-summary-link" href="/dashboard/tasks?view=management&filter=outstanding" aria-label="View outstanding tasks"><p>Outstanding</p><h2>{tasks.length - completedCount}</h2></Link>
            <Link className="dashboard-card tasks-summary-link" href="/dashboard/tasks?view=management&filter=overdue" aria-label="View overdue tasks"><p>Overdue</p><h2>{overdueCount}</h2></Link>
            <Link className="dashboard-card tasks-summary-link" href="/dashboard/tasks?view=management&filter=blocked" aria-label="View blocked tasks"><p>Blocked</p><h2>{tasks.filter(task => taskMatchesFilter(task, "blocked", today)).length}</h2></Link>
          </div>
          <div className="dashboard-panel">
            <div className="dashboard-panel-header"><div><p className="dashboard-panel-label">TODAY</p><h3>Tasks due today</h3></div></div>
            {todayTasks.length === 0 ? <p className="dashboard-empty">No tasks due today.</p> : <ul className="tasks-today-list">{todayTasks.map(task => <li key={task.id}>
              <Link className="dashboard-link" href={`/dashboard/tasks/${task.id}/view`} aria-label={`Open ${task.name} in Task Management`}>{task.name}</Link><span className={getStatusClass(task.status)}>{isCampaignTask(task) ? task.status === "completed" ? "Complete" : "Not complete" : formatStatus(task.status)}</span>
            </li>)}</ul>}
          </div>
        </>}
      </section>}

      {activeSection === "schedule" && <CampaignSchedule
        campaigns={campaigns} tasks={campaignTasks} isAdmin={isAdmin} loading={campaignsLoading || campaignTasksLoading}
        error={campaignsError || campaignTasksError || error} today={today} apiUrl={API_URL} onRefresh={async () => { await Promise.all([loadCampaigns(), loadCampaignTasks()]); }}
        onComplete={toggleCampaignComplete} completionSaving={completionSaving}
      />}

      {activeSection === "management" && <>

      {isOwner && <div className="dashboard-page-actions">
        <button
          type="button"
          className="dashboard-button dashboard-button-primary"
          onClick={openAddForm}
        >
          + Add Task
        </button>
      </div>}

      {recordPage.action === "new" && !isOwner && <p role="alert">Only Vinolia can add tasks.</p>}
      {success && (
        <div className="dashboard-panel dashboard-success">
          <p>{success}</p>
        </div>
      )}

      {showForm && (
        <div className="dashboard-panel dashboard-form-panel">
          <div className="dashboard-panel-header">
            <div>
              <p className="dashboard-panel-label">
                {editingTask
                  ? "EDIT TASK"
                  : "NEW TASK"}
              </p>

              <h3>
                {editingTask
                  ? "Edit Task"
                  : "Add Task"}
              </h3>
            </div>
          </div>

          {taskOptionsError && (
            <p className="dashboard-form-error">
              {taskOptionsError}
            </p>
          )}

          {projectsError && <p className="dashboard-form-error" role="alert">Projects could not load. <button type="button" onClick={() => void loadProjects()}>Retry projects</button></p>}
          <form onSubmit={handleSubmit}>
            <div className="dashboard-form-grid dashboard-task-form-grid">
              <label className="dashboard-task-form-row"><span>Task type</span><select
                name="task_type"
                disabled={editingTask?.task_type === "daily"}
                value={form.task_type}
                onChange={handleChange}
                required
              >
                <option value="product">
                  Product task
                </option>

                <option value="service">
                  Service task
                </option>
                <option value="daily" disabled={Boolean(editingTask && editingTask.task_type !== "daily")}>Campaign / general task</option>
              </select></label>

              {form.task_type ===
              "product" ? (
                <>
                  <label className="dashboard-task-form-row"><span>Product</span><select
                    name="product_id"
                    value={form.product_id}
                    onChange={handleChange}
                    required
                  >
                    <option value="">
                      Select Product
                    </option>

                    {products.map(
                      (product) => (
                        <option
                          key={product.id}
                          value={product.id}
                        >
                          {product.name}
                        </option>
                      )
                    )}
                  </select></label>

                  <label className="dashboard-task-form-row"><span>Project</span><select
                    name="project_id"
                    disabled={projectsLoading || Boolean(projectsError)}
                    value={form.project_id}
                    onChange={handleChange}
                    required
                  >
                    <option value="">
                      {projectsLoading ? "Loading projects…" : projectsError ? "Projects unavailable" : projects.length ? "Select Project" : "No projects available"}
                    </option>

                    {projects.map(
                      (project) => (
                        <option
                          key={project.id}
                          value={project.id}
                        >
                          {project.name}
                        </option>
                      )
                    )}
                  </select></label>

                  <label className="dashboard-task-form-row"><span>Product task</span><select
                    name="product_service_id"
                    value={
                      form.product_service_id
                    }
                    onChange={handleChange}
                    required
                    disabled={
                      !form.product_id || productServicesLoading
                    }
                  >
                    <option value="">
                      {productServicesLoading ? "Loading tasks…" : form.product_id
                        ? "Select Product Service"
                        : "Select a Product first"}
                    </option>

                    {availableProductServices.map(
                      (productService) => (
                        <option
                          key={
                            productService.id
                          }
                          value={
                            productService.id
                          }
                        >
                          {
                            productService.name
                          }
                        </option>
                      )
                    )}
                  </select></label>
                </>
              ) : form.task_type === "service" ? (
                <label className="dashboard-task-form-row"><span>Service</span><select
                  name="service_id"
                  value={form.service_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    Select Service
                  </option>

                  {services.map(
                    (service) => (
                      <option
                        key={service.id}
                        value={service.id}
                      >
                        {service.name}
                      </option>
                    )
                  )}
                </select></label>
              ) : null}

              {form.task_type === "daily" && <label className="dashboard-task-form-row"><span>Campaign day (optional)</span><select
                name="campaign_day_id" value={form.campaign_day_id} onChange={handleChange} disabled={!isAdmin || campaignsLoading}
              ><option value="">No campaign</option>{campaigns.map(day => <option key={day.id} value={day.id}>{displayDate(day.focus_date)} · {day.industry}</option>)}</select></label>}

              <label className="dashboard-form-field dashboard-task-form-row">
                <span>Assignee</span>

                <select
                  name="assigned_to"
                  value={form.assigned_to}
                  onChange={handleChange}
                  disabled={!isAdmin}
                  required={form.task_type === "daily"}
                >
                  <option value="">
                    Unassigned
                  </option>

                  {staff.map(
                    (member) => (
                      <option
                        key={member.id}
                        value={member.id}
                      >
                        {member.name}
                      </option>
                    )
                  )}
                </select>

                {form.assigned_to && form.task_type !== "daily" && (
                  <small className="dashboard-form-hint">
                    📧 Email notification will
                    be sent automatically.
                  </small>
                )}
              </label>

              {form.task_type !== "product" && (
                <label className="dashboard-task-form-row"><span>Task name</span><input
                  name="name"
                  disabled={form.task_type === "daily" && !isAdmin}
                  placeholder="Task Name"
                  value={form.name}
                  onChange={handleChange}
                  required
                /></label>
              )}

              {form.task_type !== "daily" && <label className="dashboard-task-form-row"><span>Category</span><select
                name="category"
                value={form.category}
                onChange={handleChange}
              >
                <option value="">
                  Select Category
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>
                  )
                )}
              </select></label>}

              {isCampaignTask(editingTask ?? { task_type: form.task_type, project_id: Number(form.project_id) || null, campaign_day_id: Number(form.campaign_day_id) || null }) ? <label className="tasks-completion-check">
                <input type="checkbox" checked={form.status === "completed"} onChange={event => setForm(current => ({ ...current, status: event.target.checked ? "completed" : "todo" }))} />
                <span>Complete</span>
              </label> : <label className="dashboard-task-form-row"><span>Status</span><select
                name="status"
                value={form.status}
                onChange={handleChange}
                required
              >
                {statuses.map(
                  (status) => (
                    <option
                      key={status}
                      value={status}
                    >
                      {formatStatus(status)}
                    </option>
                  )
                )}
              </select></label> }

              {form.task_type !== "daily" && <label className="dashboard-task-form-row"><span>Priority</span><select
                name="priority"
                value={form.priority}
                onChange={handleChange}
                required
              >
                {priorities.map(
                  (priority) => (
                    <option
                      key={priority}
                      value={priority}
                    >
                      {formatPriority(priority)}
                    </option>
                  )
                )}
              </select></label>}

              <label className="dashboard-task-form-row"><span>Due date</span><input
                name="due_date"
                disabled={form.task_type === "daily" && !isAdmin}
                type="date"
                value={form.due_date}
                onChange={handleChange}
              /></label>
            </div>

            <label className="dashboard-task-form-row"><span>Description</span><textarea
              name="description"
              disabled={form.task_type === "daily" && !isAdmin}
              placeholder="Task Description"
              value={form.description}
              onChange={handleChange}
              rows={4}
              className="dashboard-form-textarea"
            /></label>

            <label className="dashboard-task-form-row"><span>Notes</span><textarea
              name="notes"
              placeholder="Notes"
              value={form.notes}
              onChange={handleChange}
              rows={4}
              className="dashboard-form-textarea"
            /></label>

            <div className="dashboard-form-actions">
              <button
                type="submit"
                className="dashboard-button dashboard-button-primary"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingTask
                  ? "Update Task"
                  : "Create Task"}
              </button>

              <button
                type="button"
                className="dashboard-button dashboard-button-secondary"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {error && (
        <div className="dashboard-panel dashboard-error">
          <p>{error}</p>
        </div>
      )}

      {recordPage.showList && <>
      {overviewFilter !== "all" && <p className="dashboard-form-hint">Showing {overviewFilter} tasks{!loading && ` (${visibleTasks.length})`}. <Link className="dashboard-link" href="/dashboard/tasks?view=management">Clear task filter</Link></p>}
      <div className="dashboard-panel">
        <div className="dashboard-panel-header">
          <div>
            <p className="dashboard-panel-label">
              TASK MANAGEMENT
            </p>

            <h3>{overviewFilter !== "all" ? `${overviewFilter.charAt(0).toUpperCase()}${overviewFilter.slice(1)} tasks` : taskView === "archive" ? "Archived tasks" : "Active tasks"}</h3>
          </div>

          <div className="dashboard-panel-actions">
            <select
              aria-label="Filter tasks by assignee"
              value={assigneeFilter}
              onChange={(event) =>
                setAssigneeFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                {isAdmin ? "All Staff" : "My tasks"}
              </option>

              {staff.map(
                (member) => (
                  <option
                    key={member.id}
                    value={member.id}
                  >
                    {member.name}
                  </option>
                )
              )}

              {isAdmin && (
                <option value="unassigned">
                  Unassigned
                </option>
              )}
            </select>

            <button
              type="button"
              className="dashboard-button dashboard-button-secondary"
              onClick={refreshTasks}
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="dashboard-task-views" role="group" aria-label="Task view">
          <button type="button" aria-pressed={taskView === "active"} onClick={() => { setOverviewFilter("all"); setTaskView("active"); }}>
            Active{!loading && ` (${activeCount})`}
          </button>
          <button type="button" aria-pressed={taskView === "archive"} onClick={() => { setOverviewFilter("all"); setTaskView("archive"); }}>
            Archive{!loading && ` (${archivedCount})`}
          </button>
        </div>
        {taskView === "archive" && <p className="dashboard-form-hint">Completed tasks are kept here automatically. Edit a task and change its status to reopen it.</p>} {taskView === "active" && <p className="dashboard-form-hint">Sorted by due date: overdue tasks first, then today, upcoming tasks, and tasks without a due date.</p>}

        {loading && (
          <p>Loading tasks...</p>
        )}

        {!loading &&
          visibleTasks.length ===
            0 && (
            <p>{taskView === "archive" ? "No completed tasks in this archive." : "No active tasks. Completed tasks are in Archive."}</p>
          )}

        {!loading &&
          visibleTasks.length >
            0 && (
            <div className="dashboard-list">
              {orderedVisibleTasks.filter(item => !recordPage.isDetail || item.id === recordPage.id).map(
                (task) => (
                  <div
                    key={task.id}
                    className="dashboard-list-item dashboard-task-item"
                  >
                    <div className="dashboard-list-content">
                      <h2 className="dashboard-list-title">
                        {task.name}
                      </h2>

                      <p>
                        Project:{" "}
                        {getProjectName(
                          task.project_id
                        )}
                      </p>

                      <p>
                        Type:{" "}
                        {task.task_type ===
                        "product"
                          ? "Product"
                          : task.task_type === "daily" ? "Campaign / general" : "Service"}
                      </p>

                      {task.task_type !== "daily" && <p>
                        {task.task_type ===
                        "product"
                          ? `Product service: ${getProductServiceName(
                              task.product_service_id
                            )}`
                          : `Service: ${getServiceName(
                              task.service_id
                            )}`}
                      </p>}

                      <p>
                        Assigned to:{" "}
                        {getStaffName(
                          task.assigned_to
                        )}
                      </p>

                      <p>
                        Category:{" "}
                        {task.category ||
                          "Not set"}
                      </p>

                      <div className="dashboard-task-meta">
                        {isCampaignTask(task) ? <label className="tasks-completion-check">
                          <input type="checkbox" aria-label={`Complete ${task.name}`} checked={task.status === "completed"}
                            disabled={completionSaving !== null || (!isAdmin && task.assigned_to !== currentStaff?.id)}
                            onChange={event => void toggleCampaignComplete(task.id, event.target.checked)} />
                          <span>Complete</span>{completionSaving === task.id && <small role="status">Saving…</small>}
                        </label> : <>
                        <span className="dashboard-meta-label">
                          Status
                        </span>

                        <span
                          className={getStatusClass(
                            task.status
                          )}
                        >
                          {formatStatus(
                            task.status
                          )}
                        </span>

                        </>}

                        <span className="dashboard-meta-label">
                          Priority
                        </span>

                        <span
                          className={getPriorityClass(
                            task.priority
                          )}
                        >
                          {formatPriority(
                            task.priority
                          )}
                        </span>
                      </div>

                      {task.description && (
                        <p>
                          {
                            task.description
                          }
                        </p>
                      )}

                      {task.due_date && (
                        <p>
                          Due date:{" "}
                          {task.status !== "completed" && task.due_date < today ? `Overdue · ${task.due_date}` : task.due_date === today ? `Today · ${task.due_date}` : task.due_date}
                        </p>
                      )}

                      {task.completed_at && (
                        <p>
                          Completed:{" "}
                          {
                            task.completed_at
                          }
                        </p>
                      )}

                      {task.notes && (
                        <p>
                          {task.notes}
                        </p>
                      )}
                    </div>

                    {!isCampaignTask(task) && <div className="dashboard-list-actions">
                      <button
                        type="button"
                        className="dashboard-button dashboard-button-edit"
                        onClick={() =>
                          openEditForm(
                            task
                          )
                        }
                      >
                        Edit
                      </button>

                      {isOwner && <button
                        type="button"
                        className="dashboard-button dashboard-button-delete"
                        onClick={() =>
                          handleDelete(
                            task.id
                          )
                        }
                      >
                        Delete
                      </button>}
                    </div>}
                  </div>
                )
              )}
            </div>
          )}
      </div>
      </>}
      </>}
    </div>
  );
}                                     
