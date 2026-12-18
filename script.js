
// Getting the canvas
const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const canvasContainer = document.querySelector(".canvas-container");

// Setting canvas size
canvas.width = canvas.getBoundingClientRect().width;
canvas.height = canvas.getBoundingClientRect().height;

// Drawing variables
let drawing = false;
let currentTool = "pen";
let currentcolor = "#000000";
let backgroundColor = "#ffffff";
let gridEnabled = true;
let zoom = 1;
let brushSize = 3;

// Highlight selected tools
function setActiveTool(tool){

    document.querySelectorAll(".tool-panel button").forEach(function(button){
        button.classList.remove("active");
    });

    document.getElementById(tool).classList.add("active");
}

// Variables for shapes
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let currentStroke = [];

// Store previous drawings
let undoHistory = [];
let redoHistory = [];

// Store individual objects
let objects = [];
let selectedObject = null;
let movingObject = false;

// Hand tool variables
let panning = false;
let panStartX = 0;
let panStartY = 0;

// Camera position
let cameraX = 0;
let cameraY = 0;

// Save canvas before making changes
function saveCanvas() {
    undoHistory.push(JSON.parse(JSON.stringify(objects)));
    redoHistory = [];
}

// Draw selection highlight
function drawSelection() {

    if (selectedObject === null || selectedObject === -1) {
        return;
    }

    let object = objects[selectedObject];

    if (!object) return;

    ctx.strokeStyle = "#D4AF37";
    ctx.lineWidth = 2 / zoom;
    ctx.setLineDash([5 / zoom, 5 / zoom]);

    // Highlight rectangle
    if (object.type === "rectangle") {

        ctx.strokeRect(
            object.x - 5,
            object.y - 5,
            object.width + 10,
            object.height + 10
        );
    }

    // Highlight circle
    else if (object.type === "circle") {

        ctx.beginPath();

        ctx.arc(
            object.x,
            object.y,
            object.radius + 5,
            0,
            Math.PI * 2
        );

        ctx.stroke();
    }

    // Highlight text
    else if (object.type === "text") {

        ctx.font = "20px Arial";

        let textWidth = ctx.measureText(object.text).width;

        ctx.strokeRect(
            object.x - 5,
            object.y - 25,
            textWidth + 10,
            35
        );
    }

    // Highlight pen, eraser and highlighter
    else if (
        object.type === "pen" ||
        object.type === "eraser" ||
        object.type === "highlighter"
    ) {

        if (object.points.length === 0) return;

        let minX = Math.min(...object.points.map(point => point.x));
        let maxX = Math.max(...object.points.map(point => point.x));

        let minY = Math.min(...object.points.map(point => point.y));
        let maxY = Math.max(...object.points.map(point => point.y));

        ctx.strokeRect(
            minX - 5,
            minY - 5,
            maxX - minX + 10,
            maxY - minY + 10
        );
    }

    ctx.setLineDash([]);
}

// Draw grid
function drawGrid() {

    if (!gridEnabled) return;

    let gridSize = 25;

    let startGridX = Math.floor(cameraX / gridSize) * gridSize;
    let startGridY = Math.floor(cameraY / gridSize) * gridSize;

    let endGridX = cameraX + canvas.width / zoom;
    let endGridY = cameraY + canvas.height / zoom;

    ctx.beginPath();

    ctx.strokeStyle = "#dddddd";
    ctx.lineWidth = 1 / zoom;

    // Vertical lines
    for (let x = startGridX; x <= endGridX; x += gridSize) {

        ctx.moveTo(x, cameraY);
        ctx.lineTo(x, endGridY);
    }

    // Horizontal lines
    for (let y = startGridY; y <= endGridY; y += gridSize) {

        ctx.moveTo(cameraX, y);
        ctx.lineTo(endGridX, y);
    }

    ctx.stroke();
}

// Draw all objects
function redrawObjects(){

    // Clear the canvas
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw background
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply camera position and zoom
    ctx.setTransform(
        zoom, 0,
        0, zoom,
        -cameraX * zoom,
        -cameraY * zoom
    );

    // Draw grid
    drawGrid();

    // Draw all objects
    objects.forEach(function(object){

        // Draw pen, eraser and highlighter strokes
        if (
            object.type === "pen" ||
            object.type === "eraser" ||
            object.type === "highlighter"
        ){

            if (object.points.length === 0) return;

            ctx.beginPath();

            ctx.moveTo(
                object.points[0].x,
                object.points[0].y
            );

            for (let i = 1; i < object.points.length; i++) {

                ctx.lineTo(
                    object.points[i].x,
                    object.points[i].y
                );
            }

            ctx.lineWidth = object.size;
            ctx.lineCap = "square";
            ctx.lineJoin = "round";

            if (object.type === "pen") {

                ctx.strokeStyle = object.color;
                ctx.globalAlpha = 1;
            }

            else if (object.type === "eraser") {

                ctx.globalCompositeOperation = "destination-out";
                ctx.globalAlpha = 1;
            }

            else if (object.type === "highlighter") {

                ctx.strokeStyle = object.color;
                ctx.globalAlpha = 0.25;
            }

            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
        }

        // Draw text
        else if (object.type === "text") {

            ctx.font = "20px Arial";
            ctx.fillStyle = object.color;

            ctx.fillText(
                object.text,
                object.x,
                object.y
            );
        }

        // Draw rectangle
        else if (object.type === "rectangle") {

            ctx.strokeStyle = object.color;
            ctx.lineWidth = object.size;

            ctx.strokeRect(
                object.x,
                object.y,
                object.width,
                object.height
            );
        }

        // Draw circle
        else if (object.type === "circle") {

            ctx.beginPath();

            ctx.arc(
                object.x,
                object.y,
                object.radius,
                0,
                Math.PI * 2
            );

            ctx.strokeStyle = object.color;
            ctx.lineWidth = object.size;

            ctx.stroke();
        }
    });

    // Draw selection
    drawSelection();

    // Restore normal canvas coordinates
    ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Find which object was clicked
function findObject(position) {

    // Check newest objects first
    for (let i = objects.length - 1; i >= 0; i--) {

        let object = objects[i];

        // Check pen stroke
        if (
            object.type === "pen" ||
            object.type === "eraser" ||
            object.type === "highlighter"
        ){

            for (let point of object.points) {

                let distance = Math.sqrt(
                    Math.pow(position.x - point.x, 2) +
                    Math.pow(position.y - point.y, 2)
                );

                if (distance < 15 + object.size) {
                    return i;
                }
            }
        }

        // Check rectangle
        else if (object.type === "rectangle") {

            let left = Math.min(object.x, object.x + object.width);
            let right = Math.max(object.x, object.x + object.width);

            let top = Math.min(object.y, object.y + object.height);
            let bottom = Math.max(object.y, object.y + object.height);

            if (
                position.x >= left &&
                position.x <= right &&
                position.y >= top &&
                position.y <= bottom
            ){
                return i;
            }
        }

        // Check circle
        else if (object.type === "circle") {

            let distance = Math.sqrt(
                Math.pow(position.x - object.x, 2) +
                Math.pow(position.y - object.y, 2)
            );

            if (Math.abs(distance - object.radius) < 15 + object.size) {
                return i;
            }
        }

        // Check text
        else if (object.type === "text") {

            ctx.font = "20px Arial";

            let textWidth = ctx.measureText(object.text).width;

            if (
                position.x >= object.x &&
                position.x <= object.x + textWidth &&
                position.y >= object.y - 20 &&
                position.y <= object.y + 5
            ){
                return i;
            }
        }
    }

    return -1;
}

// Getting mouse position
function getMousePosition(event) {

    let rect = canvas.getBoundingClientRect();

    let screenX = event.clientX - rect.left;
    let screenY = event.clientY - rect.top;

    return {
        x: screenX / zoom + cameraX,
        y: screenY / zoom + cameraY
    };
}

// Select the pen tool
document.getElementById("pen").addEventListener("click", function () {

    currentTool = "pen";
    setActiveTool("pen");
});

// Select the move tool
document.getElementById("move").addEventListener("click", function () {

    currentTool = "move";
    setActiveTool("move");
});

// Select the eraser tool
document.getElementById("eraser").addEventListener("click", function () {

    currentTool = "eraser";
    setActiveTool("eraser");
});

// Select rectangle tool
document.getElementById("rectangle").addEventListener("click", function () {

    currentTool = "rectangle";
    setActiveTool("rectangle");
});

// Select circle tool
document.getElementById("circle").addEventListener("click", function () {

    currentTool = "circle";
    setActiveTool("circle");
});

// Select text tool
document.getElementById("text").addEventListener("click", function () {

    currentTool = "text";
    setActiveTool("text");
});

// Highlighter tool
document.getElementById("highlighter").addEventListener("click", function () {

    currentTool = "highlighter";
    setActiveTool("highlighter");
});

// Hand tool
document.getElementById("hand").addEventListener("click", function () {

    currentTool = "hand";
    setActiveTool("hand");
});

// Set pen as the default active tool
setActiveTool("pen");

// Change drawing color
document.getElementById("colorPicker").addEventListener("input", function () {

    currentcolor = this.value;
});

// Change background color
document.getElementById("backgroundColor").addEventListener("input", function(){

    backgroundColor = this.value;
    canvas.style.backgroundColor = backgroundColor;

    redrawObjects();
});

// Grid button
document.getElementById("grid").addEventListener("click", function () {

    gridEnabled = !gridEnabled;

    this.textContent = gridEnabled ? "Grid: On" : "Grid: Off";

    redrawObjects();
});

// Set initial background and grid
canvas.style.backgroundColor = backgroundColor;
document.getElementById("grid").textContent = "Grid: On";

// Change brush size
document.getElementById("brushSize").addEventListener("input", function () {

    brushSize = Number(this.value);

    document.getElementById("sizeValue").textContent = brushSize;
});

// Undo button
document.getElementById("undo").addEventListener("click", function () {

    if (undoHistory.length > 0) {

        redoHistory.push(JSON.parse(JSON.stringify(objects)));

        objects = undoHistory.pop();

        selectedObject = null;

        redrawObjects();
    }
});

// Redo button
document.getElementById("redo").addEventListener("click", function () {

    if (redoHistory.length > 0) {

        undoHistory.push(JSON.parse(JSON.stringify(objects)));

        objects = redoHistory.pop();

        selectedObject = null;

        redrawObjects();
    }
});

// Clear the whiteboard
document.getElementById("clear").addEventListener("click", function () {

    saveCanvas();

    objects = [];
    selectedObject = null;

    redrawObjects();
});

// Delete selected object
document.getElementById("delete").addEventListener("click", function(){

    if (selectedObject !== null && selectedObject !== -1) {

        saveCanvas();

        objects.splice(selectedObject, 1);

        selectedObject = null;

        redrawObjects();
    }
});

// Download the whiteboard
document.getElementById("download").addEventListener("click", function(){

    let downloadCanvas = document.createElement("canvas");
    let downloadCtx = downloadCanvas.getContext("2d");

    downloadCanvas.width = canvas.width;
    downloadCanvas.height = canvas.height;

    downloadCtx.fillStyle = backgroundColor;

    downloadCtx.fillRect(
        0,
        0,
        downloadCanvas.width,
        downloadCanvas.height
    );

    downloadCtx.drawImage(canvas, 0, 0);

    let link = document.createElement("a");

    link.download = "RayBoard.png";
    link.href = downloadCanvas.toDataURL("image/png");

    link.click();
});

// Update zoom
function updateZoom(){

    document.getElementById("zoomLevel").textContent =
        Math.round(zoom * 100) + "%";

    redrawObjects();
}

// Zoom around the center of the screen
function changeZoom(newZoom) {

    let centerX = cameraX + canvas.width / (2 * zoom);
    let centerY = cameraY + canvas.height / (2 * zoom);

    zoom = Math.max(0.5, Math.min(2, newZoom));

    cameraX = centerX - canvas.width / (2 * zoom);
    cameraY = centerY - canvas.height / (2 * zoom);

    updateZoom();
}

// Zoom in
document.getElementById("zoomIn").addEventListener("click", function () {

    changeZoom(Number((zoom + 0.1).toFixed(1)));
});

// Zoom out
document.getElementById("zoomOut").addEventListener("click", function () {

    changeZoom(Number((zoom - 0.1).toFixed(1)));
});

// Reset zoom
document.getElementById("resetZoom").addEventListener("click", function () {

    zoom = 1;
    cameraX = 0;
    cameraY = 0;

    updateZoom();
});

// Set initial zoom
updateZoom();

// Start drawing
canvas.addEventListener("pointerdown", function (event) {

    // Start panning
    if (currentTool === "hand") {

        panning = true;

        panStartX = event.clientX;
        panStartY = event.clientY;

        canvas.setPointerCapture(event.pointerId);

        return;
    }

    let position = getMousePosition(event);

    // Move selected object
    if (currentTool === "move") {

        selectedObject = findObject(position);

        if (selectedObject !== -1) {

            saveCanvas();

            movingObject = true;

            lastX = position.x;
            lastY = position.y;

            canvas.setPointerCapture(event.pointerId);
        }

        else {

            selectedObject = null;
            movingObject = false;
        }

        redrawObjects();

        return;
    }

    // Add text
    if (currentTool === "text") {

        let text = prompt("Enter your text:");

        if (text) {

            saveCanvas();

            objects.push({
                type: "text",
                text: text,
                x: position.x,
                y: position.y,
                color: currentcolor
            });

            redrawObjects();
        }

        return;
    }

    // Start normal drawing
    drawing = true;

    startX = position.x;
    startY = position.y;

    lastX = position.x;
    lastY = position.y;

    currentStroke = [];

    currentStroke.push({
        x: position.x,
        y: position.y
    });

    canvas.setPointerCapture(event.pointerId);

    saveCanvas();

    // Start drawing with camera transform
    ctx.setTransform(
        zoom, 0,
        0, zoom,
        -cameraX * zoom,
        -cameraY * zoom
    );

    ctx.beginPath();
    ctx.moveTo(startX, startY);
});

// Draw on the canvas
canvas.addEventListener("pointermove", function (event) {

    // Pan the canvas
    if (panning) {

        let moveX = event.clientX - panStartX;
        let moveY = event.clientY - panStartY;

        cameraX -= moveX / zoom;
        cameraY -= moveY / zoom;

        panStartX = event.clientX;
        panStartY = event.clientY;

        redrawObjects();

        return;
    }

    // Move selected objects
    if (movingObject && selectedObject !== null && selectedObject !== -1) {

        let position = getMousePosition(event);

        let object = objects[selectedObject];

        let moveX = position.x - lastX;
        let moveY = position.y - lastY;

        // Move pen stroke
        if (
            object.type === "pen" ||
            object.type === "eraser" ||
            object.type === "highlighter"
        ){

            object.points.forEach(function(point){

                point.x += moveX;
                point.y += moveY;
            });
        }

        // Move text
        else if (object.type === "text") {

            object.x += moveX;
            object.y += moveY;
        }

        // Move rectangle
        else if (object.type === "rectangle") {

            object.x += moveX;
            object.y += moveY;
        }

        // Move circle
        else if (object.type === "circle") {

            object.x += moveX;
            object.y += moveY;
        }

        lastX = position.x;
        lastY = position.y;

        redrawObjects();

        return;
    }

    if (drawing) {

        let position = getMousePosition(event);

        // Rectangle preview
        if (currentTool === "rectangle") {

            redrawObjects();

            ctx.setTransform(
                zoom, 0,
                0, zoom,
                -cameraX * zoom,
                -cameraY * zoom
            );

            ctx.strokeStyle = currentcolor;
            ctx.lineWidth = brushSize;

            ctx.strokeRect(
                startX,
                startY,
                position.x - startX,
                position.y - startY
            );

            ctx.setTransform(1, 0, 0, 1, 0, 0);
        }

        // Circle preview
        else if (currentTool === "circle") {

            redrawObjects();

            let radius = Math.sqrt(
                Math.pow(position.x - startX, 2) +
                Math.pow(position.y - startY, 2)
            );

            ctx.setTransform(
                zoom, 0,
                0, zoom,
                -cameraX * zoom,
                -cameraY * zoom
            );

            ctx.beginPath();

            ctx.arc(
                startX,
                startY,
                radius,
                0,
                Math.PI * 2
            );

            ctx.strokeStyle = currentcolor;
            ctx.lineWidth = brushSize;

            ctx.stroke();

            ctx.setTransform(1, 0, 0, 1, 0, 0);
        }

        // Pen, eraser and highlighter
        else {

            if (
                currentTool === "pen" ||
                currentTool === "eraser" ||
                currentTool === "highlighter"
            ){

                currentStroke.push({
                    x: position.x,
                    y: position.y
                });
            }

            ctx.setTransform(
                zoom, 0,
                0, zoom,
                -cameraX * zoom,
                -cameraY * zoom
            );

            ctx.beginPath();

            ctx.moveTo(lastX, lastY);
            ctx.lineTo(position.x, position.y);

            if (currentTool === "pen") {

                ctx.strokeStyle = currentcolor;
                ctx.lineWidth = brushSize;
                ctx.globalAlpha = 1;
            }

            else if (currentTool === "eraser") {

                ctx.globalCompositeOperation = "destination-out";
                ctx.lineWidth = brushSize;
                ctx.globalAlpha = 1;
            }

            else if (currentTool === "highlighter") {

                ctx.strokeStyle = currentcolor;
                ctx.lineWidth = brushSize;
                ctx.globalAlpha = 0.25;
            }

            ctx.lineCap = "square";
            ctx.lineJoin = "round";

            ctx.stroke();

            lastX = position.x;
            lastY = position.y;

            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";

            ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
    }
});

// Stop drawing and save object
canvas.addEventListener("pointerup", function (event) {

    // Stop moving objects
    movingObject = false;

    // Stop panning
    panning = false;

    if (drawing) {

        let position = getMousePosition(event);

        // Store pen, eraser and highlighter strokes
        if (
            currentTool === "pen" ||
            currentTool === "eraser" ||
            currentTool === "highlighter"
        ){

            currentStroke.push({
                x: position.x,
                y: position.y
            });

            objects.push({
                type: currentTool,
                points: currentStroke,
                color: currentcolor,
                size: brushSize
            });
        }

        // Store rectangle
        else if (currentTool === "rectangle") {

            objects.push({
                type: "rectangle",
                x: startX,
                y: startY,
                width: position.x - startX,
                height: position.y - startY,
                color: currentcolor,
                size: brushSize
            });
        }

        // Store circle
        else if (currentTool === "circle") {

            let radius = Math.sqrt(
                Math.pow(position.x - startX, 2) +
                Math.pow(position.y - startY, 2)
            );

            objects.push({
                type: "circle",
                x: startX,
                y: startY,
                radius: radius,
                color: currentcolor,
                size: brushSize
            });
        }
    }

    drawing = false;

    redrawObjects();
});

// Handle interrupted pointer actions
canvas.addEventListener("pointercancel", function () {

    drawing = false;
    movingObject = false;
    panning = false;

    redrawObjects();
});

canvas.addEventListener("lostpointercapture", function () {

    drawing = false;
    movingObject = false;
    panning = false;

    redrawObjects();
});

// Keyboard shortcuts
let previousTool = "pen";

document.addEventListener("keydown", function(event){

    // Don't trigger shortcuts while typing in an input
    if (
        event.target.tagName === "INPUT" ||
        event.target.tagName === "TEXTAREA"
    ){
        return;
    }

    // Space key for temporary hand tool
    if (event.code === "Space") {

        event.preventDefault();

        if (!event.repeat) {
            previousTool = currentTool;
        }

        currentTool = "hand";
        setActiveTool("hand");
    }

    // Pen shortcut
    else if (event.key.toLowerCase() === "p") {

        currentTool = "pen";
        setActiveTool("pen");
    }

    // Move shortcut
    else if (event.key.toLowerCase() === "m") {

        currentTool = "move";
        setActiveTool("move");
    }

    // Eraser shortcut
    else if (event.key.toLowerCase() === "e") {

        currentTool = "eraser";
        setActiveTool("eraser");
    }

    // Rectangle shortcut
    else if (event.key.toLowerCase() === "r") {

        currentTool = "rectangle";
        setActiveTool("rectangle");
    }

    // Circle shortcut
    else if (event.key.toLowerCase() === "c") {

        currentTool = "circle";
        setActiveTool("circle");
    }

    // Text shortcut
    else if (event.key.toLowerCase() === "t") {

        currentTool = "text";
        setActiveTool("text");
    }

    // Highlighter shortcut
    else if (event.key.toLowerCase() === "h") {

        currentTool = "highlighter";
        setActiveTool("highlighter");
    }

    // Undo shortcut
    else if (event.ctrlKey && event.key.toLowerCase() === "z") {

        event.preventDefault();
        document.getElementById("undo").click();
    }

    // Redo shortcut
    else if (event.ctrlKey && event.key.toLowerCase() === "y") {

        event.preventDefault();
        document.getElementById("redo").click();
    }

    // Delete selected object
    else if (event.key === "Delete") {

        document.getElementById("delete").click();
    }

    // Clear entire board
    else if (
        event.ctrlKey &&
        event.shiftKey &&
        event.key === "Backspace"
    ){

        event.preventDefault();
        document.getElementById("clear").click();
    }

    // Zoom in
    else if (
        event.ctrlKey &&
        (event.key === "+" || event.key === "=")
    ){

        event.preventDefault();
        document.getElementById("zoomIn").click();
    }

    // Zoom out
    else if (event.ctrlKey && event.key === "-") {

        event.preventDefault();
        document.getElementById("zoomOut").click();
    }

    // Reset zoom
    else if (event.ctrlKey && event.key === "0") {

        event.preventDefault();
        document.getElementById("resetZoom").click();
    }
});

// Return to the previous tool when Space is released
document.addEventListener("keyup", function(event) {

    if (event.code === "Space") {

        currentTool = previousTool;
        setActiveTool(previousTool);
    }
});

// Initial drawing
redrawObjects();
