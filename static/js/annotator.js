/**
 * Annotation canvas powered by Fabric.js.
 *
 * Users draw bounding-box rectangles on a newspaper page image,
 * then optionally add points to reshape them into irregular polygons.
 */

const REGION_TYPES = [
    { value: "article", label: "Article" },
    { value: "advertisement", label: "Advertisement" },
    { value: "photograph", label: "Photograph / Image" },
    { value: "editorial", label: "Editorial / Opinion" },
    { value: "masthead", label: "Masthead / Header" },
    { value: "cartoon", label: "Cartoon / Comic" },
    { value: "letter", label: "Letter to Editor" },
    { value: "other", label: "Other" },
];

const COLORS = [
    "#e53e3e", "#dd6b20", "#d69e2e", "#38a169",
    "#3182ce", "#805ad5", "#d53f8c", "#718096",
];

let canvas;
let currentPageId = null;
let regions = [];       // { shape, id, type, title, label, shapeType, controlPoints }
let regionIdCounter = 0;
let isDrawing = false;
let drawMode = false;
let interactionMode = "navigate"; // "navigate", "draw", "select", "addpoint"
let drawOrigin = null;
let activeRect = null;
let imgWidth = 1;
let imgHeight = 1;
let skippedPages = [];  // page IDs skipped this session

// Zoom / pan state
let currentZoom = 1;
let isPanning = false;
let panStart = null;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;

// Base canvas dimensions (at zoom 1)
let baseCanvasW = 800;
let baseCanvasH = 600;

// ---------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
    canvas = new fabric.Canvas("annotation-canvas", {
        selection: false,
    });

    document.getElementById("btn-draw").addEventListener("click", () => setMode("draw"));
    document.getElementById("btn-select").addEventListener("click", () => setMode("select"));
    document.getElementById("btn-addpoint").addEventListener("click", () => setMode("addpoint"));
    document.getElementById("btn-delete").addEventListener("click", deleteSelected);
    document.getElementById("btn-submit").addEventListener("click", submitAnnotations);
    document.getElementById("btn-skip").addEventListener("click", skipPage);
    document.getElementById("btn-zoom-in").addEventListener("click", () => zoomBy(1.25));
    document.getElementById("btn-zoom-out").addEventListener("click", () => zoomBy(0.8));
    document.getElementById("btn-zoom-reset").addEventListener("click", zoomReset);

    // Mouse-wheel zoom
    canvas.on("mouse:wheel", (opt) => {
        const delta = opt.e.deltaY;
        const factor = delta < 0 ? 1.08 : 0.92;
        const pointer = canvas.getPointer(opt.e, true);
        zoomToPoint(currentZoom * factor, pointer);
        opt.e.preventDefault();
        opt.e.stopPropagation();
    });

    // Click+drag panning, alt+click to add point, click shape to select
    canvas.on("mouse:down", (opt) => {
        // Alt+click on a shape edge: add a point (from any mode)
        if (opt.e.altKey && interactionMode !== "draw") {
            const added = tryAddPoint(canvas.getPointer(opt.e));
            if (added) {
                opt.e.preventDefault();
                return;
            }
        }

        // Navigate mode: click on a shape to select it
        if (interactionMode === "navigate" && opt.target) {
            const region = regions.find(r => r.shape === opt.target);
            if (region) {
                setMode("select");
                canvas.setActiveObject(region.shape);
                canvas.renderAll();
                opt.e.preventDefault();
                return;
            }
        }

        // Panning (navigate mode default, or alt+drag fallback)
        if (interactionMode === "navigate") {
            isPanning = true;
            panStart = { x: opt.e.clientX, y: opt.e.clientY };
            canvas.selection = false;
            opt.e.preventDefault();
        }
    });
    canvas.on("mouse:move", (opt) => {
        if (isPanning && panStart) {
            const vpt = canvas.viewportTransform.slice();
            vpt[4] += opt.e.clientX - panStart.x;
            vpt[5] += opt.e.clientY - panStart.y;
            canvas.setViewportTransform(vpt);
            panStart = { x: opt.e.clientX, y: opt.e.clientY };
            opt.e.preventDefault();
        }
    });
    canvas.on("mouse:up", () => {
        isPanning = false;
        panStart = null;
    });

    // Keep labels in sync when shapes are moved/resized
    canvas.on("object:moving", syncLabelPosition);
    canvas.on("object:scaling", syncLabelPosition);
    canvas.on("object:modified", onObjectModified);

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
        // Ignore if typing in an input
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA") return;
        switch (e.key) {
            case "r": case "R": case "d": case "D": setMode("draw"); break;
            case "v": case "V": case "s": case "S": setMode("select"); break;
            case "a": case "A": setMode("addpoint"); break;
            case "Delete": case "Backspace": deleteSelected(); break;
            case "Escape": setMode("navigate"); break;
            case "=": case "+": zoomBy(1.25); e.preventDefault(); break;
            case "-": zoomBy(0.8); e.preventDefault(); break;
            case "0": zoomReset(); e.preventDefault(); break;
        }
    });

    loadNextPage();
});

// ---------------------------------------------------------------
// Page loading
// ---------------------------------------------------------------

async function loadNextPage() {
    document.getElementById("loading").style.display = "";
    document.getElementById("annotate-ui").style.display = "none";
    document.getElementById("no-pages").style.display = "none";

    // Reset state
    regions = [];
    regionIdCounter = 0;
    currentPageId = null;
    document.getElementById("pub-date").value = "";
    document.getElementById("page-number").value = "";
    document.getElementById("btn-submit").disabled = true;

    try {
        const skipParam = skippedPages.length ? `?skip=${skippedPages.join(",")}` : "";
        const resp = await fetch("/api/page/next" + skipParam);
        if (resp.status === 404) {
            document.getElementById("loading").style.display = "none";
            document.getElementById("no-pages").style.display = "";
            return;
        }
        const data = await resp.json();
        currentPageId = data.id;
        document.getElementById("page-filename").textContent = data.filename;
        await loadImage(data.image_url);
    } catch (err) {
        console.error("Failed to load page:", err);
        document.getElementById("loading-text").textContent = "Error loading page. Please try again.";
    }
}

function loadImage(url) {
    return new Promise((resolve) => {
        // Show the UI first so the wrapper has a measurable width
        document.getElementById("loading").style.display = "none";
        document.getElementById("annotate-ui").style.display = "";

        const wrapper = document.getElementById("canvas-wrapper");
        const maxWidth = wrapper.clientWidth || 800;

        fabric.Image.fromURL(url, (img) => {
            const scale = maxWidth / img.width;
            const displayWidth = maxWidth;
            const displayHeight = img.height * scale;

            imgWidth = img.width;
            imgHeight = img.height;
            baseCanvasW = displayWidth;
            baseCanvasH = displayHeight;

            canvas.clear();
            canvas.setWidth(displayWidth);
            canvas.setHeight(displayHeight);
            canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
            currentZoom = 1;
            updateZoomDisplay();

            canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas), {
                scaleX: scale,
                scaleY: scale,
            });

            setMode("navigate");
            updateRegionList();
            resolve();
        }, { crossOrigin: "anonymous" });
    });
}

// ---------------------------------------------------------------
// Zoom
// ---------------------------------------------------------------

function zoomBy(factor) {
    const center = { x: canvas.getWidth() / 2, y: canvas.getHeight() / 2 };
    zoomToPoint(currentZoom * factor, center);
}

function zoomToPoint(newZoom, point) {
    newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    canvas.zoomToPoint(new fabric.Point(point.x, point.y), newZoom);
    currentZoom = newZoom;
    updateZoomDisplay();
}

function zoomReset() {
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    currentZoom = 1;
    updateZoomDisplay();
}

function updateZoomDisplay() {
    document.getElementById("zoom-level").textContent = Math.round(currentZoom * 100) + "%";
}

// ---------------------------------------------------------------
// Mode switching
// ---------------------------------------------------------------

function setMode(mode) {
    interactionMode = mode;
    drawMode = mode === "draw";
    const isSelect = mode === "select";
    const isAddPt = mode === "addpoint";

    document.getElementById("btn-draw").classList.toggle("btn-primary", drawMode);
    document.getElementById("btn-select").classList.toggle("btn-primary", isSelect);
    document.getElementById("btn-addpoint").classList.toggle("btn-primary", isAddPt);

    canvas.forEachObject((obj) => {
        if (obj._isLabel) {
            obj.selectable = false;
            obj.evented = false;
        } else if (obj._isControlPoint) {
            obj.selectable = isSelect;
            obj.evented = isSelect;
        } else {
            obj.selectable = isSelect;
            obj.evented = isSelect;
        }
    });
    canvas.discardActiveObject();
    canvas.renderAll();

    // Remove draw listeners, then re-add if needed
    canvas.off("mouse:down", onDrawStart);
    canvas.off("mouse:move", onDrawMove);
    canvas.off("mouse:up", onDrawEnd);
    canvas.off("mouse:down", onAddPointClick);

    if (drawMode) {
        canvas.on("mouse:down", onDrawStart);
        canvas.on("mouse:move", onDrawMove);
        canvas.on("mouse:up", onDrawEnd);
        canvas.defaultCursor = "crosshair";
        canvas.hoverCursor = "crosshair";
    } else if (isAddPt) {
        canvas.on("mouse:down", onAddPointClick);
        canvas.defaultCursor = "copy";
        canvas.hoverCursor = "copy";
    } else if (isSelect) {
        canvas.defaultCursor = "default";
        canvas.hoverCursor = "move";
    } else {
        // navigate
        canvas.defaultCursor = "grab";
        canvas.hoverCursor = "grab";
    }
}

// ---------------------------------------------------------------
// Rectangle drawing
// ---------------------------------------------------------------

function onDrawStart(opt) {
    if (!drawMode || isPanning) return;
    if (opt.e.altKey) return; // alt is for adding points
    if (opt.target) return;

    // Clean up any orphaned rect from a previous interrupted draw
    if (activeRect) {
        canvas.remove(activeRect);
        activeRect = null;
    }

    isDrawing = true;
    const pointer = canvas.getPointer(opt.e);
    drawOrigin = { x: pointer.x, y: pointer.y };

    const colorIdx = regions.length % COLORS.length;

    activeRect = new fabric.Rect({
        left: pointer.x,
        top: pointer.y,
        width: 0,
        height: 0,
        fill: COLORS[colorIdx] + "22",
        stroke: COLORS[colorIdx],
        strokeWidth: 2,
        selectable: false,
        evented: false,
        lockRotation: true,
        hasRotatingPoint: false,
        cornerStyle: "circle",
        cornerSize: 8,
        cornerColor: COLORS[colorIdx],
        transparentCorners: false,
        strokeUniform: true,
    });
    canvas.add(activeRect);
}

function onDrawMove(opt) {
    if (!isDrawing || !activeRect) return;
    const pointer = canvas.getPointer(opt.e);

    const left = Math.min(drawOrigin.x, pointer.x);
    const top = Math.min(drawOrigin.y, pointer.y);
    const width = Math.abs(pointer.x - drawOrigin.x);
    const height = Math.abs(pointer.y - drawOrigin.y);

    activeRect.set({ left, top, width, height });
    canvas.renderAll();
}

function onDrawEnd() {
    if (!isDrawing || !activeRect) return;
    isDrawing = false;

    // Ignore tiny accidental clicks
    if (activeRect.width < 5 && activeRect.height < 5) {
        canvas.remove(activeRect);
        activeRect = null;
        return;
    }

    const id = ++regionIdCounter;
    const colorIdx = regions.length % COLORS.length;

    // Add label number
    const label = new fabric.Text(String(regions.length + 1), {
        left: activeRect.left + 4,
        top: activeRect.top + 2,
        fontSize: 16,
        fontWeight: "bold",
        fill: COLORS[colorIdx],
        selectable: false,
        evented: false,
    });
    label._isLabel = true;
    canvas.add(label);

    regions.push({
        id,
        shape: activeRect,
        shapeType: "rect",
        label,
        type: "article",
        title: "",
    });

    activeRect = null;
    updateRegionList();
    setMode("navigate");
}

// ---------------------------------------------------------------
// Add point to shape (rect → polygon conversion)
// ---------------------------------------------------------------

function onAddPointClick(opt) {
    if (interactionMode !== "addpoint" || isPanning) return;
    if (opt.e.altKey) return;

    const pointer = canvas.getPointer(opt.e);
    if (tryAddPoint(pointer)) {
        setMode("navigate");
    }
}

/**
 * Try to add a vertex near the closest edge of any region.
 * Returns true if a point was added, false otherwise.
 */
function tryAddPoint(pointer) {
    let bestRegion = null;
    let bestDist = 30 / currentZoom; // max distance threshold
    let bestInsertIdx = -1;

    for (const region of regions) {
        const pts = getCanvasPoints(region);
        for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            const dist = pointToSegmentDist(pointer, pts[i], pts[j]);
            if (dist < bestDist) {
                bestDist = dist;
                bestRegion = region;
                bestInsertIdx = j;
            }
        }
    }

    if (!bestRegion) return false;

    // Convert rect to polygon if needed
    if (bestRegion.shapeType === "rect") {
        convertRectToPolygon(bestRegion);
        // Recalculate insert index on the new polygon
        const pts = getCanvasPoints(bestRegion);
        bestDist = Infinity;
        for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            const dist = pointToSegmentDist(pointer, pts[i], pts[j]);
            if (dist < bestDist) {
                bestDist = dist;
                bestInsertIdx = j;
            }
        }
    }

    // Insert the new point into the polygon
    const polygon = bestRegion.shape;
    const matrix = polygon.calcTransformMatrix();
    const invMatrix = fabric.util.invertTransform(matrix);
    const localPt = fabric.util.transformPoint(pointer, invMatrix);

    polygon.points.splice(bestInsertIdx, 0, {
        x: localPt.x + polygon.pathOffset.x,
        y: localPt.y + polygon.pathOffset.y,
    });

    polygon.setCoords();
    polygon.dirty = true;
    createControlPoints(bestRegion);
    canvas.renderAll();
    return true;
}

/** Get the canvas-coordinate vertices of a region (works for both rect and polygon). */
function getCanvasPoints(region) {
    if (region.shapeType === "rect") {
        const r = region.shape;
        const l = r.left, t = r.top, w = r.width, h = r.height;
        return [
            { x: l, y: t },
            { x: l + w, y: t },
            { x: l + w, y: t + h },
            { x: l, y: t + h },
        ];
    }
    // polygon — transform local points to canvas coords
    const polygon = region.shape;
    const matrix = polygon.calcTransformMatrix();
    return polygon.points.map(pt =>
        fabric.util.transformPoint(
            { x: pt.x - polygon.pathOffset.x, y: pt.y - polygon.pathOffset.y },
            matrix
        )
    );
}

/** Distance from point p to line segment a-b. */
function pointToSegmentDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.sqrt((p.x - a.x) ** 2 + (p.y - a.y) ** 2);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    return Math.sqrt((p.x - projX) ** 2 + (p.y - projY) ** 2);
}

/** Convert a rect region into a polygon region in-place. */
function convertRectToPolygon(region) {
    const rect = region.shape;
    const color = rect.stroke;
    const points = [
        { x: rect.left, y: rect.top },
        { x: rect.left + rect.width, y: rect.top },
        { x: rect.left + rect.width, y: rect.top + rect.height },
        { x: rect.left, y: rect.top + rect.height },
    ];

    const polygon = new fabric.Polygon(points, {
        fill: rect.fill,
        stroke: color,
        strokeWidth: 2,
        selectable: false,
        evented: false,
        lockRotation: true,
        hasRotatingPoint: false,
        objectCaching: false,
        strokeUniform: true,
    });

    canvas.remove(rect);
    canvas.add(polygon);

    region.shape = polygon;
    region.shapeType = "polygon";
    region.controlPoints = [];

    createControlPoints(region);
    updateRegionList();
}

// ---------------------------------------------------------------
// Polygon vertex control points
// ---------------------------------------------------------------

function createControlPoints(region) {
    const polygon = region.shape;
    const color = polygon.stroke;
    const matrix = polygon.calcTransformMatrix();

    // Remove old control points if any
    removeControlPoints(region);

    region.controlPoints = polygon.points.map((pt, idx) => {
        const transformed = fabric.util.transformPoint(
            { x: pt.x - polygon.pathOffset.x, y: pt.y - polygon.pathOffset.y },
            matrix
        );

        const circle = new fabric.Circle({
            left: transformed.x,
            top: transformed.y,
            radius: 6,
            fill: "#fff",
            stroke: color,
            strokeWidth: 2,
            originX: "center",
            originY: "center",
            hasBorders: false,
            hasControls: false,
            selectable: interactionMode === "select",
            evented: interactionMode === "select",
        });
        circle._isControlPoint = true;
        circle._regionId = region.id;
        circle._pointIndex = idx;
        canvas.add(circle);
        return circle;
    });
}

function removeControlPoints(region) {
    if (region.controlPoints) {
        region.controlPoints.forEach(cp => canvas.remove(cp));
        region.controlPoints = [];
    }
}

function updateControlPoints(region) {
    const polygon = region.shape;
    const matrix = polygon.calcTransformMatrix();

    if (!region.controlPoints || region.controlPoints.length !== polygon.points.length) {
        createControlPoints(region);
        return;
    }

    polygon.points.forEach((pt, idx) => {
        const transformed = fabric.util.transformPoint(
            { x: pt.x - polygon.pathOffset.x, y: pt.y - polygon.pathOffset.y },
            matrix
        );
        region.controlPoints[idx].set({ left: transformed.x, top: transformed.y });
        region.controlPoints[idx].setCoords();
    });
}

function onControlPointMoved(cp) {
    const region = regions.find(r => r.id === cp._regionId);
    if (!region || region.shapeType !== "polygon") return;

    const polygon = region.shape;
    const matrix = polygon.calcTransformMatrix();
    const invMatrix = fabric.util.invertTransform(matrix);

    const canvasPt = { x: cp.left, y: cp.top };
    const localPt = fabric.util.transformPoint(canvasPt, invMatrix);

    polygon.points[cp._pointIndex] = {
        x: localPt.x + polygon.pathOffset.x,
        y: localPt.y + polygon.pathOffset.y,
    };

    polygon.setCoords();
    polygon.dirty = true;
    canvas.renderAll();

    // Update label position
    const bound = polygon.getBoundingRect(true);
    const vpt = canvas.viewportTransform;
    const left = (bound.left - vpt[4]) / vpt[0];
    const top = (bound.top - vpt[5]) / vpt[3];
    region.label.set({ left: left + 4, top: top + 2 });
    canvas.renderAll();
}

// ---------------------------------------------------------------
// Editable shape helpers
// ---------------------------------------------------------------

function syncLabelPosition(opt) {
    const target = opt.target;
    if (target._isControlPoint) {
        onControlPointMoved(target);
        return;
    }
    const region = regions.find((r) => r.shape === target);
    if (!region) return;

    const bound = target.getBoundingRect(true);
    const vpt = canvas.viewportTransform;
    const left = (bound.left - vpt[4]) / vpt[0];
    const top = (bound.top - vpt[5]) / vpt[3];

    region.label.set({ left: left + 4, top: top + 2 });
    canvas.renderAll();
}

function onObjectModified(opt) {
    const target = opt.target;

    if (target._isControlPoint) {
        onControlPointMoved(target);
        return;
    }

    const region = regions.find((r) => r.shape === target);
    if (!region) return;

    if (region.shapeType === "rect") {
        const newWidth = target.width * target.scaleX;
        const newHeight = target.height * target.scaleY;
        target.set({
            width: newWidth,
            height: newHeight,
            scaleX: 1,
            scaleY: 1,
        });
        target.setCoords();

        region.label.set({
            left: target.left + 4,
            top: target.top + 2,
        });
    } else if (region.shapeType === "polygon") {
        updateControlPoints(region);
        const bound = target.getBoundingRect(true);
        const vpt = canvas.viewportTransform;
        const left = (bound.left - vpt[4]) / vpt[0];
        const top = (bound.top - vpt[5]) / vpt[3];
        region.label.set({ left: left + 4, top: top + 2 });
    }
    canvas.renderAll();
}

// ---------------------------------------------------------------
// Region management
// ---------------------------------------------------------------

function updateRegionList() {
    const list = document.getElementById("region-list");
    const noRegions = document.getElementById("no-regions");
    document.getElementById("region-count").textContent = regions.length;
    document.getElementById("btn-submit").disabled = regions.length === 0;

    if (regions.length === 0) {
        list.innerHTML = "";
        noRegions.style.display = "";
        return;
    }
    noRegions.style.display = "none";

    list.innerHTML = regions.map((r, idx) => {
        const color = COLORS[idx % COLORS.length];
        const options = REGION_TYPES.map(
            (rt) => `<option value="${rt.value}" ${rt.value === r.type ? "selected" : ""}>${rt.label}</option>`
        ).join("");

        return `
        <div class="region-item" style="border-left: 3px solid ${color};">
            <div class="region-header">
                <strong style="color:${color};">Region ${idx + 1} <span style="font-weight:400;font-size:0.8em;color:#718096;">${r.shapeType === "polygon" ? "polygon" : "rect"}</span></strong>
                <button class="btn btn-sm btn-danger" onclick="removeRegion(${r.id})">Remove</button>
            </div>
            <label>Type</label>
            <select onchange="updateRegionType(${r.id}, this.value)">${options}</select>
            <label>Title / Headline</label>
            <input type="text" value="${escapeHtml(r.title)}" placeholder="Optional"
                   onchange="updateRegionTitle(${r.id}, this.value)">
        </div>`;
    }).join("");
}

function removeRegion(id) {
    const idx = regions.findIndex((r) => r.id === id);
    if (idx === -1) return;

    const region = regions[idx];
    canvas.remove(region.shape);
    canvas.remove(region.label);
    if (region.controlPoints) {
        region.controlPoints.forEach(cp => canvas.remove(cp));
    }
    regions.splice(idx, 1);

    // Renumber labels and recolor
    regions.forEach((r, i) => {
        const c = COLORS[i % COLORS.length];
        r.label.set({ text: String(i + 1), fill: c });
        r.shape.set({ stroke: c, fill: c + "22" });
        if (r.shapeType === "rect") {
            r.shape.set({ cornerColor: c });
        }
        if (r.controlPoints) {
            r.controlPoints.forEach(cp => cp.set({ stroke: c }));
        }
    });
    canvas.renderAll();
    updateRegionList();
}

function updateRegionType(id, value) {
    const region = regions.find((r) => r.id === id);
    if (region) region.type = value;
}

function updateRegionTitle(id, value) {
    const region = regions.find((r) => r.id === id);
    if (region) region.title = value;
}

function deleteSelected() {
    const active = canvas.getActiveObject();
    if (!active) return;

    const region = regions.find((r) => r.shape === active);
    if (region) {
        removeRegion(region.id);
        return;
    }
    if (active._isControlPoint) {
        removeRegion(active._regionId);
    }
}

// ---------------------------------------------------------------
// Skip
// ---------------------------------------------------------------

function skipPage() {
    if (currentPageId) {
        skippedPages.push(currentPageId);
    }
    loadNextPage();
}

// ---------------------------------------------------------------
// Submission
// ---------------------------------------------------------------

async function submitAnnotations() {
    if (regions.length === 0 || !currentPageId) return;

    const btn = document.getElementById("btn-submit");
    btn.disabled = true;
    btn.textContent = "Submitting…";

    const payload = {
        publication_date: document.getElementById("pub-date").value.trim() || null,
        page_number: document.getElementById("page-number").value.trim() || null,
        regions: regions.map((r) => {
            const base = { region_type: r.type, title: r.title || null, shape_type: r.shapeType };
            if (r.shapeType === "polygon") {
                const polygon = r.shape;
                const matrix = polygon.calcTransformMatrix();
                base.points = polygon.points.map(pt => {
                    const transformed = fabric.util.transformPoint(
                        { x: pt.x - polygon.pathOffset.x, y: pt.y - polygon.pathOffset.y },
                        matrix
                    );
                    return {
                        x: transformed.x / baseCanvasW,
                        y: transformed.y / baseCanvasH,
                    };
                });
            } else {
                base.x = r.shape.left / baseCanvasW;
                base.y = r.shape.top / baseCanvasH;
                base.width = r.shape.width / baseCanvasW;
                base.height = r.shape.height / baseCanvasH;
            }
            return base;
        }),
    };

    try {
        const resp = await fetch(`/api/page/${currentPageId}/annotate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (resp.ok) {
            document.getElementById("annotate-ui").style.display = "none";
            document.getElementById("loading").style.display = "";
            document.getElementById("loading-text").textContent = "Saved! Loading next page…";
            setTimeout(() => {
                document.getElementById("loading-text").textContent = "Loading next page…";
                loadNextPage();
            }, 800);
        } else {
            const err = await resp.json();
            alert("Submission error: " + (err.detail || "Unknown error"));
            btn.disabled = false;
            btn.textContent = "Submit Annotations";
        }
    } catch (err) {
        alert("Network error. Please try again.");
        btn.disabled = false;
        btn.textContent = "Submit Annotations";
    }
}

// ---------------------------------------------------------------
// Utility
// ---------------------------------------------------------------

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
