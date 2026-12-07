# Project Agent Guidelines & Skill Configuration

This workspace is a real-time multiplayer social gaming web app for couples and friends, featuring 20+ games, live WebRTC camera/mic calls, in-game chat, persistent total chat, friends, private rooms, and optional 3D game boards/visuals.

## Configured Project Skills (`.agents/skills/`)

Always consult the relevant project skill before designing, implementing, optimizing, or reviewing code in its domain:

### Design & UI/UX
- **`ui-ux-pro-max`**: Use first when establishing the design system, color palette, typography, responsive layouts, and polished UI components.
- **`frontend-design`**: Use when crafting distinctive, non-generic visual interfaces, landing views, lobbies, and interactive game shells.
- **`game-ui-ux`**: Use for game HUDs, turn indicators, scoreboards, floating camera/mic PiP overlays, safe areas on mobile, and event-driven game UI.
- **`web-design-guidelines`**: Use to audit UI code for accessibility, keyboard/touch usability, and Web Interface Guidelines compliance.

### Performance
- **`vercel-react-best-practices`**: Use when building or refactoring React/Next.js components, state management, data fetching, and bundle splitting to prevent waterfalls and unnecessary re-renders.
- **`threejs-performance`** & **`threejs-perf`**: Use to keep 3D scenes smooth (60fps on mobile and desktop), manage draw calls, instancing, LOD, and prevent GPU/geometry memory leaks.

### Security
- **`security-and-hardening`**: Use when implementing authentication, private room access controls, WebRTC signaling, Socket.IO events, chat input sanitization, and server-side move validation.
- **`security-review`**: Use to audit code for OWASP vulnerabilities (XSS, injection, broken access control, leaked secrets, CSRF/CORS misconfigurations) before shipping features.

### 3D (Three.js & React Three Fiber)
- **`threejs-fundamentals`**: Core Three.js scene, camera, renderer, resize handling, and resource cleanup.
- **`threejs-react-three-fiber`**: Integrating 3D boards and scenes cleanly inside React with R3F and drei.
- **`threejs-game`**: 3D web game architecture, loops, and gameplay patterns.
- **`threejs-interaction`**: Raycasting, piece picking/dragging, hover highlights, and orbit/board camera controls.
- **`threejs-lighting`**, **`threejs-materials`**, **`threejs-animation`**: Lighting rigs, PBR/stylized materials, and smooth piece/dice/card animations.

## Core Engineering Rules
1. **100% Free Stack ($0/month)**: Use only free, open-source libraries and generous free-tier services (native P2P WebRTC + free Google STUN, procedural Three.js/R3F 3D geometry instead of paid 3D assets, Web Audio API synth SFX, open-source UI/icons). Never introduce paid APIs, paid video SDKs, or credit-card-gated services.
2. **Keep Video/Audio Persistent**: Switching games inside a private room must never drop the active WebRTC camera/mic stream.
3. **Server-Authoritative Moves**: Validate multiplayer game moves and private room membership on the server—never trust client-only state.
4. **Mobile-First & Responsive**: Every game board, chat drawer, and PiP video bubble must work seamlessly on both phones and desktops.
5. **Clean Resource Disposal**: Always dispose Three.js geometries/materials/textures and clean up WebRTC/socket listeners on unmount.
