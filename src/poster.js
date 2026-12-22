// Renders a downloadable museum-framed PNG verdict poster on the client.

import { stampForScore } from "./prompts.js";

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function downloadVerdictPoster({ promptText, imageUrl, verdict }) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 760;
  const ctx = canvas.getContext("2d");

  // Warm studio frame background
  ctx.fillStyle = "#161412";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Inner cream poster card
  ctx.fillStyle = "#faf6ee";
  ctx.beginPath();
  ctx.roundRect(40, 40, 880, 680, 20);
  ctx.fill();

  // Header label
  ctx.fillStyle = "#8b8175";
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText("SKETCHCOURT · OFFICIAL VERDICT", 76, 86);

  // Prompt title
  ctx.fillStyle = "#181614";
  ctx.font = '700 32px "Fraunces", Georgia, serif';
  const promptLines = wrapText(ctx, promptText, 640);
  promptLines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 76, 128 + i * 36));

  // Score badge top-right
  const stamp = stampForScore(verdict.score);
  ctx.fillStyle = "#181614";
  ctx.font = '800 58px "Fraunces", Georgia, serif';
  ctx.textAlign = "right";
  ctx.fillText(String(verdict.score), 884, 130);
  ctx.fillStyle = "#8b8175";
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText("OUT OF 100", 884, 152);
  ctx.textAlign = "left";

  // Doodle artwork frame
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = imageUrl;
  });
  const artY = 178;
  const artW = 540;
  const artH = 405;
  ctx.strokeStyle = "rgba(24,22,20,0.14)";
  ctx.lineWidth = 2;
  ctx.fillStyle = "#faf6ee";
  ctx.fillRect(76, artY, artW, artH);
  ctx.drawImage(img, 76, artY, artW, artH);
  ctx.strokeRect(76, artY, artW, artH);

  // Rubber stamp over bottom-right of artwork
  ctx.save();
  ctx.translate(520, artY + 336);
  ctx.rotate(-0.14);
  ctx.strokeStyle = stamp.color;
  ctx.lineWidth = 4;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  const sw = ctx.measureText(stamp.label).width + 28;
  ctx.fillStyle = "rgba(250, 246, 238, 0.9)";
  ctx.beginPath();
  ctx.roundRect(-sw / 2, -22, sw, 40, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stamp.color;
  ctx.textAlign = "center";
  ctx.fillText(stamp.label, 0, 4);
  ctx.restore();

  // Right column commentary
  const colX = 648;
  const colW = 236;
  ctx.fillStyle = "#d97706";
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText("WHAT THE JURY SEES", colX, artY + 18);
  ctx.fillStyle = "#292524";
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  let curY = artY + 42;
  for (const ln of wrapText(ctx, `"${verdict.guess}"`, colW).slice(0, 4)) {
    ctx.fillText(ln, colX, curY);
    curY += 22;
  }

  curY += 18;
  const lead = verdict.judges[0];
  if (lead) {
    ctx.fillStyle = "#e8553e";
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(lead.name.toUpperCase(), colX, curY);
    curY += 22;
    ctx.fillStyle = "#44403c";
    ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
    for (const ln of wrapText(ctx, lead.comment, colW).slice(0, 6)) {
      ctx.fillText(ln, colX, curY);
      curY += 20;
    }
  }

  // Footer
  ctx.fillStyle = "#78716c";
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText("Made with pollinations.ai · sketch-court · " + verdict.model, 76, 676);

  const link = document.createElement("a");
  link.download = `sketchcourt-${verdict.score}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
