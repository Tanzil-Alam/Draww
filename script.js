var canvas = document.getElementById("drawBoard");
var ctx = canvas.getContext("2d");

var bgColor = "#ffffff";
ctx.fillStyle = bgColor;
ctx.fillRect(0, 0, canvas.width, canvas.height);

var history = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
var redoStack = [];
var isDrawing = false;
var brushColor = "#3e8dd2";
var brushSize = 4;
var currentTool = "pen";
var startX = 0;
var startY = 0;
var snapshot = null;

function updateToolLabel() {
    document.getElementById("toolLabel").innerText = currentTool.toUpperCase();
    var buttons = document.querySelectorAll(".tool-btn");
    for (var i = 0; i < buttons.length; i++) {
        var btn = buttons[i];
        if (btn.getAttribute("data-tool") === currentTool) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    }
}

function saveState() {
    history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    redoStack = [];
}

function undoStroke() {
    if (history.length > 1) {
        redoStack.push(history.pop());
        ctx.putImageData(history[history.length - 1], 0, 0);
    }
}

function redoStroke() {
    if (redoStack.length > 0) {
        var nextState = redoStack.pop();
        history.push(nextState);
        ctx.putImageData(nextState, 0, 0);
    }
}

function changeBgColor(val) {
    bgColor = val;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (currentTool === "eraser") {
        brushColor = bgColor;
    }
    saveState();
}

function changeColor(val) {
    brushColor = val;
    if (currentTool === "eraser") {
        currentTool = "pen";
        updateToolLabel();
    }
}

function setPreset(hex) {
    brushColor = hex;
    document.getElementById("colorPicker").value = hex;
    if (currentTool === "eraser") {
        currentTool = "pen";
        updateToolLabel();
    }
}

function changeSize(val) {
    brushSize = parseInt(val, 10);
    document.getElementById("sizeLabel").innerText = brushSize;
}

function useTool(tool) {
    currentTool = tool;
    if (tool === "eraser") {
        brushColor = bgColor;
    } else {
        brushColor = document.getElementById("colorPicker").value;
    }
    updateToolLabel();
}

function usePen() { useTool("pen"); }
function useMarker() { useTool("marker"); }
function useSpray() { useTool("spray"); }
function useLine() { useTool("line"); }
function useRect() { useTool("rect"); }
function useCircle() { useTool("circle"); }
function useFill() { useTool("fill"); }
function useText() { useTool("text"); }
function usePicker() { useTool("picker"); }
function useEraser() { useTool("eraser"); }

function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map(function (c) {
        var hex = c.toString(16);
        return hex.length === 1 ? "0" + hex : hex;
    }).join("");
}

function hexToRgb(hex) {
    var clean = hex.replace("#", "");
    return [
        parseInt(clean.substring(0, 2), 16),
        parseInt(clean.substring(2, 4), 16),
        parseInt(clean.substring(4, 6), 16)
    ];
}

function floodFill(x, y, fillRgb) {
    var imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var data = imgData.data;
    var w = canvas.width;
    var h = canvas.height;
    var startIdx = (y * w + x) * 4;
    var sr = data[startIdx];
    var sg = data[startIdx + 1];
    var sb = data[startIdx + 2];

    if (sr === fillRgb[0] && sg === fillRgb[1] && sb === fillRgb[2]) return;

    var stack = [[x, y]];
    while (stack.length > 0) {
        var pos = stack.pop();
        var px = pos[0];
        var py = pos[1];
        if (px < 0 || px >= w || py < 0 || py >= h) continue;

        var idx = (py * w + px) * 4;
        if (Math.abs(data[idx] - sr) <= 25 &&
            Math.abs(data[idx + 1] - sg) <= 25 &&
            Math.abs(data[idx + 2] - sb) <= 25) {
            data[idx] = fillRgb[0];
            data[idx + 1] = fillRgb[1];
            data[idx + 2] = fillRgb[2];
            data[idx + 3] = 255;

            stack.push([px + 1, py]);
            stack.push([px - 1, py]);
            stack.push([px, py + 1]);
            stack.push([px, py - 1]);
        }
    }
    ctx.putImageData(imgData, 0, 0);
}

function sprayDots(x, y) {
    var radius = Math.max(8, brushSize * 2);
    var density = Math.max(15, brushSize * 3);
    ctx.fillStyle = brushColor;
    for (var i = 0; i < density; i++) {
        var angle = Math.random() * Math.PI * 2;
        var dist = Math.random() * radius;
        var dx = x + Math.cos(angle) * dist;
        var dy = y + Math.sin(angle) * dist;
        ctx.fillRect(dx, dy, 1.5, 1.5);
    }
}

function clearBoard() {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveState();
}

function saveImage() {
    var link = document.createElement("a");
    link.download = "simple-draw.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
}

document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoStroke();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redoStroke();
    }
});

canvas.onmousedown = function (e) {
    if (currentTool === "picker") {
        var pixel = ctx.getImageData(e.offsetX, e.offsetY, 1, 1).data;
        var pickedHex = rgbToHex(pixel[0], pixel[1], pixel[2]);
        setPreset(pickedHex);
        currentTool = "pen";
        updateToolLabel();
        return;
    }
    if (currentTool === "fill") {
        floodFill(Math.floor(e.offsetX), Math.floor(e.offsetY), hexToRgb(brushColor));
        saveState();
        return;
    }
    if (currentTool === "text") {
        var userText = prompt("Enter text to place on canvas:");
        if (userText && userText.trim() !== "") {
            var fontSize = Math.max(14, brushSize * 3);
            ctx.fillStyle = brushColor;
            ctx.font = fontSize + "px Arial, sans-serif";
            ctx.fillText(userText, e.offsetX, e.offsetY);
            saveState();
        }
        return;
    }
    isDrawing = true;
    startX = e.offsetX;
    startY = e.offsetY;
    snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (currentTool === "spray") {
        sprayDots(startX, startY);
        return;
    }
    ctx.beginPath();
    ctx.moveTo(startX, startY);
};

canvas.onmousemove = function (e) {
    if (!isDrawing) return;
    var shouldFill = document.getElementById("fillCheck").checked;
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";

    if (currentTool === "marker") {
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = Math.max(12, brushSize * 2);
        ctx.lineCap = "square";
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();
        ctx.globalAlpha = 1.0;
    } else if (currentTool === "spray") {
        sprayDots(e.offsetX, e.offsetY);
    } else if (currentTool === "line") {
        ctx.putImageData(snapshot, 0, 0);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();
    } else if (currentTool === "rect") {
        ctx.putImageData(snapshot, 0, 0);
        if (shouldFill) {
            ctx.fillRect(startX, startY, e.offsetX - startX, e.offsetY - startY);
        } else {
            ctx.strokeRect(startX, startY, e.offsetX - startX, e.offsetY - startY);
        }
    } else if (currentTool === "circle") {
        ctx.putImageData(snapshot, 0, 0);
        var rx = Math.abs(e.offsetX - startX) / 2;
        var ry = Math.abs(e.offsetY - startY) / 2;
        var cx = Math.min(startX, e.offsetX) + rx;
        var cy = Math.min(startY, e.offsetY) + ry;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (shouldFill) {
            ctx.fill();
        } else {
            ctx.stroke();
        }
    } else {
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();
    }
};

canvas.onmouseup = function () {
    if (isDrawing) {
        isDrawing = false;
        ctx.globalAlpha = 1.0;
        saveState();
    }
};

canvas.onmouseleave = function () {
    if (isDrawing) {
        isDrawing = false;
        ctx.globalAlpha = 1.0;
        saveState();
    }
};

updateToolLabel();