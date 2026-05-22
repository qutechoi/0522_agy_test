/**
 * Farland Chronicle - Characters & Combat Entities
 */

class Character {
    constructor(config) {
        this.name = config.name;
        this.type = config.type; // 'Alen', 'Karin', 'Siren', 'Goblin', etc.
        this.team = config.team; // 'player' or 'enemy'
        this.x = config.x;
        this.y = config.y;
        
        this.level = config.level || 1;
        this.exp = 0;
        
        // Base Stats
        this.maxHp = config.maxHp;
        this.hp = config.maxHp;
        this.maxMp = config.maxMp;
        this.mp = config.maxMp;
        
        this.atk = config.atk;
        this.def = config.def;
        this.mov = config.mov; // Move range
        this.rng = config.rng || 1; // Attack range
        
        this.skills = config.skills || [];
        
        // Turn-state flags (Farland Tactics action rules)
        this.hasMoved = false;
        this.hasActed = false;
        this.isDead = false;

        // Visual orientation (drawing direction)
        this.direction = 'SE'; // SE, SW, NE, NW
    }

    // Command resets
    resetTurn() {
        this.hasMoved = false;
        this.hasActed = false;
    }

    isTurnDone() {
        return this.isDead || (this.hasMoved && this.hasActed);
    }

    takeDamage(rawDamage) {
        // Simple Farland Tactics damage formula: ATK - DEF
        let damage = Math.max(1, rawDamage - this.def);
        damage = Math.floor(damage * (0.9 + Math.random() * 0.2)); // ±10% random variance
        
        this.hp = Math.max(0, this.hp - damage);
        if (this.hp <= 0) {
            this.isDead = true;
        }
        return damage;
    }

    heal(amount) {
        if (this.isDead) return 0;
        const previousHp = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + amount);
        return this.hp - previousHp;
    }

    restoreMp(amount) {
        if (this.isDead) return 0;
        const previousMp = this.mp;
        this.mp = Math.min(this.maxMp, this.mp + amount);
        return this.mp - previousMp;
    }

    gainExp(amount, logCallback) {
        if (this.team !== 'player' || this.isDead) return;
        this.exp += amount;
        if (logCallback) {
            logCallback(`${this.name}이(가) ${amount} EXP 획득!`);
        }
        
        if (this.exp >= 100) {
            this.levelUp(logCallback);
        }
    }

    levelUp(logCallback) {
        this.level += 1;
        this.exp = Math.max(0, this.exp - 100);
        
        // Boost stats based on character class
        const hpIncrease = Math.floor(10 + Math.random() * 5);
        const mpIncrease = Math.floor(5 + Math.random() * 3);
        const atkIncrease = Math.floor(3 + Math.random() * 2);
        const defIncrease = Math.floor(1 + Math.random() * 2);
        
        this.maxHp += hpIncrease;
        this.maxMp += mpIncrease;
        this.atk += atkIncrease;
        this.def += defIncrease;
        
        // Restore fully
        this.hp = this.maxHp;
        this.mp = this.maxMp;
        
        if (logCallback) {
            logCallback(`🌟 LEVEL UP! ${this.name}이(가) Lv.${this.level}(으)로 성장했습니다! (HP+${hpIncrease}, ATK+${atkIncrease})`, 'level-up');
        }
    }
}

// ==========================================
// Player Unit Subclasses
// ==========================================

class Alen extends Character {
    constructor(x, y, level = 1) {
        super({
            name: '알렌 (Alen)',
            type: 'Alen',
            team: 'player',
            x, y, level,
            maxHp: 100 + (level - 1) * 12,
            maxMp: 25 + (level - 1) * 4,
            atk: 32 + (level - 1) * 4,
            def: 15 + (level - 1) * 3,
            mov: 4,
            rng: 1,
            skills: [
                {
                    id: 'flame_slash',
                    name: '대지열참 (Flame Slash)',
                    desc: '강력한 화염을 실어 적 한 명을 베어버립니다.',
                    type: 'damage',
                    damageMultiplier: 1.6,
                    range: 1,
                    aoe: 0,
                    mpCost: 8,
                    color: '#ff4500'
                }
            ]
        });
    }
}

class Karin extends Character {
    constructor(x, y, level = 1) {
        super({
            name: '카린 (Karin)',
            type: 'Karin',
            team: 'player',
            x, y, level,
            maxHp: 65 + (level - 1) * 8,
            maxMp: 60 + (level - 1) * 8,
            atk: 22 + (level - 1) * 2,
            def: 8 + (level - 1) * 1.5,
            mov: 3,
            rng: 2, // Magic basic attack
            skills: [
                {
                    id: 'fire_storm',
                    name: '메테오 스트라이크 (Meteor)',
                    desc: '지정한 지역에 화염 메테오를 떨어뜨립니다. (범위 공격)',
                    type: 'damage',
                    damageMultiplier: 1.3,
                    range: 3,
                    aoe: 1, // Radius 1 (cross pattern)
                    mpCost: 15,
                    color: '#e65c00'
                },
                {
                    id: 'blizzard',
                    name: '블리자드 (Blizzard)',
                    desc: '상대방의 방어력을 뚫는 극저온 눈폭풍을 불러옵니다.',
                    type: 'damage',
                    damageMultiplier: 1.4,
                    range: 3,
                    aoe: 0,
                    mpCost: 12,
                    color: '#00bfff'
                }
            ]
        });
    }
}

class Siren extends Character {
    constructor(x, y, level = 1) {
        super({
            name: '세이렌 (Siren)',
            type: 'Siren',
            team: 'player',
            x, y, level,
            maxHp: 80 + (level - 1) * 10,
            maxMp: 45 + (level - 1) * 6,
            atk: 26 + (level - 1) * 3,
            def: 11 + (level - 1) * 2,
            mov: 4,
            rng: 3, // Archer
            skills: [
                {
                    id: 'holy_heal',
                    name: '힐 (Holy Grace)',
                    desc: '신성한 광채로 동료 한 명의 체력을 치유합니다.',
                    type: 'heal',
                    healMultiplier: 1.5,
                    range: 3,
                    aoe: 0,
                    mpCost: 10,
                    color: '#ffd700'
                }
            ]
        });
    }
}

// ==========================================
// Enemy Unit Subclasses
// ==========================================

class Goblin extends Character {
    constructor(name, x, y, level = 1) {
        super({
            name: name || '고블린',
            type: 'Goblin',
            team: 'enemy',
            x, y, level,
            maxHp: 45 + (level - 1) * 8,
            maxMp: 10,
            atk: 25 + (level - 1) * 3,
            def: 8 + (level - 1) * 1.5,
            mov: 3,
            rng: 1
        });
    }
}

class DarkSorcerer extends Character {
    constructor(name, x, y, level = 1) {
        super({
            name: name || '어둠의 소서러',
            type: 'DarkSorcerer',
            team: 'enemy',
            x, y, level,
            maxHp: 75 + (level - 1) * 10,
            maxMp: 50,
            atk: 32 + (level - 1) * 4,
            def: 10 + (level - 1) * 2,
            mov: 3,
            rng: 3,
            skills: [
                {
                    id: 'dark_bolt',
                    name: '다크 볼트',
                    type: 'damage',
                    damageMultiplier: 1.25,
                    range: 3,
                    aoe: 0,
                    mpCost: 8,
                    color: '#9400d3'
                }
            ]
        });
    }
}

class Golem extends Character {
    constructor(name, x, y, level = 1) {
        super({
            name: name || '가디언 고렘',
            type: 'Golem',
            team: 'enemy',
            x, y, level,
            maxHp: 180 + (level - 1) * 25,
            maxMp: 0,
            atk: 45 + (level - 1) * 6,
            def: 22 + (level - 1) * 4,
            mov: 2,
            rng: 1
        });
    }
}

// Helper factory to spawn entities based on config
function createCharacter(type, name, x, y, level) {
    switch (type) {
        case 'Alen': return new Alen(x, y, level);
        case 'Karin': return new Karin(x, y, level);
        case 'Siren': return new Siren(x, y, level);
        case 'Goblin': return new Goblin(name, x, y, level);
        case 'DarkSorcerer': return new DarkSorcerer(name, x, y, level);
        case 'Golem': return new Golem(name, x, y, level);
        default: return new Goblin(name, x, y, level);
    }
}
