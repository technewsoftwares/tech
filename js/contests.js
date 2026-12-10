(() => {
    "use strict";

    // Demo-only password. Browser-side passwords are visible to visitors and are not secure authentication.
    const ADMIN_PASSWORD = "TNS2027";
    const STORAGE_KEY = "tns-contests-v1";
    const now = new Date();
    const defaultContests = [{
        id: "tns-innovation-challenge",
        title: "TNS Innovation Challenge 2027",
        category: "Innovation",
        description: "Design a practical digital solution that helps solve a meaningful challenge in your community.",
        bannerUrl: "",
        mode: "Online",
        teamSize: "1–4 participants",
        eligibility: "Open to students and early-career innovators. Teams of up to four are welcome.",
        problemStatement: "How might technology make everyday services more accessible, efficient, or sustainable?",
        objectives: "Create a user-focused prototype, demonstrate a clear impact, and communicate how your solution can be implemented.",
        technologies: "Any suitable technology. Clearly identify third-party tools and services used.",
        registrationStart: "2026-12-10",
        registrationDeadline: "2027-02-10",
        submissionDeadline: "2027-02-24",
        presentationDate: "2027-03-06",
        presentationStartTime: "10:00",
        presentationDuration: "10 minutes presentation + 5 minutes Q&A",
        resultsDate: "2027-03-10",
        registrationUrl: "",
        meetUrl: "",
        submissionUrl: "",
        rulesUrl: "",
        showMeetLink: false,
        prizeDetails: "First, second, and third place awards, plus participation certificates for eligible entrants.",
        evaluationCriteria: "Innovation, technical implementation, problem solving, presentation, and practical application.",
        rules: "Submit original work created by your registered team. Respect privacy and intellectual property. Entries must be submitted before the deadline. The judges' decisions are final.",
        contactEmail: "contact@technewsoftwares.com",
        status: "Upcoming",
        winners: ""
    }];

    // Keep storage behind this small adapter so localStorage can be replaced by a shared API later.
    const contestRepository = {
        load() {
            try {
                const saved = localStorage.getItem(STORAGE_KEY);
                if (saved === null) return defaultContests.map(contest => ({ ...contest }));
                const parsed = JSON.parse(saved);
                if (!Array.isArray(parsed)) throw new Error("Saved contest data has an invalid format.");
                return parsed;
            } catch (error) {
                console.error("Could not load saved contests:", error);
                throw new Error("Saved contests could not be loaded. Clear the damaged contest data or restore sample data.");
            }
        },
        save(contests) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(contests));
            } catch (error) {
                console.error("Could not save contests:", error);
                throw new Error("Could not save contest changes. Check browser storage availability.");
            }
        },
        restoreDefaults() {
            this.save(defaultContests.map(contest => ({ ...contest })));
            return this.load();
        }
    };

    const grid = document.getElementById("contest-grid");
    const loading = document.getElementById("contest-loading");
    const emptyState = document.getElementById("contest-empty");
    const authDialog = document.getElementById("auth-dialog");
    const editorDialog = document.getElementById("editor-dialog");
    const detailsDialog = document.getElementById("details-dialog");
    const editorForm = document.getElementById("contest-form");
    const adminBanner = document.getElementById("admin-mode-banner");
    const winnersGrid = document.getElementById("winners-grid");
    const toastRegion = document.getElementById("toast-region");
    let contests = [];
    let isAdmin = false;

    const fields = [
        { section: "Contest information" },
        { key: "title", label: "Contest title", required: true, full: true },
        { key: "category", label: "Contest category", required: true },
        { key: "description", label: "Contest description", type: "textarea", required: true, full: true },
        { key: "bannerUrl", label: "Contest banner image URL", type: "url" },
        { key: "mode", label: "Contest mode", type: "select", options: ["Online", "Offline", "Hybrid"] },
        { key: "teamSize", label: "Team size", required: true },
        { key: "eligibility", label: "Eligibility criteria", type: "textarea", full: true },
        { key: "objectives", label: "Objectives", type: "textarea", full: true },
        { key: "problemStatement", label: "Problem statement", type: "textarea", full: true },
        { key: "technologies", label: "Technologies allowed", type: "textarea", full: true },
        { section: "Date and time" },
        { key: "registrationStart", label: "Registration start date", type: "date" },
        { key: "registrationDeadline", label: "Registration deadline", type: "date", required: true },
        { key: "submissionDeadline", label: "Project submission deadline", type: "date" },
        { key: "presentationDate", label: "Presentation date", type: "date" },
        { key: "presentationStartTime", label: "Presentation start time", type: "time" },
        { key: "presentationDuration", label: "Presentation duration" },
        { key: "resultsDate", label: "Results announcement date", type: "date" },
        { section: "Integration links" },
        { key: "registrationUrl", label: "Google Form registration URL", type: "url" },
        { key: "meetUrl", label: "Google Meet URL", type: "url" },
        { key: "showMeetLink", label: "Display Meet link publicly", type: "checkbox", full: true },
        { key: "submissionUrl", label: "Project submission URL", type: "url" },
        { key: "rulesUrl", label: "Rules document URL", type: "url" },
        { section: "Other information" },
        { key: "prizeDetails", label: "Prize details", type: "textarea", full: true },
        { key: "evaluationCriteria", label: "Evaluation criteria", type: "textarea", full: true },
        { key: "rules", label: "Contest rules", type: "textarea", full: true },
        { key: "contactEmail", label: "Contact email", type: "email" },
        { key: "status", label: "Contest status", type: "select", options: ["Upcoming", "Registration Open", "Registration Closed", "Completed"] },
        { key: "winners", label: "Results / winners (optional)", type: "textarea", full: true }
    ];

    function escapeHtml(value) {
        return String(value || "").replace(/[&<>"']/g, character => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[character]);
    }

    function safeUrl(value) {
        if (!value) return "";
        try {
            const url = new URL(value, window.location.href);
            return ["http:", "https:"].includes(url.protocol) ? url.href : "";
        } catch (_error) {
            return "";
        }
    }

    function formatDate(value) {
        if (!value) return "To be announced";
        const date = new Date(`${value}T12:00:00`);
        return Number.isNaN(date.getTime()) ? "To be announced" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
    }

    function registrationClosed(contest) {
        if (contest.status === "Registration Closed" || contest.status === "Completed") return true;
        if (!contest.registrationDeadline) return false;
        const deadline = new Date(`${contest.registrationDeadline}T23:59:59`);
        return !Number.isNaN(deadline.getTime()) && deadline.getTime() < Date.now();
    }

    function registrationNotOpen(contest) {
        if (registrationClosed(contest)) return false;
        if (contest.status !== "Upcoming" || !contest.registrationStart) return false;
        const start = new Date(`${contest.registrationStart}T00:00:00`);
        return !Number.isNaN(start.getTime()) && start.getTime() > Date.now();
    }

    function displayStatus(contest) {
        if (contest.status !== "Completed" && registrationClosed(contest)) return "Registration Closed";
        return contest.status || "Upcoming";
    }

    function countdown(contest) {
        const closed = registrationClosed(contest);
        const target = closed ? contest.presentationDate : contest.registrationDeadline;
        if (!target) return closed ? "Registration closed" : "Dates to be announced";
        const date = new Date(`${target}T23:59:59`);
        if (Number.isNaN(date.getTime())) return "Dates to be announced";
        const days = Math.ceil((date.getTime() - Date.now()) / 86400000);
        if (closed) return contest.status === "Completed" ? "Contest completed" : "Registration closed";
        if (days < 0) return "Registration closed";
        return days === 0 ? "Deadline today" : `${days} day${days === 1 ? "" : "s"} left to register`;
    }

    function statusClass(status) {
        if (status === "Registration Open") return "open";
        if (status === "Upcoming") return "upcoming";
        if (status === "Completed") return "completed";
        return "closed";
    }

    function render() {
        const query = document.getElementById("contest-search").value.trim().toLowerCase();
        const category = document.getElementById("category-filter").value;
        const status = document.getElementById("status-filter").value;
        const visible = contests.filter(contest => {
            const haystack = `${contest.title} ${contest.category} ${contest.description}`.toLowerCase();
            return (!query || haystack.includes(query)) &&
                (!category || contest.category === category) &&
                (!status || displayStatus(contest) === status);
        });
        grid.innerHTML = visible.map(renderCard).join("");
        emptyState.hidden = visible.length > 0;
        renderWinners();
    }

    function renderCard(contest) {
        const status = displayStatus(contest);
        const applyUrl = safeUrl(contest.registrationUrl);
        const bannerUrl = safeUrl(contest.bannerUrl);
        const closed = registrationClosed(contest);
        const notOpen = registrationNotOpen(contest);
        const applyLabel = closed ? "Registration closed" : notOpen ? "Registration opens soon" : "Apply Now";
        const statusBadge = `<span class="contest-badge ${statusClass(status)}">${escapeHtml(status)}</span>`;
        return `<article class="contest-card" data-contest-id="${escapeHtml(contest.id)}">
            <div class="contest-banner">${bannerUrl ? `<img class="contest-banner-image" src="${escapeHtml(bannerUrl)}" alt="" loading="lazy">` : ""}
                <div class="contest-badges">${statusBadge}</div><span class="contest-banner-title">${escapeHtml(contest.title)}</span>
            </div>
            <div class="contest-card-body">
                <div class="contest-card-top"><span class="contest-category">${escapeHtml(contest.category)}</span><span class="contest-countdown" data-countdown="${escapeHtml(contest.id)}">${escapeHtml(countdown(contest))}</span></div>
                <h3>${escapeHtml(contest.title)}</h3><p class="contest-description">${escapeHtml(contest.description)}</p>
                <div class="contest-meta-grid">
                    <div class="contest-meta-item"><i class="fa-regular fa-calendar"></i><span><strong>Registration deadline</strong>${escapeHtml(formatDate(contest.registrationDeadline))}</span></div>
                    <div class="contest-meta-item"><i class="fa-regular fa-clock"></i><span><strong>Presentation</strong>${escapeHtml(formatDate(contest.presentationDate))}${contest.presentationStartTime ? `, ${escapeHtml(contest.presentationStartTime)}` : ""}</span></div>
                    <div class="contest-meta-item"><i class="fa-solid fa-globe"></i><span><strong>Participation</strong>${escapeHtml(contest.mode || "Online")}</span></div>
                    <div class="contest-meta-item"><i class="fa-solid fa-people-group"></i><span><strong>Team size</strong>${escapeHtml(contest.teamSize || "Not specified")}</span></div>
                    <div class="contest-meta-item"><i class="fa-solid fa-trophy"></i><span><strong>Prizes</strong>${escapeHtml(contest.prizeDetails || "Details to be announced")}</span></div>
                </div>
                <div class="contest-card-actions"><button type="button" class="contest-apply" data-action="apply" data-id="${escapeHtml(contest.id)}" ${closed || notOpen || !applyUrl ? "disabled" : ""}>${escapeHtml(applyLabel)} <i class="fa-solid fa-arrow-up-right-from-square"></i></button><button type="button" class="contest-view" data-action="details" data-id="${escapeHtml(contest.id)}">View Details</button></div>
                ${closed || notOpen || !applyUrl ? `<p class="registration-closed-note">${closed ? "Registration is closed for this contest." : notOpen ? `Registration opens ${escapeHtml(formatDate(contest.registrationStart))}.` : "Registration link will be available soon."}</p>` : ""}
                ${isAdmin ? `<div class="admin-card-actions"><button type="button" class="admin-edit-btn" data-action="edit" data-id="${escapeHtml(contest.id)}"><i class="fa-solid fa-pen"></i> Edit contest</button><button type="button" class="admin-delete-btn" data-action="delete" data-id="${escapeHtml(contest.id)}"><i class="fa-solid fa-trash"></i> Delete</button></div>` : ""}
            </div>
        </article>`;
    }

    function renderWinners() {
        const winnerContests = contests.filter(contest => contest.winners && contest.winners.trim());
        winnersGrid.innerHTML = winnerContests.length ? winnerContests.map(contest =>
            `<article class="winner-card"><span><i class="fa-solid fa-award"></i> ${escapeHtml(contest.title)}</span><h3>${escapeHtml(contest.winners)}</h3><p>${escapeHtml(contest.category)} · Results announced ${escapeHtml(formatDate(contest.resultsDate))}</p></article>`
        ).join("") : '<p class="winner-empty">Winners and project highlights will appear here after contest results are published.</p>';
    }

    function populateCategories() {
        const select = document.getElementById("category-filter");
        const selected = select.value;
        const categories = [...new Set(contests.map(contest => contest.category).filter(Boolean))].sort();
        select.innerHTML = '<option value="">All categories</option>' + categories.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
        if (categories.includes(selected)) select.value = selected;
    }

    function showToast(message, type) {
        const toast = document.createElement("div");
        toast.className = `toast ${type || "success"}`;
        toast.textContent = message;
        toastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), 4000);
    }

    function loadAndRender() {
        contests = contestRepository.load();
        populateCategories();
        render();
    }

    function openEditor(contest) {
        document.getElementById("editor-title").textContent = contest ? "Edit contest" : "Create contest";
        editorForm.dataset.editId = contest ? contest.id : "";
        editorForm.innerHTML = fields.map(field => {
            if (field.section) return `<h3 class="form-section-title">${escapeHtml(field.section)}</h3>`;
            const value = contest ? contest[field.key] : (field.key === "mode" ? "Online" : field.key === "status" ? "Upcoming" : "");
            const required = field.required ? "required" : "";
            let control;
            if (field.type === "textarea") control = `<textarea id="field-${field.key}" name="${field.key}" ${required}>${escapeHtml(value)}</textarea>`;
            else if (field.type === "select") control = `<select id="field-${field.key}" name="${field.key}" ${required}>${field.options.map(option => `<option ${value === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`;
            else if (field.type === "checkbox") control = `<label class="checkbox-line"><input id="field-${field.key}" name="${field.key}" type="checkbox" ${value ? "checked" : ""}> Show presentation link to visitors</label>`;
            else control = `<input id="field-${field.key}" name="${field.key}" type="${field.type || "text"}" value="${escapeHtml(value)}" ${required}>`;
            return `<div class="editor-field${field.full ? " full" : ""}"><label for="field-${field.key}">${escapeHtml(field.label)}${field.required ? " *" : ""}</label>${control}</div>`;
        }).join("") + `<div class="editor-actions"><button type="button" class="button-secondary" data-close-dialog="editor-dialog">Cancel</button><button type="submit" class="button-primary">Save changes <i class="fa-solid fa-check"></i></button></div>`;
        editorDialog.showModal();
    }

    function showDetails(contest) {
        const meetUrl = contest.showMeetLink ? safeUrl(contest.meetUrl) : "";
        const registrationUrl = safeUrl(contest.registrationUrl);
        const submissionUrl = safeUrl(contest.submissionUrl);
        const rulesUrl = safeUrl(contest.rulesUrl);
        const detailBlock = (title, text, wide) => `<section class="detail-block${wide ? " wide" : ""}"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text || "Details to be announced.")}</p></section>`;
        document.getElementById("details-content").innerHTML = `
            <div class="details-header"><span class="section-label">${escapeHtml(contest.category)} · ${escapeHtml(displayStatus(contest))}</span><h2 id="details-title">${escapeHtml(contest.title)}</h2><p>${escapeHtml(contest.description)}</p></div>
            <div class="details-layout">
                ${detailBlock("Overview & objectives", contest.objectives || "Build a practical and thoughtful solution to the challenge.", true)}
                ${detailBlock("Problem statement", contest.problemStatement)}
                ${detailBlock("Eligibility", contest.eligibility)}
                ${detailBlock("Technologies allowed", contest.technologies)}
                ${detailBlock("Rules and regulations", contest.rules, true)}
                ${detailBlock("Contest timeline", `Registration: ${formatDate(contest.registrationStart)} – ${formatDate(contest.registrationDeadline)}. Submission deadline: ${formatDate(contest.submissionDeadline)}. Results: ${formatDate(contest.resultsDate)}.`, true)}
                ${detailBlock("Presentation process", `Shortlisted participants present through Google Meet. Date: ${formatDate(contest.presentationDate)}. Time: ${contest.presentationStartTime || "To be announced"}. Duration: ${contest.presentationDuration || "To be announced"}.`, true)}
                ${detailBlock("Prizes and evaluation", `${contest.prizeDetails || "To be announced"} Evaluation: ${contest.evaluationCriteria || "Innovation, technical implementation, problem solving, presentation, and practical application."}`, true)}
            </div>
            ${meetUrl ? `<p class="detail-links"><a href="${escapeHtml(meetUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-google"></i> Join presentation on Google Meet</a></p>` : ""}
            <div class="detail-links">${registrationUrl && !registrationClosed(contest) ? `<a href="${escapeHtml(registrationUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Registration form</a>` : ""}${submissionUrl ? `<a href="${escapeHtml(submissionUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-upload"></i> Submit project</a>` : ""}${rulesUrl ? `<a href="${escapeHtml(rulesUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-regular fa-file-lines"></i> Rules document</a>` : ""}${contest.contactEmail ? `<a href="mailto:${escapeHtml(contest.contactEmail)}"><i class="fa-regular fa-envelope"></i> Contact organizers</a>` : ""}</div>`;
        detailsDialog.showModal();
    }

    function isValidOptionalUrl(value) {
        return !value || Boolean(safeUrl(value));
    }

    grid.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const contest = contests.find(item => item.id === button.dataset.id);
        if (!contest) return;
        if (button.dataset.action === "details") showDetails(contest);
        if (button.dataset.action === "apply") {
            if (registrationClosed(contest)) return showToast("Registration is closed for this contest.", "error");
            if (registrationNotOpen(contest)) return showToast(`Registration opens ${formatDate(contest.registrationStart)}.`, "error");
            const url = safeUrl(contest.registrationUrl);
            if (!url) return showToast("Registration link is not available yet.", "error");
            window.open(url, "_blank", "noopener,noreferrer");
        }
        if (button.dataset.action === "edit" && isAdmin) openEditor(contest);
        if (button.dataset.action === "delete" && isAdmin && window.confirm(`Delete "${contest.title}"? This cannot be undone.`)) {
            try {
                contests = contests.filter(item => item.id !== contest.id);
                contestRepository.save(contests);
                populateCategories();
                render();
                showToast("Contest deleted.");
            } catch (error) {
                showToast(error.message, "error");
            }
        }
    });

    document.getElementById("contest-search").addEventListener("input", render);
    document.getElementById("category-filter").addEventListener("change", render);
    document.getElementById("status-filter").addEventListener("change", render);
    document.getElementById("admin-open").addEventListener("click", () => {
        if (isAdmin) {
            document.getElementById("new-contest").focus();
            return;
        }
        document.getElementById("auth-error").textContent = "";
        document.getElementById("admin-password").value = "";
        authDialog.showModal();
        document.getElementById("admin-password").focus();
    });
    document.getElementById("toggle-password").addEventListener("click", event => {
        const input = document.getElementById("admin-password");
        input.type = input.type === "password" ? "text" : "password";
        event.currentTarget.setAttribute("aria-label", input.type === "password" ? "Show password" : "Hide password");
        event.currentTarget.innerHTML = `<i class="fa-solid ${input.type === "password" ? "fa-eye" : "fa-eye-slash"}"></i>`;
    });
    document.getElementById("auth-form").addEventListener("submit", event => {
        event.preventDefault();
        if (document.getElementById("admin-password").value !== ADMIN_PASSWORD) {
            document.getElementById("auth-error").textContent = "Incorrect password. Please try again.";
            return;
        }
        isAdmin = true;
        authDialog.close();
        adminBanner.hidden = false;
        render();
        showToast("Admin editing mode enabled.");
    });
    document.getElementById("new-contest").addEventListener("click", () => openEditor(null));
    document.getElementById("admin-logout").addEventListener("click", () => {
        isAdmin = false;
        adminBanner.hidden = true;
        render();
        showToast("You have left admin editing mode.");
    });
    document.getElementById("restore-defaults").addEventListener("click", () => {
        if (!window.confirm("Restore the original sample contest? All current contest edits will be replaced.")) return;
        try {
            contests = contestRepository.restoreDefaults();
            populateCategories();
            render();
            showToast("Sample contest data restored.");
        } catch (error) {
            showToast(error.message, "error");
        }
    });
    editorForm.addEventListener("submit", event => {
        event.preventDefault();
        if (!editorForm.reportValidity()) return;
        const formData = new FormData(editorForm);
        const updated = {};
        fields.filter(field => field.key).forEach(field => {
            if (field.type === "checkbox") updated[field.key] = formData.has(field.key);
            else updated[field.key] = String(formData.get(field.key) || "").trim();
        });
        if (!updated.title || !updated.category || !updated.description || !updated.registrationDeadline || !updated.teamSize) {
            showToast("Complete all required contest fields.", "error");
            return;
        }
        if (updated.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updated.contactEmail)) {
            showToast("Enter a valid contact email address.", "error");
            return;
        }
        const urls = ["bannerUrl", "registrationUrl", "meetUrl", "submissionUrl", "rulesUrl"];
        if (urls.some(key => !isValidOptionalUrl(updated[key]))) {
            showToast("Enter valid HTTP or HTTPS URLs for links and images.", "error");
            return;
        }
        if (updated.registrationStart && updated.registrationDeadline < updated.registrationStart) {
            showToast("Registration deadline must be on or after the start date.", "error");
            return;
        }
        const editId = editorForm.dataset.editId;
        const record = { ...updated, id: editId || `contest-${Date.now()}` };
        const nextContests = editId ? contests.map(item => item.id === editId ? record : item) : [...contests, record];
        try {
            contestRepository.save(nextContests);
            contests = nextContests;
            editorDialog.close();
            populateCategories();
            render();
            showToast(editId ? "Contest changes saved." : "New contest created.");
        } catch (error) {
            showToast(error.message, "error");
        }
    });

    document.addEventListener("click", event => {
        const closeButton = event.target.closest("[data-close-dialog]");
        if (closeButton) document.getElementById(closeButton.dataset.closeDialog).close();
    });

    try {
        loadAndRender();
        loading.hidden = true;
    } catch (error) {
        loading.textContent = error.message;
        loading.classList.add("load-error");
        showToast(error.message, "error");
    }
    window.setInterval(() => {
        document.querySelectorAll("[data-countdown]").forEach(node => {
            const contest = contests.find(item => item.id === node.dataset.countdown);
            if (contest) node.textContent = countdown(contest);
        });
    }, 60000);
})();
