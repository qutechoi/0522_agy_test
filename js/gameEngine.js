/**
 * Farland Chronicle - Game Logic Engine & Action Pathfinder
 */

class GameEngine {
    constructor(gameState) {
        this.state = gameState;
    }

    // ==========================================
    // PATHFINDING & GRID REACH CALCULATOR
    // ==========================================

    // BFS Pathfinding with terrain movement costs
    calculateMoveRange(unit) {
        const map = this.state.map;
        const characters = this.state.characters;
        const maxMov = unit.mov;
        
        const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
        const visited = {};
        visited[`${unit.x},${unit.y}`] = 0;
        
        const reachable = [];

        while (queue.length > 0) {
            const current = queue.shift();
            
            // Fetch neighbors
            const neighbors = [
                { x: current.x + 1, y: current.y },
                { x: current.x - 1, y: current.y },
                { x: current.x, y: current.y + 1 },
                { x: current.x, y: current.y - 1 }
            ];

            neighbors.forEach(n => {
                if (n.x < 0 || n.x >= map.width || n.y < 0 || n.y >= map.height) return;
                
                // Obstacle check
                if (map.isObstacle(n.x, n.y)) return;
                
                // Enemy block check (cannot pass through enemies in Farland Tactics)
                const enemyOnTile = characters.find(c => c.x === n.x && c.y === n.y && !c.isDead && c.team !== unit.team);
                if (enemyOnTile) return;

                const tileMoveCost = map.getMoveCost(n.x, n.y);
                const totalCost = current.cost + tileMoveCost;

                if (totalCost <= maxMov) {
                    const key = `${n.x},${n.y}`;
                    if (visited[key] === undefined || totalCost < visited[key]) {
                        visited[key] = totalCost;
                        const newPath = [...current.path, { x: n.x, y: n.y }];
                        queue.push({ x: n.x, y: n.y, cost: totalCost, path: newPath });
                        
                        // Check if another unit is sitting on this tile
                        const allyOnTile = characters.find(c => c.x === n.x && c.y === n.y && !c.isDead);
                        if (!allyOnTile) {
                            reachable.push({ x: n.x, y: n.y, path: newPath });
                        }
                    }
                }
            });
        }

        // Return unique coordinate positions
        const unique = [];
        const seen = new Set();
        reachable.forEach(r => {
            const key = `${r.x},${r.y}`;
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(r);
            }
        });
        
        return unique;
    }

    // Get path path between two tiles
    getPathTo(unit, startX, startY, targetX, targetY) {
        const map = this.state.map;
        const characters = this.state.characters;
        
        const queue = [{ x: startX, y: startY, cost: 0, path: [] }];
        const visited = {};
        visited[`${startX},${startY}`] = 0;

        let shortestPath = null;

        while (queue.length > 0) {
            const current = queue.shift();

            if (current.x === targetX && current.y === targetY) {
                shortestPath = current.path;
                break;
            }

            const neighbors = [
                { x: current.x + 1, y: current.y },
                { x: current.x - 1, y: current.y },
                { x: current.x, y: current.y + 1 },
                { x: current.x, y: current.y - 1 }
            ];

            neighbors.forEach(n => {
                if (n.x < 0 || n.x >= map.width || n.y < 0 || n.y >= map.height) return;
                if (map.isObstacle(n.x, n.y)) return;
                
                const enemyOnTile = characters.find(c => c.x === n.x && c.y === n.y && !c.isDead && c.team !== unit.team);
                if (enemyOnTile) return;

                const totalCost = current.cost + map.getMoveCost(n.x, n.y);
                const key = `${n.x},${n.y}`;

                if (visited[key] === undefined || totalCost < visited[key]) {
                    visited[key] = totalCost;
                    queue.push({ x: n.x, y: n.y, cost: totalCost, path: [...current.path, { x: n.x, y: n.y }] });
                }
            });
        }
        return shortestPath;
    }

    // Calculate action highlights (Attacks & Skills)
    calculateActionRange(unit, rangeLimit) {
        const map = this.state.map;
        const results = [];
        
        // standard diamonds/cross range calculations
        for (let dy = -rangeLimit; dy <= rangeLimit; dy++) {
            for (let dx = -rangeLimit; dx <= rangeLimit; dx++) {
                const dist = Math.abs(dx) + Math.abs(dy);
                if (dist > 0 && dist <= rangeLimit) {
                    const tx = unit.x + dx;
                    const ty = unit.y + dy;
                    if (tx >= 0 && tx < map.width && ty >= 0 && ty < map.height) {
                        results.push({ x: tx, y: ty });
                    }
                }
            }
        }
        return results;
    }

    // Determine facing direction of target based on displacement
    updateCharacterFacing(unit, dx, dy) {
        if (dx > 0) unit.direction = 'SE';
        else if (dx < 0) unit.direction = 'NW';
        else if (dy > 0) unit.direction = 'SW';
        else if (dy < 0) unit.direction = 'NE';
    }

    // ==========================================
    // COMBAT & RESOLUTION MECHANICS
    // ==========================================

    resolveAttack(attacker, defender) {
        // 1. Calculate direction bonus
        let dirBonus = 1.0;
        
        // Attack from behind
        if (attacker.direction === defender.direction) {
            dirBonus = 1.25; // +25% back attack
            this.state.log(`🗡️ 배후 공격! (데미지 +25%)`);
        } else if (
            (attacker.direction === 'SE' && defender.direction === 'NE') ||
            (attacker.direction === 'SW' && defender.direction === 'NW') ||
            (attacker.direction === 'NE' && defender.direction === 'NW') ||
            (attacker.direction === 'NW' && defender.direction === 'SW')
        ) {
            dirBonus = 1.1; // +10% side attack
            this.state.log(`🗡️ 측면 공격! (데미지 +10%)`);
        }

        // 2. Resolve damage
        const baseDmg = attacker.atk * dirBonus;
        const actualDmg = defender.takeDamage(baseDmg);
        
        // Trigger screen shake and physical sound synth
        this.state.renderer.triggerShake(actualDmg > 30 ? 10 : 5);
        Sound.playSlash();
        
        const coords = this.state.renderer.getScreenCoords(defender.x, defender.y, this.state.map.getTile(defender.x, defender.y).height);
        this.state.renderer.spawnDamageText(`-${actualDmg}`, coords.x, coords.y - 10, '#ff4757');
        this.state.renderer.spawnSpellParticles('hit', defender.x, defender.y, this.state.map.getTile(defender.x, defender.y).height);

        this.state.log(`⚔️ ${attacker.name}이(가) ${defender.name}에게 ${actualDmg}의 물리 피해를 입혔습니다!`);

        // Check if dead
        if (defender.isDead) {
            this.state.log(`💀 ${defender.name}이(가) 격퇴되었습니다!`);
            this.gainCombatExp(attacker, 45); // Exp bounty for kill
        } else {
            this.gainCombatExp(attacker, 15); // Exp for hitting
        }
    }

    resolveSkill(attacker, skill, targetX, targetY) {
        const map = this.state.map;
        const characters = this.state.characters;

        // Deduct MP
        attacker.mp -= skill.mpCost;
        
        // Dynamic sound synth
        if (skill.type === 'heal') {
            Sound.playHeal();
        } else {
            Sound.playFireball();
        }

        this.state.log(`✨ ${attacker.name}이(가) '${skill.name}' 시전! (MP -${skill.mpCost})`);

        // Identify targets in AoE (Area of Effect radius)
        const targets = [];
        characters.forEach(c => {
            if (c.isDead) return;
            const dist = Math.abs(c.x - targetX) + Math.abs(c.y - targetY);
            if (dist <= skill.aoe) {
                targets.push(c);
            }
        });

        // Trigger VFX particles
        this.state.renderer.triggerShake(skill.aoe > 0 ? 12 : 6);
        this.state.renderer.spawnSpellParticles(skill.type, targetX, targetY, map.getTile(targetX, targetY).height);

        let totalExpGained = 0;

        targets.forEach(target => {
            const tile = map.getTile(target.x, target.y);
            const coords = this.state.renderer.getScreenCoords(target.x, target.y, tile.height);

            if (skill.type === 'damage') {
                const rawDamage = attacker.atk * skill.damageMultiplier;
                const actualDmg = target.takeDamage(rawDamage);
                
                this.state.renderer.spawnDamageText(`-${actualDmg}`, coords.x, coords.y - 12, skill.color);
                this.state.log(`💥 ${target.name}에게 ${actualDmg}의 마법 피해!`);
                
                if (target.isDead) {
                    this.state.log(`💀 ${target.name}이(가) 격퇴되었습니다!`);
                    totalExpGained += 45;
                } else {
                    totalExpGained += 18;
                }
            } else if (skill.type === 'heal') {
                const healAmt = Math.floor(attacker.atk * skill.healMultiplier);
                const actualHeal = target.heal(healAmt);
                
                this.state.renderer.spawnDamageText(`+${actualHeal}`, coords.x, coords.y - 12, '#2ed573');
                this.state.log(`💚 ${target.name}의 체력이 ${actualHeal} 회복되었습니다!`);
                totalExpGained += 25;
            }
        });

        if (attacker.team === 'player' && totalExpGained > 0) {
            this.gainCombatExp(attacker, totalExpGained);
        }
    }

    gainCombatExp(unit, amount) {
        unit.gainExp(amount, (msg, style) => {
            this.state.log(msg, style);
            if (style === 'level-up') {
                Sound.playLevelUp();
                // Spawn sparkles and special floating text above character
                const coords = this.state.renderer.getScreenCoords(unit.x, unit.y, this.state.map.getTile(unit.x, unit.y).height);
                this.state.renderer.spawnDamageText(`LEVEL UP!`, coords.x, coords.y - 28, '#ffd700');
                this.state.renderer.spawnSpellParticles('heal', unit.x, unit.y, this.state.map.getTile(unit.x, unit.y).height);
            }
        });
    }

    // ==========================================
    // GAME PHASE TRANSITIONS & CHECKS
    // ==========================================

    checkGameConditions() {
        const players = this.state.characters.filter(c => c.team === 'player');
        const enemies = this.state.characters.filter(c => c.team === 'enemy');

        const allPlayersDead = players.every(p => p.isDead);
        const allEnemiesDead = enemies.every(e => e.isDead);

        if (allEnemiesDead) {
            this.triggerVictory();
            return true;
        } else if (allPlayersDead) {
            this.triggerDefeat();
            return true;
        }
        return false;
    }

    triggerVictory() {
        this.state.isGameOver = true;
        document.getElementById('victory-turns').textContent = this.state.turnCount;
        
        setTimeout(() => {
            document.getElementById('victory-screen').classList.remove('hidden');
        }, 1200);
    }

    triggerDefeat() {
        this.state.isGameOver = true;
        setTimeout(() => {
            document.getElementById('defeat-screen').classList.remove('hidden');
        }, 1200);
    }

    // ==========================================
    // ENEMY NPC AI LOGIC (TURN SEQUENCER)
    // ==========================================

    async runEnemyPhase() {
        this.state.actionState = 'enemy_turn';
        this.state.log(`🤖 적군 페이즈 시작...`);

        const enemies = this.state.characters.filter(c => c.team === 'enemy' && !c.isDead);
        
        for (let i = 0; i < enemies.length; i++) {
            if (this.state.isGameOver) return;
            const enemy = enemies[i];
            
            // Flash circle highlight around currently moving enemy
            this.state.activeUnit = enemy;
            await this.sleep(400);

            // AI Decision Loop
            await this.executeEnemyAI(enemy);
            await this.sleep(600);
        }

        // Reset turn flags for player characters
        this.state.characters.forEach(c => c.resetTurn());
        this.state.activeUnit = null;
        
        // Trigger Player Turn phase banner
        this.state.turnCount++;
        document.getElementById('turn-count').textContent = this.state.turnCount;
        
        this.state.triggerPhaseBanner('PLAYER PHASE', false);
    }

    async executeEnemyAI(enemy) {
        const players = this.state.characters.filter(p => p.team === 'player' && !p.isDead);
        if (players.length === 0) return;

        // 1. Find Closest Player Character
        let closestPlayer = null;
        let minDist = 999;
        
        players.forEach(p => {
            const dist = Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y);
            if (dist < minDist) {
                minDist = dist;
                closestPlayer = p;
            }
        });

        if (!closestPlayer) return;

        // 2. Check if closest player is already in attack range
        if (minDist <= enemy.rng) {
            // Face target
            this.updateCharacterFacing(enemy, closestPlayer.x - enemy.x, closestPlayer.y - enemy.y);
            this.resolveAttack(enemy, closestPlayer);
            enemy.hasMoved = true;
            enemy.hasActed = true;
            return;
        }

        // 3. Move closer to closest player unit
        const pathRange = this.calculateMoveRange(enemy);
        let bestTile = null;
        let bestDist = minDist;

        pathRange.forEach(tile => {
            const d = Math.abs(tile.x - closestPlayer.x) + Math.abs(tile.y - closestPlayer.y);
            if (d < bestDist) {
                bestDist = d;
                bestTile = tile;
            }
        });

        // If a step tile closer exists, move to it
        if (bestTile) {
            // Animate movement path
            await this.animateUnitMove(enemy, bestTile.path);
            enemy.x = bestTile.x;
            enemy.y = bestTile.y;
            enemy.hasMoved = true;
        }

        // 4. Attack target player if now within range
        const finalDist = Math.abs(enemy.x - closestPlayer.x) + Math.abs(enemy.y - closestPlayer.y);
        if (finalDist <= enemy.rng) {
            await this.sleep(300);
            this.updateCharacterFacing(enemy, closestPlayer.x - enemy.x, closestPlayer.y - enemy.y);
            this.resolveAttack(enemy, closestPlayer);
        }

        enemy.hasActed = true;
        this.checkGameConditions();
    }

    // Walk simulation along path tiles
    async animateUnitMove(unit, path) {
        if (!path || path.length === 0) return;
        
        unit.isAnimatingMove = true;
        unit.startMoveX = unit.x;
        unit.startMoveY = unit.y;

        for (let i = 0; i < path.length; i++) {
            const target = path[i];
            unit.startMoveX = unit.x;
            unit.startMoveY = unit.y;
            unit.targetMoveX = target.x;
            unit.targetMoveY = target.y;
            
            // Set orientation direction depending on grid displacement
            this.updateCharacterFacing(unit, target.x - unit.x, target.y - unit.y);

            unit.moveAnimProgress = 0;
            
            // Walk ticks
            while (unit.moveAnimProgress < 1.0) {
                unit.moveAnimProgress += 0.08; // speed modifier
                if (unit.moveAnimProgress > 1.0) unit.moveAnimProgress = 1.0;
                await this.sleep(16); // ~60fps ticks
            }
            
            unit.x = target.x;
            unit.y = target.y;
        }

        unit.isAnimatingMove = false;
    }

    // Helper sleep
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
