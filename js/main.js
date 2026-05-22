/**
 * Farland Chronicle - Main Game Entry & Controller
 */

// Global Game State
const GAME_STATE = {
    map: null,
    characters: [],
    activeUnit: null,
    hoveredTile: null,
    actionState: 'idle', // 'idle', 'moving', 'command_select', 'attacking', 'skilling', 'enemy_turn'
    
    // Grid Highlights ranges
    moveRange: [],
    actionRange: [],
    activePath: [],
    activeSkill: null,
    
    // Command History (to allow "Cancel / Undo" movement before acting)
    preMoveX: null,
    preMoveY: null,
    
    // Stage and Turn Phase trackers
    stageIndex: 0,
    turnCount: 1,
    isGameOver: false,
    
    // Game Loop ticking
    animateTime: 0,
    renderer: null,
    engine: null,

    // Real-time Event Logging utility
    log(msg, type = 'player-act') {
        const consoleLog = document.getElementById('log-content');
        if (!consoleLog) return;
        
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.innerHTML = msg;
        
        consoleLog.appendChild(entry);
        consoleLog.scrollTop = consoleLog.scrollHeight;
    },

    // Trigger Phase change slide banner across screen
    triggerPhaseBanner(text, isEnemy = false) {
        const banner = document.getElementById('phase-banner');
        const bannerText = document.getElementById('phase-text');
        
        banner.className = isEnemy ? 'banner-overlay enemy-phase' : 'banner-overlay';
        bannerText.textContent = text;
        
        banner.classList.remove('hidden');
        
        // Auto hide after animation completion
        setTimeout(() => {
            banner.classList.add('hidden');
            // If it is now enemy turn, run AI
            if (this.actionState === 'enemy_turn' && isEnemy) {
                this.engine.runEnemyPhase();
            } else if (!isEnemy) {
                this.actionState = 'idle';
                this.log(`⚔️ 아군 페이즈 시작!`);
            }
        }, 2200);
    }
};

// ==========================================
// GAME SETUP & INIT
// ==========================================

function initGame() {
    // 1. Create Render Engine and Controllers
    GAME_STATE.renderer = new GameRenderer('game-canvas');
    GAME_STATE.engine = new GameEngine(GAME_STATE);
    
    // 2. Load Current Stage Map and spawn units
    loadStage(GAME_STATE.stageIndex);

    // 3. Bind Controller Mouse/Keyboard & HUD events
    bindInputEvents();
    bindMenuEvents();

    // 4. Start 60fps Rendering Loop
    tick();
}

function loadStage(stageIndex) {
    GAME_STATE.isGameOver = false;
    GAME_STATE.turnCount = 1;
    GAME_STATE.activeUnit = null;
    GAME_STATE.hoveredTile = null;
    GAME_STATE.actionState = 'idle';
    GAME_STATE.moveRange = [];
    GAME_STATE.actionRange = [];
    GAME_STATE.activePath = [];
    GAME_STATE.activeSkill = null;

    document.getElementById('turn-count').textContent = '1';
    document.getElementById('stage-number').textContent = String(stageIndex + 1).padStart(2, '0');
    
    // Reset combat logs
    const logBox = document.getElementById('log-content');
    logBox.innerHTML = '';

    // Load map
    GAME_STATE.map = new GameMap(stageIndex);
    document.getElementById('stage-objective').textContent = GAME_STATE.map.stageData.objective;
    GAME_STATE.log(`📍 스테이지 ${stageIndex + 1}: '${GAME_STATE.map.stageData.name}'에 진입했습니다!`);

    // Spawning player roster (Alen, Karin, Siren)
    const playerSpawns = GAME_STATE.map.stageData.playerSpawns;
    GAME_STATE.characters = [
        new Alen(playerSpawns[0].x, playerSpawns[0].y, 1 + stageIndex),
        new Karin(playerSpawns[1].x, playerSpawns[1].y, 1 + stageIndex),
        new Siren(playerSpawns[2].x, playerSpawns[2].y, 1 + stageIndex)
    ];

    // Spawning enemies config
    const enemiesConfig = GAME_STATE.map.stageData.enemies;
    enemiesConfig.forEach(conf => {
        const enemy = createCharacter(conf.type, conf.name, conf.x, conf.y, conf.lv);
        GAME_STATE.characters.push(enemy);
    });

    // Populate Side HUD panel defaults
    updateActiveUnitHud(GAME_STATE.characters[0]);
}

// Global drawing tick loop (60fps)
function tick() {
    GAME_STATE.animateTime++;
    
    // Render Frame
    GAME_STATE.renderer.render(GAME_STATE);
    
    requestAnimationFrame(tick);
}

// ==========================================
// MOUSE & KEYBOARD COORDINATORS
// ==========================================

function bindInputEvents() {
    const canvas = GAME_STATE.renderer.canvas;

    canvas.addEventListener('mousemove', (e) => {
        if (GAME_STATE.actionState === 'enemy_turn' || GAME_STATE.isGameOver) return;

        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        // Hovered tile calculation
        const tile = GAME_STATE.renderer.getTileAtScreen(mx, my, GAME_STATE.map);
        GAME_STATE.hoveredTile = tile;

        if (tile) {
            // Hover preview: populate stats matrix in left sidebar when hovering over any unit
            const hoverUnit = GAME_STATE.characters.find(c => c.x === tile.x && c.y === tile.y && !c.isDead);
            if (hoverUnit) {
                updateActiveUnitHud(hoverUnit);
            }

            // Pathfinding previews when character is chosen to move
            if (GAME_STATE.actionState === 'moving' && GAME_STATE.activeUnit) {
                const inRange = GAME_STATE.moveRange.some(p => p.x === tile.x && p.y === tile.y);
                if (inRange) {
                    const foundPath = GAME_STATE.moveRange.find(p => p.x === tile.x && p.y === tile.y);
                    GAME_STATE.activePath = [{ x: GAME_STATE.activeUnit.x, y: GAME_STATE.activeUnit.y }, ...foundPath.path];
                } else {
                    GAME_STATE.activePath = [];
                }
            }
        } else {
            GAME_STATE.activePath = [];
        }
    });

    canvas.addEventListener('mousedown', (e) => {
        if (GAME_STATE.actionState === 'enemy_turn' || GAME_STATE.isGameOver) return;
        
        // Hide menus if clicked outside
        if (e.target !== canvas) return;
        Sound.playClick();

        const tile = GAME_STATE.hoveredTile;
        if (!tile) return;

        const clickedUnit = GAME_STATE.characters.find(c => c.x === tile.x && c.y === tile.y && !c.isDead);

        // State Machine Switch
        switch (GAME_STATE.actionState) {
            case 'idle':
                // Select active player character
                if (clickedUnit && clickedUnit.team === 'player') {
                    if (clickedUnit.isTurnDone()) {
                        GAME_STATE.log(`⚠️ ${clickedUnit.name}은(는) 이미 행동을 완료했습니다.`);
                        return;
                    }
                    
                    GAME_STATE.activeUnit = clickedUnit;
                    updateActiveUnitHud(clickedUnit);

                    // Show movement range overlay
                    GAME_STATE.moveRange = GAME_STATE.engine.calculateMoveRange(clickedUnit);
                    GAME_STATE.actionState = 'moving';
                }
                break;

            case 'moving':
                // Clicking a valid move location (blue grid)
                const inRange = GAME_STATE.moveRange.some(p => p.x === tile.x && p.y === tile.y);
                if (inRange || (clickedUnit === GAME_STATE.activeUnit)) {
                    const finalX = tile.x;
                    const finalY = tile.y;

                    // Record pre-move backup details to support "Cancel Undo" command
                    GAME_STATE.preMoveX = GAME_STATE.activeUnit.x;
                    GAME_STATE.preMoveY = GAME_STATE.activeUnit.y;

                    const activePath = GAME_STATE.activePath.slice(1); // Strip start tile

                    GAME_STATE.actionState = 'animating'; // Lock actions
                    hideFloatingMenus();

                    GAME_STATE.engine.animateUnitMove(GAME_STATE.activeUnit, activePath).then(() => {
                        GAME_STATE.activeUnit.x = finalX;
                        GAME_STATE.activeUnit.y = finalY;
                        GAME_STATE.activeUnit.hasMoved = true;
                        
                        // Open Command floating context panel next to screen coords
                        GAME_STATE.actionState = 'command_select';
                        showCommandMenu();
                    });
                } else {
                    // Cancel selection
                    cancelCurrentSelection();
                }
                break;

            case 'attacking':
                // Click target for basic attack (red grid)
                const isAttackTarget = GAME_STATE.actionRange.some(p => p.x === tile.x && p.y === tile.y);
                if (isAttackTarget && clickedUnit && clickedUnit.team === 'enemy') {
                    // Turn to face enemy
                    GAME_STATE.engine.updateCharacterFacing(GAME_STATE.activeUnit, tile.x - GAME_STATE.activeUnit.x, tile.y - GAME_STATE.activeUnit.y);
                    
                    GAME_STATE.engine.resolveAttack(GAME_STATE.activeUnit, clickedUnit);
                    
                    GAME_STATE.activeUnit.hasActed = true;
                    GAME_STATE.activeUnit.hasMoved = true; // Fully spent
                    
                    // Cleanup
                    cancelCurrentSelection();
                    checkTurnEndSequence();
                } else {
                    // Return to command context menu
                    showCommandMenu();
                }
                break;

            case 'skilling':
                // Click target coordinate for healing/damaging special skill (red/green grid)
                const isSkillTarget = GAME_STATE.actionRange.some(p => p.x === tile.x && p.y === tile.y);
                if (isSkillTarget) {
                    GAME_STATE.engine.updateCharacterFacing(GAME_STATE.activeUnit, tile.x - GAME_STATE.activeUnit.x, tile.y - GAME_STATE.activeUnit.y);
                    
                    GAME_STATE.engine.resolveSkill(GAME_STATE.activeUnit, GAME_STATE.activeSkill, tile.x, tile.y);
                    
                    GAME_STATE.activeUnit.hasActed = true;
                    GAME_STATE.activeUnit.hasMoved = true;
                    
                    cancelCurrentSelection();
                    checkTurnEndSequence();
                } else {
                    // Cancel and open command menu
                    showCommandMenu();
                }
                break;

            case 'command_select':
                // Click outside context menu closes it and undoes move
                undoUnitMovement();
                break;
        }
    });
}

function cancelCurrentSelection() {
    GAME_STATE.actionState = 'idle';
    GAME_STATE.activeUnit = null;
    GAME_STATE.moveRange = [];
    GAME_STATE.actionRange = [];
    GAME_STATE.activePath = [];
    GAME_STATE.activeSkill = null;
    hideFloatingMenus();
}

// Returns character to original tile (standard SRPG cancel/undo logic)
function undoUnitMovement() {
    if (GAME_STATE.activeUnit && GAME_STATE.preMoveX !== null) {
        GAME_STATE.activeUnit.x = GAME_STATE.preMoveX;
        GAME_STATE.activeUnit.y = GAME_STATE.preMoveY;
        GAME_STATE.activeUnit.hasMoved = false;
        
        GAME_STATE.preMoveX = null;
        GAME_STATE.preMoveY = null;
        
        cancelCurrentSelection();
    }
}

// Check if player phase is fully completed to switch turns
function checkTurnEndSequence() {
    // Check if dead states triggered stage changes
    const finished = GAME_STATE.engine.checkGameConditions();
    if (finished) return;

    const players = GAME_STATE.characters.filter(c => c.team === 'player' && !c.isDead);
    const allDone = players.every(p => p.isTurnDone());

    if (allDone) {
        // Swap to enemy turn
        GAME_STATE.actionState = 'enemy_turn';
        hideFloatingMenus();
        
        setTimeout(() => {
            GAME_STATE.triggerPhaseBanner('ENEMY PHASE', true);
        }, 800);
    }
}

// ==========================================
// FLOATING CONTEXT MENUS CONTROLLER
// ==========================================

function showCommandMenu() {
    const menu = document.getElementById('command-menu');
    const unit = GAME_STATE.activeUnit;
    const tile = GAME_STATE.map.getTile(unit.x, unit.y);
    const coords = GAME_STATE.renderer.getScreenCoords(unit.x, unit.y, tile.height);

    // Position panel relative to characters screen projection coords
    menu.style.left = `${coords.x + 35}px`;
    menu.style.top = `${coords.y - 45}px`;
    
    // Disable buttons if already moved/acted
    document.getElementById('btn-move').className = 'menu-item disabled'; // Movement is always completed prior to menu trigger
    
    const attackBtn = document.getElementById('btn-attack');
    const skillBtn = document.getElementById('btn-skill');
    
    if (unit.hasActed) {
        attackBtn.classList.add('disabled');
        skillBtn.classList.add('disabled');
    } else {
        attackBtn.classList.remove('disabled');
        skillBtn.classList.remove('disabled');
    }

    menu.classList.remove('hidden');
    document.getElementById('skill-menu').classList.add('hidden'); // Close sub-panels
}

function showSkillSubmenu() {
    const menu = document.getElementById('skill-menu');
    const unit = GAME_STATE.activeUnit;
    const tile = GAME_STATE.map.getTile(unit.x, unit.y);
    const coords = GAME_STATE.renderer.getScreenCoords(unit.x, unit.y, tile.height);

    menu.style.left = `${coords.x + 35}px`;
    menu.style.top = `${coords.y - 45}px`;

    const skillList = document.getElementById('skill-list');
    skillList.innerHTML = '';

    if (unit.skills.length === 0) {
        skillList.innerHTML = `<div class="menu-item disabled">사용 가능한 스킬 없음</div>`;
    } else {
        unit.skills.forEach(skill => {
            const hasMp = unit.mp >= skill.mpCost;
            const item = document.createElement('button');
            item.className = hasMp ? 'menu-item' : 'menu-item disabled';
            item.innerHTML = `
                <div>
                    <span>${skill.name}</span>
                    <span class="skill-desc">${skill.desc}</span>
                </div>
                <span class="skill-mp-cost">${skill.mpCost} MP</span>
            `;

            if (hasMp) {
                item.addEventListener('click', () => {
                    Sound.playClick();
                    selectSkillAction(skill);
                });
            }
            skillList.appendChild(item);
        });
    }

    menu.classList.remove('hidden');
    document.getElementById('command-menu').classList.add('hidden');
}

function selectSkillAction(skill) {
    GAME_STATE.activeSkill = skill;
    GAME_STATE.actionRange = GAME_STATE.engine.calculateActionRange(GAME_STATE.activeUnit, skill.range);
    GAME_STATE.actionState = 'skilling';
    hideFloatingMenus();
}

function hideFloatingMenus() {
    document.getElementById('command-menu').classList.add('hidden');
    document.getElementById('skill-menu').classList.add('hidden');
}

// Wire up events on UI command buttons
function bindMenuEvents() {
    // Menu: Attack button clicked
    document.getElementById('btn-attack').addEventListener('click', () => {
        Sound.playClick();
        if (GAME_STATE.activeUnit.hasActed) return;
        
        GAME_STATE.actionRange = GAME_STATE.engine.calculateActionRange(GAME_STATE.activeUnit, GAME_STATE.activeUnit.rng);
        GAME_STATE.actionState = 'attacking';
        hideFloatingMenus();
    });

    // Menu: Skill button clicked
    document.getElementById('btn-skill').addEventListener('click', () => {
        Sound.playClick();
        if (GAME_STATE.activeUnit.hasActed) return;
        showSkillSubmenu();
    });

    // Menu: Standby button clicked (Turn Done)
    document.getElementById('btn-standby').addEventListener('click', () => {
        Sound.playClick();
        GAME_STATE.activeUnit.hasMoved = true;
        GAME_STATE.activeUnit.hasActed = true;
        
        cancelCurrentSelection();
        checkTurnEndSequence();
    });

    // Menu: Cancel actions
    document.getElementById('btn-cancel').addEventListener('click', () => {
        Sound.playClick();
        undoUnitMovement();
    });

    document.getElementById('btn-skill-cancel').addEventListener('click', () => {
        Sound.playClick();
        showCommandMenu();
    });

    // Welcome Screen triggers
    document.getElementById('btn-start-game').addEventListener('click', () => {
        Sound.playClick();
        document.getElementById('start-screen').classList.add('hidden');
        
        // Start retro synthetic ambient track
        Sound.toggleMute();
        document.getElementById('sound-toggle').innerHTML = `<span class="icon">🎵</span> <span class="text">BGM ON</span>`;
        
        // Initialize Game Systems
        initGame();
        
        setTimeout(() => {
            GAME_STATE.triggerPhaseBanner('PLAYER PHASE', false);
        }, 400);
    });

    // Sound toggle mute
    document.getElementById('sound-toggle').addEventListener('click', () => {
        Sound.playClick();
        const isMuted = Sound.toggleMute();
        
        const text = isMuted ? 'BGM OFF' : 'BGM ON';
        document.getElementById('sound-toggle').innerHTML = `<span class="icon">🎵</span> <span class="text">${text}</span>`;
    });

    // Stage Completed next buttons
    document.getElementById('btn-next-stage').addEventListener('click', () => {
        Sound.playClick();
        document.getElementById('victory-screen').classList.add('hidden');
        
        GAME_STATE.stageIndex = (GAME_STATE.stageIndex + 1) % STAGES.length;
        loadStage(GAME_STATE.stageIndex);
        
        setTimeout(() => {
            GAME_STATE.triggerPhaseBanner('PLAYER PHASE', false);
        }, 500);
    });

    // Game Over restarts
    document.getElementById('btn-restart').addEventListener('click', () => {
        Sound.playClick();
        document.getElementById('defeat-screen').classList.add('hidden');
        
        loadStage(GAME_STATE.stageIndex);
        
        setTimeout(() => {
            GAME_STATE.triggerPhaseBanner('PLAYER PHASE', false);
        }, 500);
    });
}

// ==========================================
// PORTRAIT HUD UPDATOR
// ==========================================

function updateActiveUnitHud(unit) {
    document.getElementById('unit-name').textContent = unit.name;
    
    // Class badges
    const classMap = {
        'Alen': '용사 (Warrior)',
        'Karin': '마도사 (Mage)',
        'Siren': '엘프 궁수 (Archer)',
        'Goblin': '몬스터 고블린',
        'DarkSorcerer': '어둠의 술사',
        'Golem': '고대 가디언 (BOSS)'
    };
    document.getElementById('unit-class').textContent = `${classMap[unit.type]} Lv.${unit.level}`;
    
    // HP, MP text & gauges updates
    document.getElementById('unit-hp-text').textContent = `${unit.hp}/${unit.maxHp}`;
    document.getElementById('unit-hp-fill').style.width = `${(unit.hp / unit.maxHp) * 100}%`;
    
    document.getElementById('unit-mp-text').textContent = `${unit.mp}/${unit.maxMp}`;
    document.getElementById('unit-mp-fill').style.width = `${unit.maxMp > 0 ? (unit.mp / unit.maxMp) * 100 : 0}%`;

    // EXP tracking (Only applicable to players)
    if (unit.team === 'player') {
        document.querySelector('.exp-group').style.display = 'block';
        document.getElementById('unit-exp-text').textContent = `${unit.exp}/100`;
        document.getElementById('unit-exp-fill').style.width = `${unit.exp}%`;
    } else {
        document.querySelector('.exp-group').style.display = 'none';
    }

    // Stats Grid
    document.getElementById('stat-atk').textContent = unit.atk;
    document.getElementById('stat-def').textContent = unit.def;
    document.getElementById('stat-mov').textContent = unit.mov;
    document.getElementById('stat-rng').textContent = unit.rng;

    // Mini Vector Portrait avatar rendering inside HUD
    const avatarEl = document.getElementById('unit-avatar');
    avatarEl.innerHTML = '';
    
    // Create an inline SVG representation matching portrait styles
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '-24 -35 48 48');
    svg.style.width = '100%';
    svg.style.height = '100%';
    
    // Draw avatar vector on HUD portrait
    const bodyColor = unit.team === 'player' ? '#4facfe' : '#ff4e50';
    
    // Base Circle background
    const base = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    base.setAttribute('cx', '0');
    base.setAttribute('cy', '-10');
    base.setAttribute('r', '14');
    base.setAttribute('fill', bodyColor);
    base.setAttribute('stroke', '#ffffff');
    base.setAttribute('stroke-width', '1.5');
    svg.appendChild(base);

    if (unit.type === 'Alen') {
        // Helm crest
        const plume = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        plume.setAttribute('d', 'M -6 -23 Q 0 -34 6 -23 Z');
        plume.setAttribute('fill', '#ff4757');
        svg.appendChild(plume);

        // Helm visor
        const helm = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        helm.setAttribute('cx', '0');
        helm.setAttribute('cy', '-12');
        helm.setAttribute('r', '8');
        helm.setAttribute('fill', '#ced6e0');
        svg.appendChild(helm);

        const slit = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        slit.setAttribute('x', '-5');
        slit.setAttribute('y', '-14');
        slit.setAttribute('width', '10');
        slit.setAttribute('height', '2');
        slit.setAttribute('fill', '#2f3542');
        svg.appendChild(slit);

    } else if (unit.type === 'Karin') {
        // Mage Hat
        const hat = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        hat.setAttribute('points', '-16,-20 16,-20 0,-38');
        hat.setAttribute('fill', '#3f3d56');
        hat.setAttribute('stroke', '#fff');
        hat.setAttribute('stroke-width', '1');
        svg.appendChild(hat);

        // Hair
        const hair = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        hair.setAttribute('cx', '0');
        hair.setAttribute('cy', '-10');
        hair.setAttribute('r', '8');
        hair.setAttribute('fill', '#ff7f50');
        svg.appendChild(hair);

    } else if (unit.type === 'Siren') {
        // Hood
        const hood = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        hood.setAttribute('d', 'M -14 -16 Q 0 -34 14 -16 Z');
        hood.setAttribute('fill', '#2ed573');
        hood.setAttribute('stroke', '#fff');
        hood.setAttribute('stroke-width', '1');
        svg.appendChild(hood);

        // Face / Hair
        const face = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        face.setAttribute('cx', '0');
        face.setAttribute('cy', '-9');
        face.setAttribute('r', '7.5');
        face.setAttribute('fill', '#ffd32a');
        svg.appendChild(face);

    } else if (unit.type === 'Goblin') {
        // Ears
        const earL = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        earL.setAttribute('points', '-10,-12 -22,-18 -12,-8');
        earL.setAttribute('fill', '#7bed9f');
        svg.appendChild(earL);

        const earR = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        earR.setAttribute('points', '10,-12 22,-18 12,-8');
        earR.setAttribute('fill', '#7bed9f');
        svg.appendChild(earR);

        // Face details
        const eyesL = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        eyesL.setAttribute('cx', '-4');
        eyesL.setAttribute('cy', '-11');
        eyesL.setAttribute('r', '1.8');
        eyesL.setAttribute('fill', '#ff4757');
        svg.appendChild(eyesL);

        const eyesR = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        eyesR.setAttribute('cx', '4');
        eyesR.setAttribute('cy', '-11');
        eyesR.setAttribute('r', '1.8');
        eyesR.setAttribute('fill', '#ff4757');
        svg.appendChild(eyesR);

    } else if (unit.type === 'DarkSorcerer') {
        const mask = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        mask.setAttribute('cx', '0');
        mask.setAttribute('cy', '-12');
        mask.setAttribute('r', '10');
        mask.setAttribute('fill', '#111');
        svg.appendChild(mask);

        const eyeL = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        eyeL.setAttribute('cx', '-3');
        eyeL.setAttribute('cy', '-12');
        eyeL.setAttribute('r', '2');
        eyeL.setAttribute('fill', '#bdc581');
        svg.appendChild(eyeL);

        const eyeR = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        eyeR.setAttribute('cx', '3');
        eyeR.setAttribute('cy', '-12');
        eyeR.setAttribute('r', '2');
        eyeR.setAttribute('fill', '#bdc581');
        svg.appendChild(eyeR);

    } else if (unit.type === 'Golem') {
        const body = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        body.setAttribute('x', '-11');
        body.setAttribute('y', '-20');
        body.setAttribute('width', '22');
        body.setAttribute('height', '18');
        body.setAttribute('fill', '#778ca3');
        body.setAttribute('stroke', '#fff');
        body.setAttribute('stroke-width', '1');
        svg.appendChild(body);

        const eye = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        eye.setAttribute('cx', '0');
        eye.setAttribute('cy', '-11');
        eye.setAttribute('r', '2.5');
        eye.setAttribute('fill', '#00d2d3');
        svg.appendChild(eye);
    }
    
    avatarEl.appendChild(svg);
}

// Global script initial setup binding
window.addEventListener('DOMContentLoaded', () => {
    // Only hooks menu bindings to support the Welcome Screen start action
    bindMenuEvents();
});
