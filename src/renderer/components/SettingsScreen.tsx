import React, { useState, useEffect, useCallback } from 'react';
import { GameId, ButtonId, DirectionId, InputDevice } from '@shared/types';
import { GameRegistry } from '@shared/registry/GameRegistry';

type AllKeyMaps = Record<GameId, Record<string, ButtonId | DirectionId>>;

interface SettingsScreenProps {
  keyMaps: AllKeyMaps;
  leverlessMaps: AllKeyMaps;
  inputDevice: InputDevice;
  onSave: (keyMaps: AllKeyMaps, leverlessMaps: AllKeyMaps, device: InputDevice) => void;
  onBack: () => void;
}

const DIRECTIONS: DirectionId[] = ['up', 'down', 'left', 'right'];
const DIRECTION_LABELS: Record<DirectionId, string> = {
  up: 'u', down: 'd', left: 'b', right: 'f',
};

const TEKKEN_BUTTON_LABELS: Record<string, string> = {
  lp: '1', mp: '2', lk: '3', hk: '4',
};
const SF_BUTTON_LABELS: Record<string, string> = {
  lp: 'LP', mp: 'MP', hp: 'HP', lk: 'LK', mk: 'MK', hk: 'HK',
};

const DEVICE_OPTIONS: { id: InputDevice; label: string; desc: string }[] = [
  { id: 'keyboard', label: 'Keyboard', desc: 'Standard keyboard layout (arrow keys + letter keys).' },
  { id: 'leverless', label: 'Leverless', desc: 'Leverless/hitbox layout (WASD-style directions + buttons).' },
  { id: 'controller', label: 'Controller / Stick', desc: 'Gamepad polling (D-pad + face buttons). Connect and press a button to activate.' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  keyMaps, leverlessMaps, inputDevice, onSave, onBack,
}) => {
  const [selectedGame, setSelectedGame] = useState<GameId>('tekken');
  const [localKeyMaps, setLocalKeyMaps] = useState(keyMaps);
  const [localLeverlessMaps, setLocalLeverlessMaps] = useState(leverlessMaps);
  const [localDevice, setLocalDevice] = useState<InputDevice>(inputDevice);
  const [listening, setListening] = useState<string | null>(null);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());

  const game = GameRegistry.getGame(selectedGame);

  // Which map are we editing based on device?
  const isKeyboard = localDevice === 'keyboard';
  const isLeverless = localDevice === 'leverless';
  const showKeyBindings = isKeyboard || isLeverless;

  const currentMap = isLeverless
    ? localLeverlessMaps[selectedGame] ?? {}
    : localKeyMaps[selectedGame] ?? {};

  const setCurrentMap = (newMap: Record<string, ButtonId | DirectionId>) => {
    if (isLeverless) {
      setLocalLeverlessMaps(prev => ({ ...prev, [selectedGame]: newMap }));
    } else {
      setLocalKeyMaps(prev => ({ ...prev, [selectedGame]: newMap }));
    }
  };

  const invertedMap: Record<string, string> = {};
  for (const [key, val] of Object.entries(currentMap)) {
    invertedMap[val] = key;
  }

  // Active input highlights
  const activeInputs = new Set<string>();
  if (!listening) {
    for (const key of pressedKeys) {
      const mapped = currentMap[key];
      if (mapped) activeInputs.add(mapped);
    }
  }

  const handleListen = useCallback((targetId: string) => {
    setListening(targetId);
  }, []);

  // Track held keys for live feedback
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (!listening) setPressedKeys(prev => new Set(prev).add(e.key));
    };
    const onUp = (e: KeyboardEvent) => {
      setPressedKeys(prev => { const next = new Set(prev); next.delete(e.key); return next; });
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); };
  }, [listening]);

  // Edit mode: capture next key
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      const newMap = { ...currentMap };
      for (const [k] of Object.entries(newMap)) {
        if (k === e.key) delete newMap[k];
      }
      newMap[e.key] = listening as ButtonId | DirectionId;
      setCurrentMap(newMap);
      setListening(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening, currentMap, selectedGame, localDevice]);

  const allInputs = [...DIRECTIONS, ...game.buttons];
  const gameButtonLabels = selectedGame === 'tekken' ? TEKKEN_BUTTON_LABELS : SF_BUTTON_LABELS;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      fontFamily: 'monospace', background: '#0a0a1a', padding: 32, overflowY: 'auto',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, color: '#aac' }}>Settings</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { onSave(localKeyMaps, localLeverlessMaps, localDevice); onBack(); }} style={btnStyle}>Save</button>
          <button onClick={onBack} style={{ ...btnStyle, background: '#333' }}>Back</button>
        </div>
      </div>

      {/* Input device selector */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 14, color: '#888', marginBottom: 8 }}>Input Device</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {DEVICE_OPTIONS.map(opt => (
            <button
              key={opt.id}
              onClick={() => setLocalDevice(opt.id)}
              style={{
                padding: '10px 24px', fontFamily: 'monospace', fontSize: 14,
                background: localDevice === opt.id ? '#2244aa' : '#1a1a2e',
                color: localDevice === opt.id ? '#fff' : '#666',
                border: localDevice === opt.id ? '2px solid #4466cc' : '2px solid #222',
                borderRadius: 8, cursor: 'pointer',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: '#555', marginTop: 6 }}>
          {DEVICE_OPTIONS.find(o => o.id === localDevice)?.desc}
        </div>
      </div>

      {/* Game selector */}
      {showKeyBindings && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 14, color: '#888', marginBottom: 8 }}>Game</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {GameRegistry.getAllGames().map(g => (
              <button key={g.id} onClick={() => setSelectedGame(g.id)} style={{
                padding: '8px 20px', fontFamily: 'monospace', fontSize: 13,
                background: selectedGame === g.id ? '#2244aa' : '#222',
                color: selectedGame === g.id ? '#fff' : '#888',
                border: 'none', borderRadius: 6, cursor: 'pointer',
              }}>
                {g.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Key mapping */}
      {showKeyBindings && (
        <div>
          <div style={{ fontSize: 14, color: '#888', marginBottom: 8 }}>
            {isLeverless ? 'Leverless' : 'Keyboard'} Mapping ({game.label})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {allInputs.map(id => {
              const isDir = DIRECTIONS.includes(id as DirectionId);
              const label = isDir
                ? DIRECTION_LABELS[id as DirectionId]
                : gameButtonLabels[id] ?? id;
              const boundKey = invertedMap[id] ?? '(none)';
              const isActive = activeInputs.has(id);

              return (
                <div key={id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 16px', borderRadius: 6,
                  background: isActive ? '#1a2a1a' : '#111128',
                  border: listening === id ? '1px solid #4466cc'
                    : isActive ? '1px solid #00ff88' : '1px solid #222',
                  transition: 'background 0.08s, border-color 0.08s',
                }}>
                  <span style={{
                    color: isActive ? '#00ff88' : isDir ? '#88aaff' : '#cc88ff',
                    width: 120, fontWeight: isActive ? 'bold' : 'normal',
                  }}>
                    {label}
                  </span>
                  <button onClick={() => handleListen(id)} style={{
                    padding: '6px 16px', fontFamily: 'monospace', fontSize: 13,
                    background: listening === id ? '#2244aa' : isActive ? '#1a3a1a' : '#1a1a2e',
                    color: listening === id ? '#fff' : isActive ? '#00ff88' : '#aaa',
                    border: '1px solid #333', borderRadius: 4, cursor: 'pointer', minWidth: 120,
                  }}>
                    {listening === id ? 'Press a key...' : boundKey}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Controller layout reference */}
      {localDevice === 'controller' && (
        <div style={{
          padding: '16px 20px', background: '#111128', borderRadius: 8,
          border: '1px solid #222', color: '#888', fontSize: 13, lineHeight: 1.8,
        }}>
          <div style={{ color: '#aac', fontWeight: 'bold', marginBottom: 8 }}>Controller Layout</div>
          <div>D-pad / Stick &rarr; f, b, d, u</div>
          <div style={{ marginTop: 4 }}>
            {selectedGame === 'tekken' ? (
              <>
                <div>Button 0 (X / Square) &rarr; 1</div>
                <div>Button 1 (Y / Triangle) &rarr; 2</div>
                <div>Button 3 (A / Cross) &rarr; 3</div>
                <div>Button 5 (B / Circle) &rarr; 4</div>
              </>
            ) : (
              <>
                <div>Button 0 &rarr; LP</div>
                <div>Button 1 &rarr; MP</div>
                <div>Button 2 &rarr; HP</div>
                <div>Button 3 &rarr; LK</div>
                <div>Button 4 &rarr; MK</div>
                <div>Button 5 &rarr; HK</div>
              </>
            )}
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: '#555' }}>
            Connect your controller and press any button to activate it.
          </div>
        </div>
      )}

      <div style={{ marginTop: 16, fontSize: 12, color: '#555' }}>
        {game.buttons.length + 4} inputs total ({game.label})
      </div>
    </div>
  );
};

const btnStyle: React.CSSProperties = {
  padding: '8px 20px', fontSize: 13, fontFamily: 'monospace',
  background: '#2244aa', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer',
};
