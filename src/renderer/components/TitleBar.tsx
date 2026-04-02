import React from 'react';

declare global {
  interface Window {
    electronAPI?: {
      minimize: () => void;
      maximize: () => void;
      close: () => void;
    };
  }
}

const isElectron = !!window.electronAPI;

export const TitleBar: React.FC = () => {
  if (!isElectron) return null;

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      height: 32, background: '#08080f', borderBottom: '1px solid #1a1a2e',
      userSelect: 'none', flexShrink: 0,
      paddingLeft: 12,
      // @ts-expect-error WebkitAppRegion is an Electron-specific CSS property
      WebkitAppRegion: 'drag',
    }}>
      <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#445' }}>
        Leverless Controller Trainer
      </span>
      {/* @ts-expect-error WebkitAppRegion is an Electron-specific CSS property */}
      <div style={{ display: 'flex', WebkitAppRegion: 'no-drag' }}>
        <button onClick={() => window.electronAPI?.minimize()} style={winBtn} title="Minimize">
          &#x2500;
        </button>
        <button onClick={() => window.electronAPI?.maximize()} style={winBtn} title="Maximize">
          &#x25A1;
        </button>
        <button onClick={() => window.electronAPI?.close()} style={{ ...winBtn, ...closeBtnHover }} title="Close">
          &#x2715;
        </button>
      </div>
    </div>
  );
};

const winBtn: React.CSSProperties = {
  width: 46, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'transparent', border: 'none', color: '#667',
  fontFamily: 'monospace', fontSize: 13, cursor: 'pointer',
};

const closeBtnHover: React.CSSProperties = {};
