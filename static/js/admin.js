/**
 * Admin dashboard — stats, page list, and annotation preview.
 */

let currentPage = 1;
let currentSort = "annotation_count";
let currentOrder = "desc";

// Preview state
let previewPageId = null;
let previewAnnotations = [];
let currentAnnIdx = 0;

const PREVIEW_COLORS = [
    "#e53e3e", "#dd6b20", "#d69e2e", "#38a169",
    "#3182ce", "#805ad5", "#d53f8c", "#718096",
];

document.addEventListener("DOMContentLoaded", () => {
    loadStats();
    loadPages();
});

// ---------------------------------------------------------------
// Stats
// ---------------------------------------------------------------

async function loadStats() {
    try {
        const resp = await fetch("/api/admin/stats");
        const data = await resp.json();

        document.getElementById("stat-total").textContent = data.total_pages.toLocaleString();
        document.getElementById("stat-complete").textContent =
            `${data.complete.toLocaleString()} (${data.pct_complete}%)`;
        document.getElementById("stat-in-progress").textContent =
            `${data.in_progress.toLocaleString()} (${data.pct_in_progress}%)`;
        document.getElementById("stat-not-started").textContent =
            `${data.not_started.toLocaleString()} (${data.pct_not_started}%)`;
        document.getElementById("stat-annotations").textContent =
            data.total_annotations.toLocaleString();
        document.getElementById("stat-sessions").textContent =
            data.unique_sessions.toLocaleString();

        const bar = document.getElementById("progress-bar");
        bar.style.width = data.pct_complete + "%";
        bar.textContent = data.pct_complete + "%";

        document.getElementById("stats-loading").style.display = "none";
        document.getElementById("stats-ui").style.display = "";
    } catch (err) {
        document.getElementById("stats-loading").textContent = "Error loading stats.";
        console.error(err);
    }
}

// ---------------------------------------------------------------
// Pages table
// ---------------------------------------------------------------

async function loadPages() {
    const params = new URLSearchParams({
        page: currentPage,
        per_page: 50,
        sort: currentSort,
        order: currentOrder,
    });

    try {
        const resp = await fetch("/api/admin/pages?" + params);
        const data = await resp.json();

        const tbody = document.getElementById("pages-tbody");
        tbody.innerHTML = data.pages.map((p) => {
            const statusClass = `status-${p.status}`;
            const statusLabel = p.status === "in_progress" ? "In Progress"
                : p.status.charAt(0).toUpperCase() + p.status.slice(1);
            const selected = p.id === previewPageId ? " row-selected" : "";
            return `
            <tr class="${selected}" data-page-id="${p.id}">
                <td>${p.id}</td>
                <td><span class="filename-link" onclick="openPreview(${p.id})">${escapeHtml(p.filename)}</span></td>
                <td>${p.annotation_count}</td>
                <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
            </tr>`;
        }).join("");

        renderPagination(data.total, data.page, data.per_page);
    } catch (err) {
        console.error("Failed to load pages:", err);
    }
}

function sortBy(col) {
    if (currentSort === col) {
        currentOrder = currentOrder === "desc" ? "asc" : "desc";
    } else {
        currentSort = col;
        currentOrder = col === "filename" ? "asc" : "desc";
    }
    currentPage = 1;
    loadPages();
}

function renderPagination(total, page, perPage) {
    const totalPages = Math.ceil(total / perPage);
    const container = document.getElementById("pagination");

    if (totalPages <= 1) {
        container.innerHTML = "";
        return;
    }

    let html = "";
    if (page > 1) {
        html += `<button class="btn btn-sm" onclick="goToPage(${page - 1})">Prev</button>`;
    }
    html += `<span style="padding:0.35rem 0.5rem;font-size:0.85rem;">
        Page ${page} of ${totalPages}
    </span>`;
    if (page < totalPages) {
        html += `<button class="btn btn-sm" onclick="goToPage(${page + 1})">Next</button>`;
    }
    container.innerHTML = html;
}

function goToPage(p) {
    currentPage = p;
    loadPages();
}

// ---------------------------------------------------------------
// Preview panel
// ---------------------------------------------------------------

async function openPreview(pageId) {
    previewPageId = pageId;

    // Highlight selected row
    document.querySelectorAll("#pages-tbody tr").forEach(tr => {
        tr.classList.toggle("row-selected", Number(tr.dataset.pageId) === pageId);
    });

    const col = document.getElementById("preview-col");
    col.style.display = "";

    document.getElementById("preview-filename").textContent = "Loading…";
    document.getElementById("preview-meta").textContent = "";
    document.getElementById("preview-regions-list").innerHTML = "";
    document.getElementById("preview-nav").style.display = "none";

    try {
        const resp = await fetch(`/api/admin/page/${pageId}/annotations`);
        if (!resp.ok) {
            const errText = await resp.text();
            console.error("API error:", resp.status, errText);
            document.getElementById("preview-filename").textContent = `Error: ${resp.status}`;
            return;
        }
        const data = await resp.json();

        document.getElementById("preview-filename").textContent = data.filename;

        // Load image
        const img = document.getElementById("preview-img");
        img.src = data.image_url;

        previewAnnotations = data.annotations;
        currentAnnIdx = 0;

        if (previewAnnotations.length === 0) {
            document.getElementById("preview-meta").textContent = "No annotations yet.";
            clearOverlay();
            return;
        }

        document.getElementById("preview-nav").style.display = "flex";
        showAnnotation(currentAnnIdx);
    } catch (err) {
        console.error("Failed to load annotations:", err);
        document.getElementById("preview-filename").textContent = "Error: " + err.message;
    }
}

function closePreview() {
    previewPageId = null;
    document.getElementById("preview-col").style.display = "none";
    document.querySelectorAll("#pages-tbody tr").forEach(tr => {
        tr.classList.remove("row-selected");
    });
}

function prevAnnotation() {
    if (currentAnnIdx > 0) {
        currentAnnIdx--;
        showAnnotation(currentAnnIdx);
    }
}

function nextAnnotation() {
    if (currentAnnIdx < previewAnnotations.length - 1) {
        currentAnnIdx++;
        showAnnotation(currentAnnIdx);
    }
}

function showAnnotation(idx) {
    const ann = previewAnnotations[idx];
    const total = previewAnnotations.length;

    // Counter
    document.getElementById("ann-counter").textContent = `${idx + 1} / ${total}`;
    document.getElementById("btn-prev-ann").disabled = idx === 0;
    document.getElementById("btn-next-ann").disabled = idx === total - 1;

    // Metadata
    const metaParts = [];
    if (ann.publication_date) metaParts.push(`<span>Date: ${escapeHtml(ann.publication_date)}</span>`);
    if (ann.page_number) metaParts.push(`<span>Page: ${escapeHtml(ann.page_number)}</span>`);
    if (ann.created_at) {
        const d = new Date(ann.created_at);
        metaParts.push(`<span>Submitted: ${d.toLocaleDateString()} ${d.toLocaleTimeString()}</span>`);
    }
    metaParts.push(`<span>Regions: ${ann.regions.length}</span>`);
    document.getElementById("preview-meta").innerHTML = metaParts.join(" ");

    // Draw overlay
    drawOverlay(ann.regions);

    // Region list
    const listEl = document.getElementById("preview-regions-list");
    if (ann.regions.length === 0) {
        listEl.innerHTML = "<em style='color:#a0aec0;'>No regions</em>";
        return;
    }
    listEl.innerHTML = ann.regions.map((r, i) => {
        const color = PREVIEW_COLORS[i % PREVIEW_COLORS.length];
        const typeLabel = r.region_type.charAt(0).toUpperCase() + r.region_type.slice(1);
        const title = r.title ? ` — ${escapeHtml(r.title)}` : "";
        const shape = r.shape_type === "polygon" ? " (polygon)" : "";
        return `
        <div class="pr-item">
            <div class="pr-color" style="background:${color};"></div>
            <div class="pr-info"><span class="pr-type">${typeLabel}</span>${title}${shape}</div>
        </div>`;
    }).join("");
}

function drawOverlay(regions) {
    const svg = document.getElementById("preview-svg");
    // Use viewBox 0 0 1 1 so normalized coords map directly
    svg.setAttribute("viewBox", "0 0 1 1");

    let shapes = "";
    regions.forEach((r, i) => {
        const color = PREVIEW_COLORS[i % PREVIEW_COLORS.length];
        const fill = color + "33";
        const num = i + 1;

        if (r.shape_type === "polygon" && r.points && r.points.length >= 3) {
            const pts = r.points.map(p => `${p.x},${p.y}`).join(" ");
            shapes += `<polygon points="${pts}" fill="${fill}" stroke="${color}" stroke-width="0.003" vector-effect="non-scaling-stroke"/>`;
            // Label at first point
            const lx = r.points[0].x + 0.005;
            const ly = r.points[0].y + 0.02;
            shapes += `<text x="${lx}" y="${ly}" fill="${color}" font-size="0.025" font-weight="bold">${num}</text>`;
        } else {
            shapes += `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${fill}" stroke="${color}" stroke-width="0.003" vector-effect="non-scaling-stroke"/>`;
            const lx = r.x + 0.005;
            const ly = r.y + 0.025;
            shapes += `<text x="${lx}" y="${ly}" fill="${color}" font-size="0.025" font-weight="bold">${num}</text>`;
        }
    });

    svg.innerHTML = shapes;
}

function clearOverlay() {
    document.getElementById("preview-svg").innerHTML = "";
}

// ---------------------------------------------------------------
// Utility
// ---------------------------------------------------------------

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
