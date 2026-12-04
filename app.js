// Taskflow — task state, rendering and LocalStorage persistence.
const STORAGE_KEY = "taskflow_tasks_v1";

let tasks = loadTasks();
let currentFilter = "all";

const form = document.getElementById("taskForm");
const input = document.getElementById("taskInput");
const list = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const toast = document.getElementById("toast");

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    // Keep only valid task objects so unexpected storage data cannot break the app.
    return saved.filter(task =>
      task &&
      (typeof task.id === "number" || typeof task.id === "string") &&
      typeof task.text === "string" &&
      typeof task.done === "boolean"
    );
  } catch (error) {
    console.warn("Could not read saved tasks. Starting with an empty list.", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    updateStorageStatus(true);
  } catch (error) {
    console.error("Could not save tasks.", error);
    updateStorageStatus(false);
    showToast("Could not save tasks in this browser.");
  }
}

function updateStorageStatus(saved) {
  const status = document.querySelector(".storage-status span:last-child");
  if (status) status.textContent = saved ? "Saved on this device" : "Storage unavailable";
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

function getVisibleTasks() {
  if (currentFilter === "active") return tasks.filter(task => !task.done);
  if (currentFilter === "done") return tasks.filter(task => task.done);
  return tasks;
}

function createTaskElement(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.done ? " done" : ""}`;
  item.dataset.id = String(task.id);

  const checkbox = document.createElement("button");
  checkbox.type = "button";
  checkbox.className = "task-check";
  checkbox.dataset.action = "toggle";
  checkbox.setAttribute("aria-label", task.done ? `Mark ${task.text} active` : `Complete ${task.text}`);
  checkbox.setAttribute("aria-pressed", String(task.done));
  checkbox.textContent = "✓";

  const text = document.createElement("span");
  text.className = "task-text";
  // textContent treats user input as text and prevents HTML/script injection.
  text.textContent = task.text;

  const date = document.createElement("span");
  date.className = "task-date";
  date.textContent = task.createdAt || "";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete-button";
  remove.dataset.action = "delete";
  remove.setAttribute("aria-label", `Delete ${task.text}`);
  remove.title = "Delete task";
  remove.textContent = "×";

  item.append(checkbox, text, date, remove);
  return item;
}

function render() {
  list.replaceChildren();
  const visibleTasks = getVisibleTasks();

  visibleTasks.forEach(task => list.append(createTaskElement(task)));

  const completed = tasks.filter(task => task.done).length;
  const remaining = tasks.length - completed;
  const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  document.getElementById("taskTotal").textContent = `(${tasks.length})`;
  document.getElementById("sidebarCount").textContent = String(remaining);
  document.getElementById("allCount").textContent = String(tasks.length);
  document.getElementById("activeCount").textContent = String(remaining);
  document.getElementById("doneCount").textContent = String(completed);
  document.getElementById("completedSummary").textContent = `${completed} completed`;
  document.getElementById("remainingSummary").textContent = `${remaining} remaining`;
  document.getElementById("progressPercent").textContent = `${percent}%`;
  document.getElementById("progressFill").style.width = `${percent}%`;

  const progressMessage = tasks.length === 0
    ? "Let's get started!"
    : remaining === 0 ? "Amazing! Everything is complete." : "Keep going, you're doing great.";
  document.getElementById("progressMessage").textContent = progressMessage;

  const isEmpty = visibleTasks.length === 0;
  emptyState.hidden = !isEmpty;
  if (isEmpty) {
    const title = document.getElementById("emptyTitle");
    const message = document.getElementById("emptyMessage");
    if (currentFilter === "active" && tasks.length > 0) {
      title.textContent = "No active tasks";
      message.textContent = "All your tasks are completed. Nice work!";
    } else if (currentFilter === "done" && tasks.length > 0) {
      title.textContent = "Nothing completed yet";
      message.textContent = "Complete a task and it will appear here.";
    } else {
      title.textContent = "Your list is clear";
      message.textContent = "Add a task above and make today count.";
    }
  }

  document.querySelectorAll(".filter-button").forEach(button => {
    const selected = button.dataset.filter === currentFilter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.getElementById("clearCompleted").disabled = completed === 0;
}

function addTask(text) {
  const cleanText = text.trim();
  if (!cleanText) {
    showToast("Please enter a task first.");
    input.focus();
    return;
  }

  tasks.unshift({
    id: Date.now() + Math.random(),
    text: cleanText,
    done: false,
    createdAt: new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" })
  });

  currentFilter = "all";
  input.value = "";
  saveTasks();
  render();
  input.focus();
  showToast("Task added successfully.");
}

form.addEventListener("submit", event => {
  event.preventDefault();
  addTask(input.value);
});

// Event delegation: one listener handles all task check and delete buttons.
list.addEventListener("click", event => {
  const actionButton = event.target.closest("button[data-action]");
  if (!actionButton) return;

  const item = actionButton.closest(".task-item");
  if (!item) return;

  const taskId = item.dataset.id;
  const task = tasks.find(entry => String(entry.id) === taskId);
  if (!task) return;

  if (actionButton.dataset.action === "toggle") {
    task.done = !task.done;
    showToast(task.done ? "Task completed!" : "Task moved back to active.");
  } else if (actionButton.dataset.action === "delete") {
    tasks = tasks.filter(entry => String(entry.id) !== taskId);
    showToast("Task deleted.");
  }

  saveTasks();
  render();
});

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    render();
  });
});

document.getElementById("clearCompleted").addEventListener("click", () => {
  const completedCount = tasks.filter(task => task.done).length;
  if (!completedCount) return;
  tasks = tasks.filter(task => !task.done);
  saveTasks();
  render();
  showToast(`${completedCount} completed task${completedCount === 1 ? "" : "s"} cleared.`);
});

function setDateLabels() {
  const now = new Date();
  document.getElementById("todayLabel").textContent =
    now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  document.getElementById("dateDay").textContent = now.getDate();
  document.getElementById("dateMonth").textContent =
    now.toLocaleDateString(undefined, { month: "short" });
  document.getElementById("year").textContent = now.getFullYear();
}

setDateLabels();
render();
