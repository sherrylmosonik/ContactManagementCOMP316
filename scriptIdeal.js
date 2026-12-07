// ---------- Data (saved in the browser so contacts survive a refresh) ----------
const STORAGE_KEY = "contacts-v1";
let contacts = loadContacts();

function loadContacts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts)); } catch (e) { /* storage unavailable */ }
  document.getElementById("count-badge").textContent = contacts.length;
}

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
const VIEWS = ["view-contacts", "add-contact-form", "search-contact", "delete-contact", "exit-message"];

// Stops names/emails from being treated as HTML
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function initials(name) {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// Same name always gets the same avatar colour
function avatarColor(name) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${hash}, 45%, 36%)`;
}

function highlight(text, query) {
  const safe = escapeHtml(text);
  if (!query) return safe;
  const q = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${q})`, "ig"), "<mark>$1</mark>");
}

let toastTimer;
function toast(text) {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = "message " + type;
}

function clearMessages() {
  const el = $("add-message");
  el.textContent = "";
  el.className = "message hidden";
  $("name").classList.remove("invalid");
  $("email").classList.remove("invalid");
  $("phone").classList.remove("invalid");
}

// "+254" + "712345678" -> "+254 712 345 678"
function formatPhone(code, digits) {
  return `${code} ${digits.replace(/(\d{3})(?=\d)/g, "$1 ")}`;
}

// ---------- Navigation ----------
function showView(id) {
  VIEWS.forEach(v => $(v).classList.add("hidden"));
  $(id).classList.remove("hidden");
  document.querySelectorAll(".nav-btn").forEach(btn =>
    btn.classList.toggle("active", btn.dataset.view === id));
  clearMessages();

  if (id === "view-contacts") renderContactsList();
  if (id === "delete-contact") renderDeleteList();
  if (id === "add-contact-form") $("name").focus();
  if (id === "search-contact") { $("search-input").focus(); performSearch(); }
}

// Same names as the original menu, so each menu option still has its function
function showAddContact()    { showView("add-contact-form"); }
function showDeleteContact() { showView("delete-contact"); }
function viewContacts()      { showView("view-contacts"); }
function showSearch()        { showView("search-contact"); }
function exitApp()           { showView("exit-message"); }
function backToMenu()        { showView("view-contacts"); }

// ---------- Rendering ----------
function contactRow(contact, query, withDelete, index) {
  return `
    <article class="contact">
      <div class="avatar" style="background:${avatarColor(contact.name)}" aria-hidden="true">${escapeHtml(initials(contact.name))}</div>
      <div class="info">
        <h3>${highlight(contact.name, query)}</h3>
        <p><a href="mailto:${escapeHtml(contact.email)}">${highlight(contact.email, query)}</a></p>
        ${contact.phone ? `<p class="phone"><a href="tel:${escapeHtml(contact.phone.replace(/\s/g, ""))}">${highlight(contact.phone, query)}</a></p>` : ""}
      </div>
      ${withDelete ? `<button class="delete" data-index="${index}">Delete</button>` : ""}
    </article>`;
}

function emptyState(text, withAddButton) {
  return `<div class="empty"><p>${text}</p>${
    withAddButton ? `<button class="primary" data-view="add-contact-form">Add a contact</button>` : ""}</div>`;
}

function sortedContacts() {
  return contacts
    .map((c, index) => ({ ...c, index }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function renderContactsList() {
  const list = sortedContacts();
  $("contacts-list").innerHTML = list.length
    ? list.map(c => contactRow(c, "", false)).join("")
    : emptyState("No contacts yet. Add your first one to get started.", true);
}

function renderDeleteList() {
  const list = sortedContacts();
  $("delete-list").innerHTML = list.length
    ? list.map(c => contactRow(c, "", true, c.index)).join("")
    : emptyState("There are no contacts to delete.", false);
}

function performSearch() {
  const query = $("search-input").value.trim();
  const q = query.toLowerCase();
  const results = sortedContacts().filter(c =>
    c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) ||
    (c.phone || "").replace(/\s/g, "").includes(q.replace(/\s/g, "")));

  $("search-status").textContent = query
    ? `${results.length} ${results.length === 1 ? "match" : "matches"} for "${query}"`
    : `${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"} in total`;

  $("search-results").innerHTML = results.length
    ? results.map(c => contactRow(c, query, false)).join("")
    : emptyState("No contacts match your search. Try a different name or email.", false);
}

// ---------- Actions ----------
function saveContact() {
  const nameEl = $("name");
  const emailEl = $("email");
  const name = nameEl.value.trim();
  const email = emailEl.value.trim();
  const phoneEl = $("phone");
  const digits = phoneEl.value.replace(/[\s\-()]/g, "").replace(/^0+/, "");
  const code = $("country").value;
  const messageEl = $("add-message");
  clearMessages();

  if (!name || !email) {
    (!name ? nameEl : emailEl).classList.add("invalid");
    (!name ? nameEl : emailEl).focus();
    showMessage(messageEl, "Enter both a name and an email address.", "error");
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    emailEl.classList.add("invalid");
    emailEl.focus();
    showMessage(messageEl, "Enter a valid email, like name@example.com.", "error");
    return;
  }

  if (contacts.some(c => c.email.toLowerCase() === email.toLowerCase())) {
    emailEl.classList.add("invalid");
    emailEl.focus();
    showMessage(messageEl, "A contact with this email already exists.", "error");
    return;
  }

  if (phoneEl.value.trim() && !/^\d{6,12}$/.test(digits)) {
    phoneEl.classList.add("invalid");
    phoneEl.focus();
    showMessage(messageEl, "Enter the phone number using digits only (6 to 12 digits), without the country code.", "error");
    return;
  }

  const phone = digits ? formatPhone(code, digits) : "";
  if (phone && contacts.some(c => c.phone === phone)) {
    phoneEl.classList.add("invalid");
    phoneEl.focus();
    showMessage(messageEl, "A contact with this phone number already exists.", "error");
    return;
  }

  contacts.push({ name, email, phone });
  persist();
  nameEl.value = "";
  emailEl.value = "";
  phoneEl.value = "";
  showView("view-contacts");
  toast(`${name} added`);
}

// Two-step delete: first click asks, second click confirms (no pop-up boxes)
function handleDeleteClick(btn) {
  if (!btn.classList.contains("confirming")) {
    btn.classList.add("confirming");
    btn.textContent = "Confirm?";
    setTimeout(() => {
      if (btn.isConnected) { btn.classList.remove("confirming"); btn.textContent = "Delete"; }
    }, 3000);
    return;
  }
  const [removed] = contacts.splice(Number(btn.dataset.index), 1);
  persist();
  renderDeleteList();
  toast(`${removed.name} deleted`);
}

// ---------- Events ----------
document.addEventListener("click", e => {
  const del = e.target.closest("button.delete");
  if (del) return handleDeleteClick(del);
  const nav = e.target.closest("[data-view]");
  if (nav) showView(nav.dataset.view);
});

$("contact-form").addEventListener("submit", e => { e.preventDefault(); saveContact(); });
$("search-input").addEventListener("input", performSearch);

// ---------- Start ----------
persist();
showView("view-contacts");
