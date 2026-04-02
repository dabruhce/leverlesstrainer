import React, { useEffect, useRef } from 'react';
import { BeatNote, HitGrade } from '@shared/types';

interface BeatMapRendererProps {
  notes: BeatNote[];
  currentTime: number;
  scrollSpeed: number;
  fps: number;
  resolvedNotes: Map<number, HitGrade>;
  hitFlash: { grade: HitGrade; time: number } | null;
  laneLabels: string[];
  activeLanes: Set<number>;
}

const LANE_WIDTH = 80;
const HIT_ZONE_Y = 500;
const CANVAS_HEIGHT = 600;
const PADDING = 20;

const GRADE_COLORS: Record<HitGrade, string> = {
  Perfect: '#00ff88',
  Close: '#44ddff',
  Late: '#ffdd00',
  Sloppy: '#ff8844',
  Miss: '#ff3344',
};

const GRADE_BG: Record<HitGrade, string> = {
  Perfect: '#004422',
  Close: '#0a2233',
  Late: '#332200',
  Sloppy: '#331a00',
  Miss: '#333',
};

export const BeatMapRenderer: React.FC<BeatMapRendererProps> = ({
  notes, currentTime, scrollSpeed, fps, resolvedNotes, hitFlash, laneLabels, activeLanes,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const laneCount = laneLabels.length;
  const canvasWidth = laneCount * LANE_WIDTH + PADDING * 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvasWidth;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const laneAreaLeft = PADDING;
    const laneAreaRight = PADDING + laneCount * LANE_WIDTH;

    // Clear
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, canvasWidth, CANVAS_HEIGHT);

    // Lane lines
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;
    for (let i = 0; i <= laneCount; i++) {
      const x = PADDING + i * LANE_WIDTH;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }

    // Frame tick marks
    const frameDuration = 1000 / fps;
    const topTime = currentTime + HIT_ZONE_Y / scrollSpeed;
    const bottomTime = currentTime - (CANVAS_HEIGHT - HIT_ZONE_Y) / scrollSpeed;
    const firstFrame = Math.floor(bottomTime / frameDuration);
    const lastFrame = Math.ceil(topTime / frameDuration);

    for (let f = firstFrame; f <= lastFrame; f++) {
      if (f < 0) continue;
      const frameTime = f * frameDuration;
      const y = HIT_ZONE_Y - (frameTime - currentTime) * scrollSpeed;
      if (y < 0 || y > CANVAS_HEIGHT - 24) continue;

      const isMajor = f % 10 === 0;
      const isMid = f % 5 === 0;

      ctx.strokeStyle = isMajor ? '#2a2a4e' : isMid ? '#1a1a3a' : '#131325';
      ctx.lineWidth = isMajor ? 1.5 : 0.5;
      ctx.beginPath();
      ctx.moveTo(laneAreaLeft, y);
      ctx.lineTo(laneAreaRight, y);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = '#335';
        ctx.font = '9px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${f}f`, laneAreaLeft - 4, y);
      }
    }

    // Active lane highlights
    for (const laneIdx of activeLanes) {
      if (laneIdx < 0 || laneIdx >= laneCount) continue;
      const lx = PADDING + laneIdx * LANE_WIDTH;
      const grad = ctx.createLinearGradient(lx, HIT_ZONE_Y - 80, lx, HIT_ZONE_Y + 20);
      grad.addColorStop(0, 'rgba(0,255,136,0)');
      grad.addColorStop(0.7, 'rgba(0,255,136,0.08)');
      grad.addColorStop(1, 'rgba(0,255,136,0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx, 0, LANE_WIDTH, CANVAS_HEIGHT - 24);
      ctx.fillStyle = 'rgba(0,255,136,0.25)';
      ctx.fillRect(lx, HIT_ZONE_Y - 4, LANE_WIDTH, 8);
    }

    // Separator between directions and buttons
    if (laneCount >= 8) {
      ctx.strokeStyle = '#2a2a4e';
      ctx.lineWidth = 2;
      const sepX = PADDING + 4 * LANE_WIDTH;
      ctx.beginPath();
      ctx.moveTo(sepX, 0);
      ctx.lineTo(sepX, CANVAS_HEIGHT);
      ctx.stroke();
    }

    // Hit zone
    const flashAge = hitFlash ? currentTime - hitFlash.time : 999;
    if (hitFlash && flashAge < 200) {
      const alpha = 1 - flashAge / 200;
      ctx.fillStyle = GRADE_COLORS[hitFlash.grade] + Math.round(alpha * 60).toString(16).padStart(2, '0');
      ctx.fillRect(PADDING, HIT_ZONE_Y - 25, laneCount * LANE_WIDTH, 50);
    }
    ctx.strokeStyle = '#4488ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PADDING, HIT_ZONE_Y);
    ctx.lineTo(PADDING + laneCount * LANE_WIDTH, HIT_ZONE_Y);
    ctx.stroke();

    // Collect labels for simultaneous notes (group labels)
    const labelsByY = new Map<number, { label: string; x: number }>();

    // Notes
    notes.forEach((note, idx) => {
      const grade = resolvedNotes.get(idx);
      const yStart = HIT_ZONE_Y - (note.time - currentTime) * scrollSpeed;
      const yEnd = HIT_ZONE_Y - (note.endTime - currentTime) * scrollSpeed;
      // yEnd is above yStart (earlier time = higher on screen)
      const yTop = Math.min(yStart, yEnd);
      const yBot = Math.max(yStart, yEnd);

      if (yBot < -60 || yTop > CANVAS_HEIGHT + 60) return;
      const lane = Math.min(note.lane, laneCount - 1);
      const x = PADDING + lane * LANE_WIDTH + LANE_WIDTH / 2;

      // Note bar spanning the time range
      const noteW = LANE_WIDTH - 12;
      const noteH = Math.max(yBot - yTop, 8); // minimum 8px for single-frame notes
      const nx = x - noteW / 2;
      const ny = yTop - (noteH === 8 ? 4 : 0); // center thin notes

      const isJF = !!note.justFrame;

      ctx.beginPath();
      ctx.roundRect(nx, ny, noteW, noteH, 4);

      if (grade) {
        ctx.fillStyle = GRADE_BG[grade];
        ctx.fill();
        ctx.strokeStyle = grade === 'Miss' ? '#555' : GRADE_COLORS[grade];
      } else if (isJF) {
        // Just-frame: bright accent
        const midTime = (note.time + note.endTime) / 2;
        const urgency = Math.max(0, 1 - Math.abs(midTime - currentTime) / 2000);
        ctx.fillStyle = `rgba(80, 30, 60, ${0.6 + urgency * 0.4})`;
        ctx.fill();
        ctx.strokeStyle = '#ff44aa';
      } else {
        const midTime = (note.time + note.endTime) / 2;
        const urgency = Math.max(0, 1 - Math.abs(midTime - currentTime) / 2000);
        ctx.fillStyle = `rgba(30, 40, 80, ${0.6 + urgency * 0.4})`;
        ctx.fill();
        ctx.strokeStyle = '#6688cc';
      }
      ctx.lineWidth = isJF && !grade ? 3 : 2;
      ctx.stroke();

      // Just-frame diamond marker
      if (isJF && !grade) {
        const dy = ny + noteH / 2;
        ctx.fillStyle = '#ff44aa';
        ctx.beginPath();
        ctx.moveTo(nx + 4, dy);
        ctx.lineTo(nx + 8, dy - 4);
        ctx.lineTo(nx + 12, dy);
        ctx.lineTo(nx + 8, dy + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Lane label inside the note (centered vertically)
      const labelY = ny + noteH / 2;
      ctx.fillStyle = grade === 'Miss' ? '#666' : isJF && !grade ? '#ffaadd' : '#fff';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(laneLabels[lane] ?? '', x, labelY);

      // Track group labels (show on the right side)
      if (note.label) {
        const yKey = Math.round(ny + noteH / 2);
        if (!labelsByY.has(yKey)) {
          labelsByY.set(yKey, { label: note.label, x: laneAreaRight + 6 });
        }
      }
    });

    // Draw group labels on the right gutter
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const [yKey, { label, x }] of labelsByY) {
      ctx.fillStyle = '#558';
      ctx.fillText(label, x, yKey);
    }

    // Lane labels at bottom
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < laneCount; i++) {
      const active = activeLanes.has(i);
      if (active) {
        ctx.fillStyle = '#00ff88';
      } else {
        const isDirection = i < 4 && laneCount >= 8;
        ctx.fillStyle = isDirection ? '#88aaff' : '#cc88ff';
      }
      ctx.fillText(laneLabels[i], PADDING + i * LANE_WIDTH + LANE_WIDTH / 2, CANVAS_HEIGHT - 10);
    }
  }, [notes, currentTime, scrollSpeed, fps, resolvedNotes, hitFlash, laneLabels, laneCount, canvasWidth, activeLanes]);

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={CANVAS_HEIGHT}
      style={{ border: '1px solid #222', borderRadius: 8 }}
    />
  );
};
