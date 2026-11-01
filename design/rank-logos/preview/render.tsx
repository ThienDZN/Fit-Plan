import React from 'react';
(globalThis as any).React = React;
import { renderToStaticMarkup } from 'react-dom/server';
import { writeFileSync } from 'node:fs';
import RankBadge from '../../../src/components/RankBadge';
import { RANK_PALETTES } from '../../../src/components/rankPalette';
const html = renderToStaticMarkup(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 20 }}>
    {RANK_PALETTES.map((p, i) => (
      <div key={i} style={{ textAlign: 'center', color: '#e8e0ff', font: '600 13px sans-serif' }}>
        <RankBadge rank={i} size={150} />
        <div>{p.name}</div>
        <div><RankBadge rank={i} size={32} /> <RankBadge rank={i} size={16} /> <RankBadge rank={i} size={32} dim /></div>
      </div>
    ))}
  </div>,
);
writeFileSync('design/rank-logos/preview/ranks.html', `<html><head><meta charset="utf-8"></head><body style="margin:0;padding:20px;background:radial-gradient(#2a1450,#0b0712)">${html}</body></html>`);
