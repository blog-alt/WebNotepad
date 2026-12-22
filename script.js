(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const editor = $("editor"), tabsEl = $("tabs"), fileInput = $("fileInput");
  const nameDialog = $("nameDialog"), fileNameInput = $("fileNameInput");
  const docsKey = "webnotepad.documents.v1", activeKey = "webnotepad.active.v1", themeKey = "webnotepad.theme";
  let docs = [], activeId = null, pendingDownload = false, findMatches = [], findIndex = -1, toastTimer;

  const uid = () => "doc-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const cleanName = (value) => (value || "Untitled").trim().replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").replace(/[. ]+$/g, "").slice(0, 100) || "Untitled";
  const current = () => docs.find(d => d.id === activeId);
  const showToast = (message) => {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  };
  const markSaved = () => { $("saveState").textContent = "All changes saved"; $("saveState").style.color = ""; };
  const setSaving = () => { $("saveState").textContent = "Saving…"; $("saveState").style.color = "#b17a24"; };
  function persist() {
    setSaving();
    try {
      localStorage.setItem(docsKey, JSON.stringify(docs));
      localStorage.setItem(activeKey, activeId || "");
      markSaved();
    } catch (err) {
      $("saveState").textContent = "Browser storage unavailable";
      $("saveState").style.color = "#b45309";
    }
  }
  function makeDoc(name = "Untitled", content = "") {
    return { id: uid(), name, content, updated: Date.now(), dirty: false };
  }
  function renderTabs() {
    tabsEl.replaceChildren();
    docs.forEach(doc => {
      const tab = document.createElement("div");
      tab.className = "tab" + (doc.id === activeId ? " active" : "");
      tab.setAttribute("role", "tab"); tab.setAttribute("aria-selected", String(doc.id === activeId));
      const label = document.createElement("span"); label.className = "tab-name"; label.textContent = doc.name;
      label.title = doc.name; label.addEventListener("click", () => switchDoc(doc.id));
      const dirty = document.createElement("span"); dirty.className = "tab-dirty"; dirty.textContent = doc.dirty ? "•" : "";
      const close = document.createElement("button"); close.className = "tab-close"; close.type = "button"; close.textContent = "×";
      close.setAttribute("aria-label", "Close " + doc.name); close.addEventListener("click", e => { e.stopPropagation(); closeDoc(doc.id); });
      tab.append(label, dirty, close); tab.addEventListener("click", () => switchDoc(doc.id)); tabsEl.append(tab);
    });
    const add = document.createElement("button"); add.className = "add-tab"; add.type = "button"; add.textContent = "+"; add.title = "New document"; add.addEventListener("click", newDoc); tabsEl.append(add);
  }
  function switchDoc(id) {
    if (editor.value !== (current()?.content || "")) syncEditor();
    activeId = id; const doc = current(); if (!doc) return;
    editor.value = doc.content; $("documentTitle").textContent = doc.name;
    renderTabs(); updateCounts(); persist();
  }
  function syncEditor() {
    const doc = current(); if (!doc) return;
    if (doc.content !== editor.value) { doc.content = editor.value; doc.dirty = true; doc.updated = Date.now(); }
    $("documentTitle").textContent = doc.name; renderTabs(); updateCounts();
  }
  function newDoc() {
    const doc = makeDoc(); docs.push(doc); activeId = doc.id;
    editor.value = ""; renderTabs(); $("documentTitle").textContent = doc.name; updateCounts(); persist(); editor.focus();
  }
  function closeDoc(id) {
    const index = docs.findIndex(d => d.id === id); if (index < 0) return;
    if (docs[index].dirty && !confirm(`Close "${docs[index].name}"? Its changes are already saved in this browser.`)) return;
    docs.splice(index, 1);
    if (!docs.length) docs.push(makeDoc());
    if (activeId === id) activeId = docs[Math.min(index, docs.length - 1)].id;
    switchDoc(activeId);
  }
  function updateCounts() {
    const text = editor.value, words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    $("wordCount").textContent = `${words} ${words === 1 ? "word" : "words"}`;
    $("charCount").textContent = `${text.length} ${text.length === 1 ? "character" : "characters"}`;
    const pos = editor.selectionStart, before = text.slice(0, pos), lines = before.split("\n");
    $("lineCount").textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
  }
  function openNameDialog(isDownload) {
    pendingDownload = isDownload;
    const doc = current(); fileNameInput.value = cleanName(doc?.name || "My Notes");
    $("nameDialogTitle").textContent = isDownload ? "Name your download" : "Rename document";
    nameDialog.showModal(); fileNameInput.focus(); fileNameInput.select();
  }
  function downloadNamed(name) {
    syncEditor();
    const blob = new Blob([editor.value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = cleanName(name) + ".txt";
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    const doc = current(); if (doc) { doc.name = cleanName(name); doc.dirty = false; }
    $("documentTitle").textContent = current()?.name || name; renderTabs(); persist(); showToast("Your text file has been downloaded.");
  }
  function openFile() { fileInput.click(); }
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0]; if (!file) return;
    try {
      const content = await file.text();
      const doc = makeDoc(file.name.replace(/\.[^.]+$/, "") || "Untitled", content);
      docs.push(doc); activeId = doc.id; editor.value = content;
      $("documentTitle").textContent = doc.name; renderTabs(); updateCounts(); persist();
      showToast("File opened successfully.");
    } catch { showToast("This file could not be opened."); }
    fileInput.value = "";
  });
  function showFind(replace = false) {
    $("findPanel").hidden = false; $("replaceInput").hidden = !replace;
    $("replaceOne").hidden = !replace; $("replaceAll").hidden = !replace;
    $("findInput").focus(); $("findInput").select(); searchMatches();
  }
  function searchMatches() {
    const query = $("findInput").value; findMatches = []; findIndex = -1;
    if (query) {
      const hay = editor.value.toLocaleLowerCase(), needle = query.toLocaleLowerCase(); let at = 0;
      while ((at = hay.indexOf(needle, at)) !== -1) { findMatches.push(at); at += Math.max(needle.length, 1); }
    }
    $("findCount").textContent = findMatches.length ? `${findIndex + 1 || 1}/${findMatches.length}` : (query ? "0 found" : "");
    if (findMatches.length) selectMatch(0);
  }
  function selectMatch(index) {
    if (!findMatches.length) return;
    findIndex = (index + findMatches.length) % findMatches.length;
    const start = findMatches[findIndex]; editor.focus(); editor.setSelectionRange(start, start + $("findInput").value.length);
    $("findCount").textContent = `${findIndex + 1}/${findMatches.length}`;
  }
  $("findInput").addEventListener("input", searchMatches);
  $("findNext").addEventListener("click", () => selectMatch(findIndex + 1));
  $("findPrev").addEventListener("click", () => selectMatch(findIndex - 1));
  $("closeFind").addEventListener("click", () => { $("findPanel").hidden = true; editor.focus(); });
  $("replaceOne").addEventListener("click", () => {
    if (findIndex < 0 || !findMatches.length) return;
    const start = findMatches[findIndex], end = start + $("findInput").value.length;
    editor.setRangeText($("replaceInput").value, start, end, "select"); syncEditor(); searchMatches();
  });
  $("replaceAll").addEventListener("click", () => {
    const q = $("findInput").value; if (!q) return;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    editor.value = editor.value.replace(new RegExp(escaped, "gi"), $("replaceInput").value);
    syncEditor(); searchMatches(); showToast("All matching text was replaced.");
  });
  function action(name) {
    switch (name) {
      case "new": newDoc(); break;
      case "open": openFile(); break;
      case "save": openNameDialog(true); break;
      case "rename": openNameDialog(false); break;
      case "find": showFind(false); break;
      case "replace": showFind(true); break;
      case "undo": document.execCommand("undo"); syncEditor(); break;
      case "redo": document.execCommand("redo"); syncEditor(); break;
      case "selectAll": editor.focus(); editor.select(); break;
      case "larger": changeFont(2); break;
      case "smaller": changeFont(-2); break;
      case "theme": toggleTheme(); break;
      case "wordWrap": editor.style.whiteSpace = editor.style.whiteSpace === "pre" ? "pre-wrap" : "pre"; break;
    }
  }
  document.querySelectorAll("[data-action]").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".menu-popover").forEach(p => p.classList.remove("open"));
    action(btn.dataset.action);
  }));
  document.querySelectorAll("[data-menu]").forEach(btn => btn.addEventListener("click", () => {
    const target = $(btn.dataset.menu), wasOpen = target.classList.contains("open");
    document.querySelectorAll(".menu-popover").forEach(p => p.classList.remove("open"));
    document.querySelectorAll("[data-menu]").forEach(b => b.classList.remove("active"));
    if (!wasOpen) { target.classList.add("open"); btn.classList.add("active"); }
  }));
  document.addEventListener("click", e => {
    if (!e.target.closest(".menu-bar")) {
      document.querySelectorAll(".menu-popover").forEach(p => p.classList.remove("open"));
      document.querySelectorAll("[data-menu]").forEach(b => b.classList.remove("active"));
    }
  });
  function changeFont(delta) {
    const size = Math.min(24, Math.max(14, Number(getComputedStyle(editor).fontSize.replace("px","")) + delta));
    editor.style.fontSize = size + "px"; $("fontSize").value = String(size);
  }
  $("fontSize").addEventListener("change", e => editor.style.fontSize = e.target.value + "px");
  function toggleTheme() {
    document.body.classList.toggle("dark");
    const dark = document.body.classList.contains("dark");
    $("themeToggle").textContent = dark ? "☀" : "☾";
    localStorage.setItem(themeKey, dark ? "dark" : "light");
  }
  $("themeToggle").addEventListener("click", toggleTheme);
  $("renameButton").addEventListener("click", () => openNameDialog(false));
  $("nameForm").addEventListener("submit", e => {
    if (e.submitter?.value === "cancel") return;
    e.preventDefault();
    const name = cleanName(fileNameInput.value);
    if (pendingDownload) downloadNamed(name);
    else { const doc = current(); if (doc) { doc.name = name; $("documentTitle").textContent = name; renderTabs(); persist(); showToast("Document renamed."); } }
    nameDialog.close();
  });
  editor.addEventListener("input", () => { syncEditor(); persist(); });
  ["keyup","click","select"].forEach(evt => editor.addEventListener(evt, updateCounts));
  editor.addEventListener("keydown", e => {
    if (e.key === "Tab") { e.preventDefault(); editor.setRangeText("    ", editor.selectionStart, editor.selectionEnd, "end"); syncEditor(); }
  });
  document.addEventListener("keydown", e => {
    const mod = e.ctrlKey || e.metaKey; if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === "n") { e.preventDefault(); newDoc(); }
    if (key === "o") { e.preventDefault(); openFile(); }
    if (key === "s") { e.preventDefault(); openNameDialog(true); }
    if (key === "f") { e.preventDefault(); showFind(false); }
    if (key === "h") { e.preventDefault(); showFind(true); }
  });
  try {
    const saved = JSON.parse(localStorage.getItem(docsKey) || "null");
    if (Array.isArray(saved) && saved.length) docs = saved.filter(d => d && typeof d.content === "string" && d.id);
    activeId = localStorage.getItem(activeKey);
    if (!docs.length) docs = [makeDoc()];
    if (!docs.some(d => d.id === activeId)) activeId = docs[0].id;
  } catch { docs = [makeDoc()]; activeId = docs[0].id; }
  if (localStorage.getItem(themeKey) === "dark") { document.body.classList.add("dark"); $("themeToggle").textContent = "☀"; }
  switchDoc(activeId);
})(); 
