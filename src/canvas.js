// Smooth HTML5 drawing board with undo stack, touch support, and compact JPEG export.

export const PAPER_COLOR = "#faf6ee";

export const SWATCHES = [
  { id: "charcoal", hex: "#1b1917", label: "Charcoal" },
  { id: "vermilion", hex: "#e8553e", label: "Vermilion" },
  { id: "cobalt", hex: "#2563eb", label: "Cobalt" },
  { id: "forest", hex: "#15803d", label: "Forest" },
  { id: "mustard", hex: "#d97706", label: "Mustard" },
  { id: "violet", hex: "#7c3aed", label: "Violet" },
  { id: "terracotta", hex: "#9a3412", label: "Terracotta" },
];

export class SketchBoard {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onChange = onChange;
    this.color = SWATCHES[0].hex;
    this.size = 9;
    this.erasing = false;
    this.locked = false;
    this.drawing = false;
    this.lastPoint = null;
    this.history = [];
    this.hasInk = false;

    this._fillPaper();
    this._snapshot();
    this._bind();
  }

  _fillPaper() {
    this.ctx.fillStyle = PAPER_COLOR;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _snapshot() {
    try {
      this.history.push(this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height));
      if (this.history.length > 24) this.history.shift();
    } catch {
      // Ignore memory-limited environments.
    }
    this.onChange?.({ canUndo: this.history.length > 1, hasInk: this.hasInk });
  }

  _pointFromEvent(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  _strokeSegment(from, to) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = this.erasing ? PAPER_COLOR : this.color;
    ctx.lineWidth = this.erasing ? this.size * 2.4 : this.size;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  }

  _bind() {
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.locked || e.button > 0) return;
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.drawing = true;
      const pt = this._pointFromEvent(e);
      this.lastPoint = pt;
      this._strokeSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
      if (!this.erasing) {
        this.hasInk = true;
        this.onChange?.({ canUndo: this.history.length > 1, hasInk: true });
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.drawing || this.locked) return;
      e.preventDefault();
      const pt = this._pointFromEvent(e);
      if (this.lastPoint) this._strokeSegment(this.lastPoint, pt);
      this.lastPoint = pt;
    });

    const endStroke = () => {
      if (!this.drawing) return;
      this.drawing = false;
      this.lastPoint = null;
      this._snapshot();
    };

    this.canvas.addEventListener("pointerup", endStroke);
    this.canvas.addEventListener("pointercancel", endStroke);
  }

  setColor(hex) {
    this.color = hex;
    this.erasing = false;
  }

  setSize(size) {
    this.size = size;
  }

  toggleEraser() {
    this.erasing = !this.erasing;
    return this.erasing;
  }

  setLocked(locked) {
    this.locked = locked;
    this.canvas.style.cursor = locked ? "not-allowed" : "crosshair";
  }

  undo() {
    if (this.history.length <= 1) return;
    this.history.pop();
    const prev = this.history[this.history.length - 1];
    this.ctx.putImageData(prev, 0, 0);
    this.hasInk = this.history.length > 1;
    this.onChange?.({ canUndo: this.history.length > 1, hasInk: this.hasInk });
  }

  clear() {
    this._fillPaper();
    this.hasInk = false;
    this.history = [];
    this._snapshot();
  }

  /** Export a compact 480x360 JPEG data URL to keep vision token usage tiny and cheap. */
  exportForVision() {
    const tmp = document.createElement("canvas");
    tmp.width = 480;
    tmp.height = 360;
    const tctx = tmp.getContext("2d");
    tctx.fillStyle = PAPER_COLOR;
    tctx.fillRect(0, 0, tmp.width, tmp.height);
    tctx.drawImage(this.canvas, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL("image/jpeg", 0.82);
  }

  /** Small thumbnail for local gallery storage. */
  exportThumbnail() {
    const tmp = document.createElement("canvas");
    tmp.width = 240;
    tmp.height = 180;
    const tctx = tmp.getContext("2d");
    tctx.fillStyle = PAPER_COLOR;
    tctx.fillRect(0, 0, tmp.width, tmp.height);
    tctx.drawImage(this.canvas, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL("image/jpeg", 0.68);
  }
}
