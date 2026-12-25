import React, { useEffect, useRef } from 'react';
import { GraphEdge, GraphNode, NodeActivationState } from '../types';
import { PERSONAS } from '../data/demoScenario';

interface SocialGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  mode: 'persona' | 'spread';
  /** Optional activation state per node (0 unseen, 1 saw, 2 watched, 3 shared, 4 signed up) */
  states?: NodeActivationState[];
  /** Accent palette when mode === 'spread' */
  accent?: 'teal' | 'warm';
  height?: number;
  className?: string;
}

const SPREAD_COLORS = {
  teal: {
    unseen: '#DCE2DA',
    saw: '#A3CEC0',
    watched: '#4F9C87',
    shared: '#1B4D43',
    signedUp: '#0D2F28',
    edgeActive: 'rgba(27, 77, 67, 0.24)',
    halo: 'rgba(27, 77, 67, 0.28)',
  },
  warm: {
    unseen: '#E3DED8',
    saw: '#F0C8A4',
    watched: '#D9823E',
    shared: '#B45309',
    signedUp: '#7C2D12',
    edgeActive: 'rgba(194, 109, 45, 0.24)',
    halo: 'rgba(194, 109, 45, 0.28)',
  },
};

export const SocialGraphCanvas: React.FC<SocialGraphCanvasProps> = ({
  nodes,
  edges,
  mode,
  states,
  accent = 'teal',
  height = 300,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = height;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    const padX = 18;
    const padY = 16;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    const px = (nx: number) => padX + nx * innerW;
    const py = (ny: number) => padY + ny * innerH;

    const palette = SPREAD_COLORS[accent];

    // Draw background edges
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = mode === 'persona' ? 'rgba(95, 110, 105, 0.14)' : 'rgba(130, 140, 136, 0.12)';
    ctx.beginPath();
    const maxBgEdges = Math.min(edges.length, 950);
    for (let i = 0; i < maxBgEdges; i++) {
      const e = edges[i];
      const a = nodes[e.source];
      const b = nodes[e.target];
      if (!a || !b) continue;
      if (mode === 'spread' && states && (states[e.source] >= 3 || states[e.target] >= 3)) {
        continue; // Draw active edges on top
      }
      ctx.moveTo(px(a.x), py(a.y));
      ctx.lineTo(px(b.x), py(b.y));
    }
    ctx.stroke();

    // Draw active spread edges when sharers light up neighbours
    if (mode === 'spread' && states) {
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = palette.edgeActive;
      ctx.beginPath();
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const sa = states[e.source] || 0;
        const sb = states[e.target] || 0;
        if ((sa >= 3 && sb >= 1) || (sb >= 3 && sa >= 1)) {
          const a = nodes[e.source];
          const b = nodes[e.target];
          ctx.moveTo(px(a.x), py(a.y));
          ctx.lineTo(px(b.x), py(b.y));
        }
      }
      ctx.stroke();
    }

    // Draw nodes
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const cx = px(node.x);
      const cy = py(node.y);
      const hubBoost = node.persona === 'local_influencers' ? 1.8 : node.persona === 'past_volunteers' ? 0.8 : 0;

      if (mode === 'persona') {
        const r = Math.min(6.2, 2.8 + hubBoost + Math.min(1.4, node.degree * 0.08));
        ctx.fillStyle = PERSONAS[node.persona].color;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (node.persona === 'local_influencers') {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      } else {
        const st = states ? states[i] || 0 : 0;
        let fill = palette.unseen;
        let r = 2.6 + hubBoost * 0.6;
        if (st === 1) {
          fill = palette.saw;
          r = 3.2 + hubBoost * 0.6;
        } else if (st === 2) {
          fill = palette.watched;
          r = 3.7 + hubBoost * 0.7;
        } else if (st === 3) {
          fill = palette.shared;
          r = 4.6 + hubBoost * 0.8;
          ctx.fillStyle = palette.halo;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (st === 4) {
          fill = palette.signedUp;
          r = 5.1 + hubBoost * 0.8;
          ctx.fillStyle = palette.halo;
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = fill;
        ctx.globalAlpha = st === 0 ? 0.72 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (st === 4) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }, [nodes, edges, mode, states, accent, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      className={`block w-full ${className}`}
      aria-label={
        mode === 'persona'
          ? `Synthetic community social graph with ${nodes.length} members`
          : `Animated network spread visualization across ${nodes.length} community members`
      }
    />
  );
};
