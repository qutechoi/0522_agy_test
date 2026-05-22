/**
 * Farland Chronicle - Isometric View & Particle Renderer
 */

class GameRenderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        
        // Projection Constants
        this.tileWidth = 80;
        this.tileHeight = 40;
        this.elevationHeight = 16; // Height offset in pixels per level
        
        this.centerX = 0;
        this.centerY = 0;
        
        // Panning / Camera offsets
        this.panX = 0;
        this.panY = -30;
        
        // Particle & VFX States
        this.particles = [];
        this.damageTexts = [];
        this.screenShake = 0;
        
        this.setupCanvas();
        window.addEventListener('resize', () => this.setupCanvas());
    }

    setupCanvas() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        
        this.centerX = rect.width / 2;
        this.centerY = rect.height / 3;
    }

    // Convert Map Grid Coordinates to Isometric Screen Coordinates
    getScreenCoords(x, y, elevation = 0) {
        const screenX = this.centerX + this.panX + (x - y) * (this.tileWidth / 2);
        const screenY = this.centerY + this.panY + (x + y) * (this.tileHeight / 2) - (elevation * this.elevationHeight);
        return { x: screenX, y: screenY };
    }

    // Inverse Transformation: Find which tile corresponds to screen mouse clicks
    // Iterates from front to back, looking for the highest elevation matching click bounds
    getTileAtScreen(mx, my, gameMap) {
        let bestTile = null;
        let highestElevation = -1;

        // Iterate backwards from top-right to bottom-left to handle overlapping visual layers correctly
        for (let y = 0; y < gameMap.height; y++) {
            for (let x = 0; x < gameMap.width; x++) {
                const tile = gameMap.getTile(x, y);
                if (!tile) continue;

                const coords = this.getScreenCoords(x, y, tile.height);
                
                // Point-in-isometric-diamond test formula
                const dx = mx - coords.x;
                const dy = my - coords.y;
                const dist = Math.abs(dx) / (this.tileWidth / 2) + Math.abs(dy) / (this.tileHeight / 2);

                if (dist <= 1.0) {
                    // Overlap check: prefer tiles with higher visual elevations or closer row depths
                    if (tile.height >= highestElevation) {
                        highestElevation = tile.height;
                        bestTile = tile;
                    }
                }
            }
        }
        return bestTile;
    }

    // Trigger visual screen shake for massive impact skills
    triggerShake(amount = 12) {
        this.screenShake = amount;
    }

    // Add floaty combat logs or floating damage numbers on screen
    spawnDamageText(text, x, y, color = '#ff4757') {
        this.damageTexts.push({
            text: text,
            x: x,
            y: y,
            color: color,
            alpha: 1.0,
            vy: -1.2,
            life: 60 // 60 frames
        });
    }

    // Spawn rich spell FX particles
    spawnSpellParticles(type, gridX, gridY, elevation = 0) {
        const coords = this.getScreenCoords(gridX, gridY, elevation);
        const count = type === 'heal' ? 25 : 35;
        
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: coords.x + (Math.random() * 40 - 20),
                y: coords.y + (Math.random() * 20 - 10),
                vx: type === 'heal' ? (Math.random() * 0.6 - 0.3) : (Math.random() * 4 - 2),
                vy: type === 'heal' ? (-Math.random() * 1.5 - 0.5) : (-Math.random() * 3 - 1),
                color: type === 'heal' ? 'rgba(46, 213, 115, 0.8)' : 'rgba(255, 99, 71, 0.9)',
                size: Math.random() * 4 + 2,
                alpha: 1.0,
                life: Math.random() * 30 + 20,
                decay: 0.02 + Math.random() * 0.02,
                gravity: type === 'heal' ? -0.01 : 0.15
            });
        }
    }

    // ==========================================
    // RENDER PASS CONTROLLERS
    // ==========================================

    render(gameState) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Apply screen shake displacement
        ctx.save();
        if (this.screenShake > 0) {
            const shakeX = (Math.random() - 0.5) * this.screenShake;
            const shakeY = (Math.random() - 0.5) * this.screenShake;
            ctx.translate(shakeX, shakeY);
            this.screenShake *= 0.85; // Dampen shake
            if (this.screenShake < 0.2) this.screenShake = 0;
        }

        const map = gameState.map;
        
        // 1. Draw Map Tiles
        this.renderMap(map, gameState);

        // 2. Draw Movement & Attack Range Highlights
        this.renderGridHighlights(gameState);

        // 3. Draw Active Path Trails (Moving unit indicator)
        if (gameState.hoveredTile && gameState.activePath && gameState.activePath.length > 0) {
            this.renderPathTrails(gameState.activePath, map);
        }

        // 4. Draw Characters (sorted by isometric depth)
        this.renderCharacters(gameState.characters, map, gameState.activeUnit, gameState.animateTime);

        // 5. Draw Target Indicators (Target cursor for skills/attacks)
        this.renderTargetCursor(gameState);

        // 6. Draw VFX and Floating UI Elements
        this.updateAndDrawVFX();

        ctx.restore();
    }

    renderMap(map, gameState) {
        const ctx = this.ctx;

        for (let y = 0; y < map.height; y++) {
            for (let x = 0; x < map.width; x++) {
                const tile = map.getTile(x, y);
                if (!tile) continue;

                const coords = this.getScreenCoords(x, y, tile.height);
                const hPx = tile.height * this.elevationHeight;

                // Draw Side Walls if Elevated (creates the 3D block block)
                if (tile.height > 0) {
                    // Left face wall
                    ctx.fillStyle = tile.terrain.elevColor;
                    ctx.beginPath();
                    ctx.moveTo(coords.x - this.tileWidth / 2, coords.y);
                    ctx.lineTo(coords.x, coords.y + this.tileHeight / 2);
                    ctx.lineTo(coords.x, coords.y + this.tileHeight / 2 + hPx);
                    ctx.lineTo(coords.x - this.tileWidth / 2, coords.y + hPx);
                    ctx.closePath();
                    ctx.fill();

                    // Right face wall
                    ctx.beginPath();
                    ctx.moveTo(coords.x, coords.y + this.tileHeight / 2);
                    ctx.lineTo(coords.x + this.tileWidth / 2, coords.y);
                    ctx.lineTo(coords.x + this.tileWidth / 2, coords.y + hPx);
                    ctx.lineTo(coords.x, coords.y + this.tileHeight / 2 + hPx);
                    ctx.closePath();
                    ctx.fill();
                }

                // Draw Top Face Diamond
                ctx.fillStyle = tile.terrain.color;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.lineWidth = 1;
                
                ctx.beginPath();
                ctx.moveTo(coords.x, coords.y - this.tileHeight / 2);
                ctx.lineTo(coords.x + this.tileWidth / 2, coords.y);
                ctx.lineTo(coords.x, coords.y + this.tileHeight / 2);
                ctx.lineTo(coords.x - this.tileWidth / 2, coords.y);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Highlight Hovered Tile Face
                if (gameState.hoveredTile && gameState.hoveredTile.x === x && gameState.hoveredTile.y === y) {
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(coords.x, coords.y - this.tileHeight / 2);
                    ctx.lineTo(coords.x + this.tileWidth / 2, coords.y);
                    ctx.lineTo(coords.x, coords.y + this.tileHeight / 2);
                    ctx.lineTo(coords.x - this.tileWidth / 2, coords.y);
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        }
    }

    renderGridHighlights(gameState) {
        const ctx = this.ctx;
        const map = gameState.map;

        let activeRanges = [];
        let color = '';

        if (gameState.actionState === 'moving' && gameState.moveRange) {
            activeRanges = gameState.moveRange;
            color = 'rgba(30, 144, 255, 0.35)'; // Glowing Blue Move Range
        } else if ((gameState.actionState === 'attacking' || gameState.actionState === 'skilling') && gameState.actionRange) {
            activeRanges = gameState.actionRange;
            color = gameState.activeSkill && gameState.activeSkill.type === 'heal' 
                ? 'rgba(46, 213, 115, 0.35)' // Glowing Green Heal Range
                : 'rgba(255, 71, 87, 0.35)'; // Glowing Red Attack Range
        }

        activeRanges.forEach(p => {
            const tile = map.getTile(p.x, p.y);
            if (!tile) return;
            const coords = this.getScreenCoords(p.x, p.y, tile.height);

            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(coords.x, coords.y - this.tileHeight / 2);
            ctx.lineTo(coords.x + this.tileWidth / 2, coords.y);
            ctx.lineTo(coords.x, coords.y + this.tileHeight / 2);
            ctx.lineTo(coords.x - this.tileWidth / 2, coords.y);
            ctx.closePath();
            ctx.fill();

            // Overlay subtle inner glow borders
            ctx.strokeStyle = color.replace('0.35', '0.7');
            ctx.lineWidth = 1.5;
            ctx.stroke();
        });
    }

    renderPathTrails(path, map) {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 4]);

        ctx.beginPath();
        path.forEach((p, idx) => {
            const tile = map.getTile(p.x, p.y);
            const coords = this.getScreenCoords(p.x, p.y, tile.height);
            if (idx === 0) {
                ctx.moveTo(coords.x, coords.y);
            } else {
                ctx.lineTo(coords.x, coords.y);
            }
        });
        ctx.stroke();
        ctx.setLineDash([]); // Reset
    }

    renderCharacters(characters, map, activeUnit, animateTime) {
        const ctx = this.ctx;

        // Sort characters by grid depth (Y + X) so characters in front render over characters in back
        const sorted = [...characters].sort((a, b) => (a.y + a.x) - (b.y + b.x));

        sorted.forEach(unit => {
            if (unit.isDead) return;

            const tile = map.getTile(unit.x, unit.y);
            const baseCoords = this.getScreenCoords(unit.x, unit.y, tile.height);

            // Handle sliding visual offsets for moving animations
            let visualX = baseCoords.x;
            let visualY = baseCoords.y;
            
            if (unit.isAnimatingMove && unit.moveAnimProgress !== undefined) {
                const nextTile = map.getTile(unit.targetMoveX, unit.targetMoveY);
                const startCoords = this.getScreenCoords(unit.startMoveX, unit.startMoveY, map.getTile(unit.startMoveX, unit.startMoveY).height);
                const endCoords = this.getScreenCoords(unit.targetMoveX, unit.targetMoveY, nextTile.height);
                
                visualX = startCoords.x + (endCoords.x - startCoords.x) * unit.moveAnimProgress;
                visualY = startCoords.y + (endCoords.y - startCoords.y) * unit.moveAnimProgress;
            }

            ctx.save();

            // Set desaturation filters if the character has finished all turn actions
            if (unit.team === 'player' && unit.isTurnDone()) {
                ctx.filter = 'grayscale(80%) opacity(70%)';
            }

            // Draw Character Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(visualX, visualY + 6, this.tileWidth * 0.25, this.tileHeight * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();

            // Active Pulsing Circle Highlight
            if (unit === activeUnit) {
                ctx.strokeStyle = 'rgba(0, 191, 255, 0.8)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                const radiusX = this.tileWidth * 0.28 + Math.sin(animateTime * 0.1) * 3;
                const radiusY = this.tileHeight * 0.22 + Math.sin(animateTime * 0.1) * 1.5;
                ctx.ellipse(visualX, visualY + 6, radiusX, radiusY, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            // ==========================================
            // RENDER CUSTOM RPG VECTOR GRAPHICS
            // ==========================================
            ctx.translate(visualX, visualY - 24); // Move to character body center offset

            // Apply slight idle bobbing movement
            const bobbing = Math.sin(animateTime * 0.06 + (unit.x * 2.3) + (unit.y * 1.7)) * 2.5;
            ctx.translate(0, bobbing);

            this.drawVectorCharacter(ctx, unit.type, unit.team);

            ctx.restore(); // Restores transform grid
            
            // Draw HP status bars above character heads
            this.drawHpBar(ctx, visualX, visualY - 60 + bobbing, unit);
        });
    }

    drawVectorCharacter(ctx, type, team) {
        const bodyColor = team === 'player' ? '#4facfe' : '#ff4e50';

        // 1. Common Character Base (Shadowy cloaked circle shape)
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 2. Specialized Details based on Class Type
        if (type === 'Alen') {
            // Knight helmet plume
            ctx.fillStyle = '#ff4757';
            ctx.beginPath();
            ctx.moveTo(-6, -15);
            ctx.quadraticCurveTo(0, -28, 8, -15);
            ctx.closePath();
            ctx.fill();

            // Knight Faceplate / visor
            ctx.fillStyle = '#ced6e0';
            ctx.beginPath();
            ctx.arc(0, -3, 8, 0, Math.PI, true);
            ctx.fill();
            ctx.fillStyle = '#2f3542';
            ctx.fillRect(-6, -6, 12, 2.5); // Visor eye slit

            // Broadsword
            ctx.strokeStyle = '#f1f2f6';
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(14, 4);
            ctx.lineTo(24, -14); // Sword blade
            ctx.stroke();
            
            // Sword hilt
            ctx.strokeStyle = '#eccc68';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(16, 6);
            ctx.stroke();
            
        } else if (type === 'Karin') {
            // Mage Tall pointed wizard hat
            ctx.fillStyle = '#3f3d56';
            ctx.beginPath();
            ctx.moveTo(-18, -12);
            ctx.lineTo(18, -12);
            ctx.lineTo(0, -36);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Hat ribbon
            ctx.fillStyle = '#ff7f50';
            ctx.fillRect(-10, -14, 20, 3);

            // Glowing Magic Wand
            ctx.strokeStyle = '#a4b0be';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-14, 4);
            ctx.lineTo(-24, -10);
            ctx.stroke();

            // Magic energy sphere
            ctx.fillStyle = '#ffd32a';
            ctx.shadowColor = '#ffd32a';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(-24, -10, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0; // Reset shadow glow

        } else if (type === 'Siren') {
            // Elven green hood
            ctx.fillStyle = '#2ed573';
            ctx.beginPath();
            ctx.moveTo(-16, -10);
            ctx.lineTo(16, -10);
            ctx.quadraticCurveTo(0, -32, 0, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Long Golden Hair
            ctx.fillStyle = '#ffd32a';
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI);
            ctx.fill();

            // Archer Bow
            ctx.strokeStyle = '#ffa502';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(16, 0, 12, -Math.PI / 2, Math.PI / 2);
            ctx.stroke();
            
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(16, -12);
            ctx.lineTo(16, 12); // Bow string
            ctx.stroke();

        } else if (type === 'Goblin') {
            // Long pointed ears
            ctx.fillStyle = '#7bed9f';
            ctx.beginPath();
            ctx.moveTo(-12, -5);
            ctx.lineTo(-26, -12);
            ctx.lineTo(-15, 2);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(12, -5);
            ctx.lineTo(26, -12);
            ctx.lineTo(15, 2);
            ctx.closePath();
            ctx.fill();

            // Angry glowing red eyes
            ctx.fillStyle = '#ff4757';
            ctx.beginPath();
            ctx.arc(-5, -3, 2, 0, Math.PI * 2);
            ctx.arc(5, -3, 2, 0, Math.PI * 2);
            ctx.fill();

        } else if (type === 'DarkSorcerer') {
            // Dark mystical hood
            ctx.fillStyle = '#2c2c54';
            ctx.beginPath();
            ctx.arc(0, -4, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Deep face mask shadow
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(0, -4, 11, 0, Math.PI * 2);
            ctx.fill();

            // Glowing purple eyes inside hood
            ctx.fillStyle = '#bdc581';
            ctx.beginPath();
            ctx.arc(-4, -4, 2.2, 0, Math.PI * 2);
            ctx.arc(4, -4, 2.2, 0, Math.PI * 2);
            ctx.fill();

            // Dark Staff with purple sphere
            ctx.strokeStyle = '#4b6584';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-15, 10);
            ctx.lineTo(-24, -14);
            ctx.stroke();
            
            ctx.fillStyle = '#8c7ae6';
            ctx.shadowColor = '#8c7ae6';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(-24, -14, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

        } else if (type === 'Golem') {
            // Giant Stone Golem body shield
            ctx.fillStyle = '#778ca3';
            ctx.fillRect(-18, -14, 36, 28);
            ctx.strokeRect(-18, -14, 36, 28);

            // Giant shoulders
            ctx.fillStyle = '#4b6584';
            ctx.beginPath();
            ctx.arc(-16, -14, 7, 0, Math.PI * 2);
            ctx.arc(16, -14, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Ancient glowing blue rune crack
            ctx.strokeStyle = '#00d2d3';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#00d2d3';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.moveTo(-6, -6);
            ctx.lineTo(6, 6);
            ctx.moveTo(6, -6);
            ctx.lineTo(-6, 6);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }

    drawHpBar(ctx, x, y, unit) {
        const barWidth = 44;
        const barHeight = 4.5;
        
        // Background track (Gray)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(x - barWidth / 2, y, barWidth, barHeight);

        // Fill bar (Player = Green, Enemy = Red)
        const pct = Math.max(0, unit.hp / unit.maxHp);
        ctx.fillStyle = unit.team === 'player' ? '#2ed573' : '#ff4757';
        ctx.fillRect(x - barWidth / 2, y, barWidth * pct, barHeight);
        
        // Small border border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x - barWidth / 2, y, barWidth, barHeight);

        // Unit Level Marker overlay (small bubble)
        ctx.fillStyle = unit.team === 'player' ? '#00bfff' : '#ffa502';
        ctx.font = 'bold 8px Outfit';
        ctx.fillText(`Lv.${unit.level}`, x - barWidth / 2 - 22, y + 5.5);
    }

    renderTargetCursor(gameState) {
        if (!gameState.hoveredTile) return;

        const isRangedSelect = gameState.actionState === 'attacking' || gameState.actionState === 'skilling';
        if (!isRangedSelect) return;

        const tile = gameState.map.getTile(gameState.hoveredTile.x, gameState.hoveredTile.y);
        if (!tile) return;

        // Check if cursor is within action range grid
        const inRange = gameState.actionRange.some(p => p.x === tile.x && p.y === tile.y);
        if (!inRange) return;

        const coords = this.getScreenCoords(tile.x, tile.y, tile.height);
        const ctx = this.ctx;

        // Draw crosshair selector
        ctx.strokeStyle = gameState.activeSkill && gameState.activeSkill.type === 'heal' ? '#2ed573' : '#ff4757';
        ctx.lineWidth = 2.5;

        // Pulsing cursor diamond
        ctx.beginPath();
        const p = Math.sin(Date.now() * 0.015) * 4;
        ctx.moveTo(coords.x, coords.y - this.tileHeight / 2 - p);
        ctx.lineTo(coords.x + this.tileWidth / 2 + p, coords.y);
        ctx.lineTo(coords.x, coords.y + this.tileHeight / 2 + p);
        ctx.lineTo(coords.x - this.tileWidth / 2 - p, coords.y);
        ctx.closePath();
        ctx.stroke();
    }

    // ==========================================
    // VFX & TEXT TICKERS UPDATOR
    // ==========================================

    updateAndDrawVFX() {
        const ctx = this.ctx;

        // 1. Draw FX Particles
        this.particles.forEach((p, idx) => {
            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            p.life--;

            if (p.life <= 0 || p.alpha <= 0) {
                this.particles.splice(idx, 1);
                return;
            }

            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // 2. Draw Floating combat damage text indicators
        this.damageTexts.forEach((d, idx) => {
            d.y += d.vy;
            d.life--;
            
            if (d.life <= 0) {
                this.damageTexts.splice(idx, 1);
                return;
            }

            // Gentle fade-out
            if (d.life < 20) {
                d.alpha = d.life / 20;
            }

            ctx.save();
            ctx.globalAlpha = d.alpha;
            ctx.fillStyle = d.color;
            ctx.font = 'extrabold 18px Outfit';
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 4;
            
            ctx.fillText(d.text, d.x, d.y);
            ctx.restore();
        });
    }
}
