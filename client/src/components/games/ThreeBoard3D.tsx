import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, RoundedBox } from '@react-three/drei';
import { Chess } from 'chess.js';

interface ThreeBoardProps {
  gameId: 'tic-tac-toe' | 'checkers' | 'chess';
  gameState: any;
  selected: any;
  onCellClick: (payload: any) => void;
}

function TicTacToe3D({ board, onClick }: { board: (string | null)[]; onClick: (idx: number) => void }) {
  return (
    <group>
      <RoundedBox args={[3.4, 0.2, 3.4]} radius={0.08} position={[0, -0.15, 0]} receiveShadow>
        <meshStandardMaterial color="#252A44" roughness={0.6} />
      </RoundedBox>
      {board.map((cell, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const x = (c - 1) * 1.05;
        const z = (r - 1) * 1.05;
        return (
          <group key={idx} position={[x, 0, z]}>
            <RoundedBox
              args={[0.92, 0.12, 0.92]}
              radius={0.06}
              onClick={(e) => {
                e.stopPropagation();
                onClick(idx);
              }}
              receiveShadow
            >
              <meshStandardMaterial color="#1C2035" roughness={0.5} />
            </RoundedBox>
            {cell === 'X' && (
              <group position={[0, 0.24, 0]}>
                <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
                  <boxGeometry args={[0.62, 0.14, 0.14]} />
                  <meshStandardMaterial color="#F25F70" roughness={0.3} metalness={0.1} />
                </mesh>
                <mesh rotation={[0, -Math.PI / 4, 0]} castShadow>
                  <boxGeometry args={[0.62, 0.14, 0.14]} />
                  <meshStandardMaterial color="#F25F70" roughness={0.3} metalness={0.1} />
                </mesh>
              </group>
            )}
            {cell === 'O' && (
              <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.26, 0.08, 16, 32]} />
                <meshStandardMaterial color="#F5B749" roughness={0.3} metalness={0.15} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function Checkers3D({
  board,
  selected,
  onClick,
}: {
  board: ({ color: string; king: boolean } | null)[][];
  selected: { r: number; c: number } | null;
  onClick: (pos: { r: number; c: number }) => void;
}) {
  return (
    <group>
      <RoundedBox args={[8.4, 0.25, 8.4]} radius={0.1} position={[0, -0.18, 0]} receiveShadow>
        <meshStandardMaterial color="#1C2035" roughness={0.7} />
      </RoundedBox>
      {board.map((row, r) =>
        row.map((piece, c) => {
          const isDark = (r + c) % 2 === 1;
          const isSel = selected?.r === r && selected?.c === c;
          const x = c - 3.5;
          const z = r - 3.5;
          return (
            <group key={`${r}-${c}`} position={[x, 0, z]}>
              <mesh
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  onClick({ r, c });
                }}
              >
                <boxGeometry args={[0.98, 0.1, 0.98]} />
                <meshStandardMaterial color={isSel ? '#F5B749' : isDark ? '#2B3152' : '#E8E2D6'} roughness={0.6} />
              </mesh>
              {piece && (
                <group
                  position={[0, 0.18, 0]}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClick({ r, c });
                  }}
                >
                  <mesh castShadow>
                    <cylinderGeometry args={[0.36, 0.38, 0.18, 28]} />
                    <meshStandardMaterial
                      color={piece.color === 'r' ? '#F25F70' : '#4FD1A5'}
                      roughness={0.3}
                      metalness={0.15}
                    />
                  </mesh>
                  {piece.king && (
                    <mesh position={[0, 0.14, 0]} castShadow>
                      <cylinderGeometry args={[0.22, 0.25, 0.12, 24]} />
                      <meshStandardMaterial color="#F5B749" metalness={0.6} roughness={0.25} />
                    </mesh>
                  )}
                </group>
              )}
            </group>
          );
        })
      )}
    </group>
  );
}

function ChessPieceMesh({ type, color }: { type: string; color: string }) {
  const matColor = color === 'w' ? '#F5F3EE' : '#252A44';
  const accent = color === 'w' ? '#E8D9C0' : '#F25F70';
  const hMap: Record<string, number> = { p: 0.45, r: 0.58, n: 0.62, b: 0.68, q: 0.78, k: 0.88 };
  const h = hMap[type] || 0.5;
  return (
    <group>
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.34, 0.14, 20]} />
        <meshStandardMaterial color={matColor} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.12 + h / 2, 0]} castShadow>
        <cylinderGeometry args={[type === 'r' ? 0.22 : 0.14, 0.24, h, 20]} />
        <meshStandardMaterial color={matColor} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.16 + h, 0]} castShadow>
        {type === 'k' || type === 'q' ? (
          <octahedronGeometry args={[0.18]} />
        ) : (
          <sphereGeometry args={[0.16, 16, 16]} />
        )}
        <meshStandardMaterial color={type === 'k' ? '#F5B749' : accent} roughness={0.25} metalness={0.2} />
      </mesh>
    </group>
  );
}

function Chess3D({
  fen,
  selectedSquare,
  onClick,
}: {
  fen: string;
  selectedSquare: string | null;
  onClick: (square: string) => void;
}) {
  const chess = new Chess(fen);
  const board = chess.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  return (
    <group>
      <RoundedBox args={[8.5, 0.26, 8.5]} radius={0.1} position={[0, -0.18, 0]} receiveShadow>
        <meshStandardMaterial color="#1A1D30" roughness={0.7} />
      </RoundedBox>
      {board.map((row, r) =>
        row.map((piece, c) => {
          const sq = `${files[c]}${8 - r}`;
          const isDark = (r + c) % 2 === 1;
          const isSel = selectedSquare === sq;
          const x = c - 3.5;
          const z = r - 3.5;
          return (
            <group key={sq} position={[x, 0, z]}>
              <mesh
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  onClick(sq);
                }}
              >
                <boxGeometry args={[0.98, 0.1, 0.98]} />
                <meshStandardMaterial color={isSel ? '#F5B749' : isDark ? '#3B426B' : '#EAE4D8'} roughness={0.6} />
              </mesh>
              {piece && (
                <group
                  position={[0, 0.05, 0]}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClick(sq);
                  }}
                >
                  <ChessPieceMesh type={piece.type} color={piece.color} />
                </group>
              )}
            </group>
          );
        })
      )}
    </group>
  );
}

export default function ThreeBoard3D({ gameId, gameState, selected, onCellClick }: ThreeBoardProps) {
  const camPos: [number, number, number] = gameId === 'tic-tac-toe' ? [0, 4.2, 3.6] : [0, 7.8, 7.2];
  return (
    <div className="w-full h-[360px] sm:h-[440px] rounded-2xl overflow-hidden bg-[#0E101C] border border-white/10">
      <Canvas shadows camera={{ position: camPos, fov: 44 }} dpr={[1, 2]}>
        <color attach="background" args={['#0E101C']} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[6, 12, 8]} intensity={1.25} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[-6, 6, -6]} intensity={0.5} color="#F25F70" />
        <OrbitControls enablePan={false} minDistance={3.2} maxDistance={14} maxPolarAngle={Math.PI / 2.2} />
        {gameId === 'tic-tac-toe' && <TicTacToe3D board={gameState.board} onClick={onCellClick} />}
        {gameId === 'checkers' && <Checkers3D board={gameState.board} selected={selected} onClick={onCellClick} />}
        {gameId === 'chess' && <Chess3D fen={gameState.fen} selectedSquare={selected} onClick={onCellClick} />}
      </Canvas>
    </div>
  );
}
